package com.nexfit.auth;

import com.nexfit.audit.AuditEventType;
import com.nexfit.audit.AuditService;
import java.time.LocalDate;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Inicio y cierre de sesión (US-01), bloqueo por intentos fallidos (US-03,
 * RN-38),
 * selección de establecimiento (US-05, NEX-24) y restablecimiento asistido de
 * contraseña (US-04).
 * No lanza excepciones por credenciales inválidas: así la auditoría se
 * confirma.
 */
@Service
public class AuthService {

    /** Fallos consecutivos que bloquean la cuenta (RN-38). */
    static final int MAX_FAILED_ATTEMPTS = 5;
    /** Duración del bloqueo automático (RN-38). */
    static final int LOCK_MINUTES = 15;
    /** Largo mínimo de una contraseña nueva (RNF-06). */
    static final int MIN_PASSWORD_LENGTH = 10;
    /** Tope de la contraseña: bcrypt solo usa los primeros 72 bytes y una contraseña enorme es un vector de abuso. */
    static final int MAX_PASSWORD_LENGTH = 64;
    private static final int BCRYPT_MAX_BYTES = 72;
    /**
     * Vigencia de la contraseña temporal generada en un restablecimiento asistido.
     */
    static final int TEMP_PASSWORD_HOURS = 72;
    /** Largo de la contraseña temporal generada (≥ MIN_PASSWORD_LENGTH). */
    static final int TEMP_PASSWORD_LENGTH = 12;

    /**
     * Alfabeto de la contraseña temporal; excluye caracteres ambiguos (I, l, O, 0,
     * 1).
     */
    private static final char[] TEMP_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"
            .toCharArray();

    private final JdbcClient jdbc;
    private final PasswordEncoder encoder;
    private final AuditService audit;
    private final FindByIndexNameSessionRepository<?> sessions;
    private final String dummyHash;
    private final SecureRandom random = new SecureRandom();

    AuthService(JdbcClient jdbc, PasswordEncoder encoder, AuditService audit,
            FindByIndexNameSessionRepository<?> sessions) {
        this.jdbc = jdbc;
        this.encoder = encoder;
        this.audit = audit;
        this.sessions = sessions;
        this.dummyHash = encoder.encode("nexfit-dummy");
    }

    private record Candidate(long id, String passwordHash, boolean usable, boolean mustChangePassword,
            boolean platformAdmin) {
    }

    /**
     * Establecimiento donde el usuario puede operar: id, nombre y sus roles en él.
     */
    public record Establishment(long organizationId, String name, List<String> roles) {
    }

    /** Resultado de un inicio de sesión válido. */
    public record LoginResult(long userId, boolean mustChangePassword, List<Establishment> establishments) {
    }

    /** Resultado de {@link #changePassword}. */
    public enum PasswordChangeResult {
        CHANGED, TOO_SHORT, TOO_LONG, TOO_WEAK, WRONG_CURRENT, SAME_AS_CURRENT
    }

    /** Más larga de lo permitido (en caracteres o en bytes UTF-8, que es lo que mide bcrypt). */
    static boolean tooLong(String password) {
        return password != null && (password.length() > MAX_PASSWORD_LENGTH
                || password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > BCRYPT_MAX_BYTES);
    }

    /** Mensaje único cuando la contraseña nueva es demasiado débil (H-01, NEX-112). */
    static final String WEAK_PASSWORD_MESSAGE =
            "La contraseña es demasiado débil: no uses solo dígitos, secuencias evidentes ni contraseñas comunes";

    /**
     * Contraseñas comunes de 10 o más caracteres que nunca se aceptan (H-01,
     * NEX-112). La comparación no distingue mayúsculas.
     */
    private static final Set<String> COMMON_PASSWORDS = Set.of(
            "1234567890", "0987654321", "password123", "password1234", "qwerty12345",
            "qwertyuiop", "admin12345", "123456789a", "contraseña123", "welcome123");

    /**
     * Contraseña demasiado débil (H-01, NEX-112): solo dígitos, un solo
     * carácter repetido, una secuencia evidente de 4 o más caracteres
     * consecutivos (dígitos o letras, sin distinguir mayúsculas) o una
     * contraseña común. La longitud se comprueba aparte (mínimo 10, RNF-06).
     */
    static boolean isWeak(String password) {
        if (password == null) {
            return true;
        }
        if (COMMON_PASSWORDS.contains(password.toLowerCase(java.util.Locale.ROOT))) {
            return true;
        }
        boolean onlyDigits = true;
        boolean allSame = true;
        for (int i = 0; i < password.length(); i++) {
            char c = password.charAt(i);
            if (!Character.isDigit(c)) {
                onlyDigits = false;
            }
            if (i > 0 && c != password.charAt(0)) {
                allSame = false;
            }
        }
        if (onlyDigits || allSame) {
            return true;
        }
        return hasObviousSequence(password);
    }

    /** 4 o más caracteres consecutivos ascendentes o descendentes (dígitos o letras). */
    private static boolean hasObviousSequence(String password) {
        String lower = password.toLowerCase(java.util.Locale.ROOT);
        int run = 1;
        for (int i = 1; i < lower.length(); i++) {
            char prev = lower.charAt(i - 1);
            char curr = lower.charAt(i);
            if (Character.isLetterOrDigit(prev) && Character.isLetterOrDigit(curr)
                    && (curr == prev + 1 || curr == prev - 1)) {
                if (++run >= 4) {
                    return true;
                }
            } else {
                run = 1;
            }
        }
        return false;
    }

    /** Estado de {@link #resetPassword}. */
    public enum ResetStatus {
        OK, TARGET_NOT_FOUND, FORBIDDEN, MASTER_REQUIRED
    }

    /**
     * Resultado de {@link #resetPassword}; la contraseña temporal solo viene con
     * {@code OK}.
     */
    public record ResetResult(ResetStatus status, String temporaryPassword) {
    }

    /** Estado de {@link #loginWithGoogle} (NEX-148). */
    public enum GoogleLoginStatus {
        LOGGED_IN, NO_ACCOUNT, REJECTED
    }

    /**
     * Resultado de {@link #loginWithGoogle}; el inicio de sesión solo viene con {@code LOGGED_IN}.
     * {@code NO_ACCOUNT} es únicamente "correo verificado por Google sin cuenta"; todo otro rechazo
     * es {@code REJECTED}.
     */
    public record GoogleLoginResult(GoogleLoginStatus status, LoginResult login) {
    }

    /** Estado de {@link #register}. */
    public enum RegisterStatus {
        CREATED, DOCUMENT_TAKEN, EMAIL_TAKEN, TAKEN
    }

    /**
     * Resultado de {@link #register}; el usuario solo viene con {@code CREATED}.
     */
    public record RegisterResult(RegisterStatus status, Long userId) {
    }

    /**
     * @return el usuario si las credenciales son válidas; vacío en cualquier otro
     *         caso.
     */
    @Transactional
    public Optional<LoginResult> login(String email, String password, String ip) {
        // "usable" = activa, sin bloqueo vigente y, si la contraseña es temporal, con
        // vigencia sin vencer (US-02).
        Optional<Candidate> found = findCandidate(email);
        // Se compara siempre contra un hash para que el tiempo no delate si el correo
        // existe.
        boolean matches = encoder.matches(password == null || tooLong(password) ? "" : password,
                found.map(Candidate::passwordHash).orElse(dummyHash));
        if (found.isPresent() && matches && found.get().usable()) {
            long id = found.get().id();
            resetFailedAttempts(id);
            audit.record(AuditEventType.LOGIN, id, null, "user", id, ip, null);
            return Optional.of(new LoginResult(id, found.get().mustChangePassword(), establishments(id)));
        }
        Long id = found.map(Candidate::id).orElse(null);
        audit.record(AuditEventType.LOGIN_FAILED, id, null, id == null ? null : "user", id, ip, null);
        // Solo cuentan los fallos de cuentas activas y no bloqueadas: un intento
        // durante el bloqueo
        // no suma ni lo alarga (si lo alargara, cualquiera podría mantener bloqueada a
        // otra persona).
        if (found.isPresent() && found.get().usable() && registerFailedAttempt(found.get().id())) {
            audit.record(AuditEventType.ACCOUNT_LOCKED, id, null, "user", id, ip,
                    Map.of("lockMinutes", LOCK_MINUTES));
        }
        return Optional.empty();
    }

    /**
     * Candidata por correo (sin distinguir mayúsculas), con la condición "usable"
     * del login: activa, sin bloqueo vigente y, si la contraseña es temporal, con
     * vigencia sin vencer (US-02).
     */
    private Optional<Candidate> findCandidate(String email) {
        if (email == null) {
            return Optional.empty();
        }
        return jdbc.sql("""
                SELECT id, password_hash, must_change_password, is_platform_admin,
                       is_active
                       AND (locked_until IS NULL OR locked_until <= now())
                       AND NOT (must_change_password
                                AND temp_password_expires_at IS NOT NULL
                                AND temp_password_expires_at <= now()) AS usable
                FROM users WHERE lower(email) = lower(:email)
                """)
                .param("email", email.trim())
                .query((rs, n) -> new Candidate(rs.getLong("id"), rs.getString("password_hash"),
                        rs.getBoolean("usable"), rs.getBoolean("must_change_password"),
                        rs.getBoolean("is_platform_admin")))
                .optional();
    }

    /**
     * Inicio de sesión con Google (NEX-147). El correo ya viene verificado por
     * Google; no hay contraseña. Misma condición de cuenta que {@link #login}
     * (activa, sin bloqueo, temporal vigente) y, además, solo entra una cuenta
     * ordinaria: el Master y las cuentas con contraseña temporal pendiente
     * (cuyo cambio exige la contraseña actual) usan la contraseña. Todo rechazo
     * es igual para quien llama, se audita como LOGIN_FAILED con
     * {@code method=google} y no suma ni alarga el bloqueo (RN-38): Google no es
     * un intento de contraseña. Solo el correo verificado sin cuenta se distingue
     * ({@code NO_ACCOUNT}, NEX-148) para ofrecer el registro; el resto es {@code REJECTED}.
     */
    @Transactional
    public GoogleLoginResult loginWithGoogle(String email, String ip) {
        Map<String, Object> via = Map.of("method", "google");
        Optional<Candidate> found = findCandidate(email);
        if (found.isPresent() && found.get().usable() && !found.get().platformAdmin()
                && !found.get().mustChangePassword()) {
            long id = found.get().id();
            resetFailedAttempts(id);
            audit.record(AuditEventType.LOGIN, id, null, "user", id, ip, via);
            return new GoogleLoginResult(GoogleLoginStatus.LOGGED_IN,
                    new LoginResult(id, false, establishments(id)));
        }
        Long id = found.map(Candidate::id).orElse(null);
        audit.record(AuditEventType.LOGIN_FAILED, id, null, id == null ? null : "user", id, ip, via);
        // Sin correo verificado el handler llama con null: eso nunca es "sin cuenta".
        boolean noAccount = email != null && found.isEmpty();
        return new GoogleLoginResult(noAccount ? GoogleLoginStatus.NO_ACCOUNT : GoogleLoginStatus.REJECTED, null);
    }

    /**
     * Establecimientos donde el usuario puede operar (US-05, NEX-24): afiliación
     * activa
     * en organización activa, con sus roles. Vacía para el master (D-13: entra
     * directo
     * al contexto de plataforma, sin establecimiento).
     */
    public List<Establishment> establishments(long userId) {
        Boolean admin = jdbc.sql("SELECT is_platform_admin FROM users WHERE id = :id")
                .param("id", userId)
                .query((rs, n) -> rs.getBoolean(1))
                .optional()
                .orElse(false);
        if (admin) {
            return List.of();
        }
        record Row(long orgId, String name, String role) {
        }
        List<Row> rows = jdbc.sql("""
                SELECT o.id, o.name, mr.role::text AS role
                FROM organization_members om
                JOIN organizations o ON o.id = om.organization_id AND o.is_active
                JOIN member_roles mr ON mr.member_id = om.id
                WHERE om.user_id = :id AND om.is_active
                ORDER BY o.name, mr.role
                """)
                .param("id", userId)
                .query((rs, n) -> new Row(rs.getLong(1), rs.getString(2), rs.getString(3)))
                .list();
        Map<Long, Establishment> byOrg = new LinkedHashMap<>();
        for (Row r : rows) {
            byOrg.computeIfAbsent(r.orgId(), k -> new Establishment(k, r.name(), new ArrayList<>()))
                    .roles().add(r.role());
        }
        return List.copyOf(byOrg.values());
    }

    /**
     * Valida que el usuario pueda operar en ese establecimiento (US-05, NEX-24).
     *
     * @return false si el gimnasio está inactivo o la afiliación no está vigente.
     */
    public boolean canOperateIn(long userId, long organizationId) {
        return jdbc.sql("""
                SELECT EXISTS(
                  SELECT 1 FROM organization_members om
                  JOIN organizations o ON o.id = om.organization_id AND o.is_active
                  WHERE om.user_id = :id AND om.organization_id = :org AND om.is_active)
                """)
                .param("id", userId)
                .param("org", organizationId)
                .query((rs, n) -> rs.getBoolean(1))
                .single();
    }

    /**
     * Suma un fallo y, si llega al máximo, bloquea la cuenta. Todo en un solo
     * UPDATE atómico: leer
     * el contador y luego escribirlo perdería fallos cuando llegan intentos
     * simultáneos. El WHERE
     * repite la condición "activa y no bloqueada" para que un intento concurrente
     * que llegó tarde
     * no sume ni extienda un bloqueo que otro ya aplicó. Al bloquear, el contador
     * vuelve a 0
     * para que, pasados los 15 minutos, la persona tenga de nuevo 5 intentos.
     *
     * @return true si este fallo fue el que bloqueó la cuenta
     */
    private boolean registerFailedAttempt(long userId) {
        return jdbc.sql("""
                UPDATE users
                SET failed_login_count = CASE WHEN failed_login_count + 1 >= :max
                                              THEN 0 ELSE failed_login_count + 1 END,
                    locked_until = CASE WHEN failed_login_count + 1 >= :max
                                        THEN now() + make_interval(mins => :minutes)
                                        ELSE locked_until END
                WHERE id = :id AND is_active AND (locked_until IS NULL OR locked_until <= now())
                RETURNING (locked_until IS NOT NULL AND locked_until > now()) AS just_locked
                """)
                .param("max", MAX_FAILED_ATTEMPTS)
                .param("minutes", LOCK_MINUTES)
                .param("id", userId)
                .query((rs, n) -> rs.getBoolean("just_locked"))
                .optional()
                .orElse(false);
    }

    /**
     * Un acceso exitoso reinicia el contador (D-15: el SRS no lo define; se asume
     * reinicio).
     */
    private void resetFailedAttempts(long userId) {
        jdbc.sql("""
                UPDATE users SET failed_login_count = 0, locked_until = NULL
                WHERE id = :id AND (failed_login_count <> 0 OR locked_until IS NOT NULL)
                """)
                .param("id", userId)
                .update();
    }

    /**
     * Cambia la contraseña de quien tiene la sesión abierta (US-02, RF-102): la
     * temporal del primer
     * ingreso o una voluntaria. Siempre exige la contraseña actual (en el caso de
     * la temporal, la temporal).
     * Guarda solo el hash, limpia la marca de cambio pendiente y su vigencia, y
     * revoca las demás
     * sesiones del usuario; la actual se conserva. No se audita: la lista de
     * eventos (RF-105) incluye el
     * restablecimiento asistido, no el cambio propio.
     */
    @Transactional
    public PasswordChangeResult changePassword(long userId, String current, String newPassword,
            String currentSessionId) {
        if (newPassword == null || newPassword.length() < MIN_PASSWORD_LENGTH) {
            return PasswordChangeResult.TOO_SHORT;
        }
        if (tooLong(newPassword)) {
            return PasswordChangeResult.TOO_LONG;
        }
        if (isWeak(newPassword)) {
            return PasswordChangeResult.TOO_WEAK;
        }
        String storedHash = jdbc.sql("SELECT password_hash FROM users WHERE id = :id")
                .param("id", userId).query(String.class).single();
        if (current == null || tooLong(current) || !encoder.matches(current, storedHash)) {
            return PasswordChangeResult.WRONG_CURRENT;
        }
        if (encoder.matches(newPassword, storedHash)) {
            return PasswordChangeResult.SAME_AS_CURRENT;
        }
        jdbc.sql("""
                UPDATE users
                SET password_hash = :hash, must_change_password = false, temp_password_expires_at = NULL
                WHERE id = :id
                """)
                .param("hash", encoder.encode(newPassword))
                .param("id", userId)
                .update();
        sessions.findByPrincipalName(String.valueOf(userId)).keySet().stream()
                .filter(sessionId -> !sessionId.equals(currentSessionId))
                .forEach(sessionId -> sessions.deleteById(sessionId));
        return PasswordChangeResult.CHANGED;
    }

    /**
     * Restablecimiento asistido (US-04, RF-103, RN-38): un Staff, Administrador o
     * el
     * Administrador Master asigna una contraseña temporal a una cuenta. La temporal
     * se muestra una sola vez (en el resultado), levanta el bloqueo y revoca las
     * sesiones del titular. Queda auditado como PASSWORD_RESET.
     */
    @Transactional
    public ResetResult resetPassword(long actorId, Long activeOrgId, long targetId, String ip) {
        boolean targetExists = jdbc.sql("SELECT EXISTS(SELECT 1 FROM users WHERE id = :id AND is_active)")
                .param("id", targetId)
                .query((rs, n) -> rs.getBoolean(1))
                .single();
        if (!targetExists) {
            return new ResetResult(ResetStatus.TARGET_NOT_FOUND, null);
        }
        boolean actorMaster = jdbc.sql("SELECT is_platform_admin FROM users WHERE id = :id")
                .param("id", actorId)
                .query((rs, n) -> rs.getBoolean(1))
                .optional()
                .orElse(false);

        Long orgForAudit;
        if (actorMaster) {
            orgForAudit = null; // evento global
        } else {
            // El filtro ya exigió establecimiento activo; org nula aquí = sin permiso.
            if (activeOrgId == null) {
                return new ResetResult(ResetStatus.FORBIDDEN, null);
            }
            List<String> roles = jdbc.sql("""
                    SELECT mr.role::text
                    FROM organization_members om
                    JOIN member_roles mr ON mr.member_id = om.id
                    WHERE om.user_id = :actor AND om.organization_id = :org AND om.is_active
                    """)
                    .param("actor", actorId)
                    .param("org", activeOrgId)
                    .query(String.class)
                    .list();
            if (!roles.contains("admin") && !roles.contains("staff")) {
                return new ResetResult(ResetStatus.FORBIDDEN, null);
            }
            if (!canOperateIn(targetId, activeOrgId)) {
                return new ResetResult(ResetStatus.TARGET_NOT_FOUND, null);
            }
            long memberships = jdbc.sql("""
                    SELECT count(*)
                    FROM organization_members om
                    JOIN organizations o ON o.id = om.organization_id AND o.is_active
                    WHERE om.user_id = :target AND om.is_active
                    """)
                    .param("target", targetId)
                    .query(Long.class)
                    .single();
            if (memberships > 1 && hasLoggedIn(targetId)) {
                return new ResetResult(ResetStatus.MASTER_REQUIRED, null);
            }
            orgForAudit = activeOrgId;
        }

        String temporary = generateTemporaryPassword();
        jdbc.sql("""
                UPDATE users
                SET password_hash = :hash, must_change_password = true,
                    temp_password_expires_at = now() + make_interval(hours => :hours),
                    failed_login_count = 0, locked_until = NULL
                WHERE id = :id
                """)
                .param("hash", encoder.encode(temporary))
                .param("hours", TEMP_PASSWORD_HOURS)
                .param("id", targetId)
                .update();
        sessions.findByPrincipalName(String.valueOf(targetId)).keySet()
                .forEach(sessionId -> sessions.deleteById(sessionId));
        audit.record(AuditEventType.PASSWORD_RESET, actorId, orgForAudit, "user", targetId, ip, null);
        return new ResetResult(ResetStatus.OK, temporary);
    }

    /** Cuenta encontrada por {@link #lookupByEmail}. */
    public record UserLookup(long id, String firstName, String lastName, String email) {
    }

    /**
     * Busca una cuenta activa por correo exacto, solo para el Master: es la forma de dar con quien se registró
     * solo y no pertenece a ningún gimnasio, para restablecerle la contraseña. Vacío si el actor no es Master o
     * no hay cuenta.
     */
    public Optional<UserLookup> lookupByEmail(long actorId, String email) {
        boolean actorMaster = jdbc.sql("SELECT is_platform_admin FROM users WHERE id = :id")
                .param("id", actorId)
                .query((rs, n) -> rs.getBoolean(1))
                .optional()
                .orElse(false);
        if (!actorMaster || email == null || email.isBlank()) {
            return Optional.empty();
        }
        return jdbc.sql("""
                SELECT id, first_name, last_name, email
                FROM users
                WHERE lower(email) = lower(:email) AND is_active AND NOT is_platform_admin
                """)
                .param("email", email.trim())
                .query((rs, n) -> new UserLookup(rs.getLong("id"), rs.getString("first_name"),
                        rs.getString("last_name"), rs.getString("email")))
                .optional();
    }

    /**
     * ¿La cuenta ya tuvo un ingreso exitoso? Se sabe por su LOGIN auditado (US-01).
     */
    private boolean hasLoggedIn(long userId) {
        return jdbc.sql("""
                SELECT EXISTS(SELECT 1 FROM audit_events
                              WHERE actor_user_id = :id AND event_type = 'LOGIN')
                """)
                .param("id", userId)
                .query((rs, n) -> rs.getBoolean(1))
                .single();
    }

    /**
     * Contraseña temporal nueva, sin tocar la BD ni auditar: la usa quien crea una
     * cuenta (US-09).
     */
    // public record TemporaryPassword(String plaintext, String hash) { }

    public TemporaryPassword newTemporaryPassword() {
        String temporary = generateTemporaryPassword();
        return new TemporaryPassword(temporary, encoder.encode(temporary));
    }

    /**
     * Revoca todas las sesiones de un usuario (al perder un rol, defensa en
     * profundidad).
     */
    public void revokeUserSessions(long userId) {
        sessions.findByPrincipalName(String.valueOf(userId)).keySet()
                .forEach(sessionId -> sessions.deleteById(sessionId));
    }

    private String generateTemporaryPassword() {
        StringBuilder sb = new StringBuilder(TEMP_PASSWORD_LENGTH);
        for (int i = 0; i < TEMP_PASSWORD_LENGTH; i++) {
            sb.append(TEMP_ALPHABET[random.nextInt(TEMP_ALPHABET.length)]);
        }
        return sb.toString();
    }

    /**
     * Auto-registro público (BE-11, NEX-102): un visitante crea solo su cuenta,
     * sin roles ni afiliación. La contraseña es la elegida por el visitante
     * (entre 10 y 64 caracteres y no débil, H-01/NEX-112; RNF-06); no hay contraseña temporal. El INSERT usa
     * ON CONFLICT DO NOTHING (sin comprobación previa): si choca, el resultado dice qué dato se repite
     * (NEX-149, decisión del 28/11: se abandona el conflicto genérico; el freno contra la enumeración es el
     * tope de {@link RegisterRateLimiter}). Queda auditado con la IP.
     */
    @Transactional
    public RegisterResult register(String documentType, String documentNumber, String firstName,
            String lastName, LocalDate birthDate, String email,
            String password, String ip) {
        Optional<Long> created = jdbc.sql("""
                INSERT INTO users (document_type, document_number, first_name, last_name, birth_date,
                                   email, password_hash, must_change_password, temp_password_expires_at,
                                   is_platform_admin, is_active)
                VALUES (CAST(:type AS document_type), :number, :first, :last, :birth, :email, :hash,
                        false, NULL, false, true)
                ON CONFLICT DO NOTHING
                RETURNING id
                """)
                .param("type", documentType)
                .param("number", documentNumber)
                .param("first", firstName)
                .param("last", lastName)
                .param("birth", birthDate)
                .param("email", email.trim())
                .param("hash", encoder.encode(password))
                .query((rs, n) -> rs.getLong("id"))
                .optional();
        if (created.isEmpty()) {
            return whichIsTaken(email, documentNumber);
        }
        long userId = created.get();
        audit.record(AuditEventType.ACCOUNT_SELF_REGISTERED, userId, null, "user", userId, ip, null);
        return new RegisterResult(RegisterStatus.CREATED, userId);
    }

    /**
     * Registro con Google (NEX-148): crea la cuenta Cliente de un correo que Google verificó y la
     * persona completó con sus datos y la aceptación de la política. Igual que {@link #register}
     * (sin roles ni afiliación), pero sin contraseña: se guarda el hash de 32 bytes aleatorios que
     * nadie conoce, así que la cuenta solo entra por Google o tras un restablecimiento asistido.
     * El INSERT usa ON CONFLICT DO NOTHING: una carrera por el correo (índice sobre lower(email)) o
     * por el documento se resuelve aquí como {@code DOCUMENT_TAKEN}, {@code EMAIL_TAKEN} o {@code TAKEN},
     * sin una excepción que deje abortada la transacción (con PostgreSQL ya no se podría auditar ni
     * confirmar). Audita el registro (con
     * la versión de la política vigente en el servidor) y el ingreso, ambos con {@code method=google}.
     */
    @Transactional
    public RegisterResult registerWithGoogle(String email, String documentType, String documentNumber,
            String firstName, String lastName, LocalDate birthDate, String policyVersion, String ip) {
        byte[] secret = new byte[32];
        random.nextBytes(secret);
        String unusableHash = encoder.encode(java.util.Base64.getEncoder().encodeToString(secret));
        Optional<Long> created = jdbc.sql("""
                INSERT INTO users (document_type, document_number, first_name, last_name, birth_date,
                                   email, password_hash, must_change_password, temp_password_expires_at,
                                   is_platform_admin, is_active)
                VALUES (CAST(:type AS document_type), :number, :first, :last, :birth, :email, :hash,
                        false, NULL, false, true)
                ON CONFLICT DO NOTHING
                RETURNING id
                """)
                .param("type", documentType)
                .param("number", documentNumber)
                .param("first", firstName)
                .param("last", lastName)
                .param("birth", birthDate)
                .param("email", email.trim().toLowerCase(java.util.Locale.ROOT))
                .param("hash", unusableHash)
                .query((rs, n) -> rs.getLong("id"))
                .optional();
        if (created.isEmpty()) {
            return whichIsTaken(email, documentNumber);
        }
        long userId = created.get();
        audit.record(AuditEventType.ACCOUNT_SELF_REGISTERED, userId, null, "user", userId, ip,
                Map.of("method", "google", "policyVersion", policyVersion));
        audit.record(AuditEventType.LOGIN, userId, null, "user", userId, ip, Map.of("method", "google"));
        return new RegisterResult(RegisterStatus.CREATED, userId);
    }

    /**
     * Qué dato chocó cuando el INSERT no creó fila (NEX-149). Se consulta en la misma transacción, que
     * {@code ON CONFLICT DO NOTHING} deja válida; una fila de una transacción concurrente aún sin confirmar
     * ya se esperó en el INSERT, así que aquí se ve. La unicidad del documento es solo por número (V2), sin
     * el tipo. Si los dos chocan se informa el documento (el orden del formulario). Si no se encuentra
     * ninguno (la fila desapareció entre el INSERT y esta consulta), {@code TAKEN}: el único caso sin campo.
     */
    private RegisterResult whichIsTaken(String email, String documentNumber) {
        boolean documentExists = jdbc.sql("SELECT EXISTS(SELECT 1 FROM users WHERE document_number = :number)")
                .param("number", documentNumber)
                .query((rs, n) -> rs.getBoolean(1))
                .single();
        if (documentExists) {
            return new RegisterResult(RegisterStatus.DOCUMENT_TAKEN, null);
        }
        boolean emailExists = jdbc.sql("SELECT EXISTS(SELECT 1 FROM users WHERE lower(email) = lower(:email))")
                .param("email", email.trim())
                .query((rs, n) -> rs.getBoolean(1))
                .single();
        return new RegisterResult(emailExists ? RegisterStatus.EMAIL_TAKEN : RegisterStatus.TAKEN, null);
    }

    @Transactional
    public void logout(long userId, String ip) {
        audit.record(AuditEventType.LOGOUT, userId, null, "user", userId, ip, null);
    }
}