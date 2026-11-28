# Mockups definitivos de NexFit (versión web MVP, 28/11/2026)

Guía visual para rehacer el frontend. Cada archivo de `pantallas/` es una pantalla. Lienzo original (navegable): https://claude.ai/artifact/EgzsAdbxE4KgcewCGW3P9d, página «1 · MVP web con API».

## Cómo leer los archivos
- Son páginas en formato «Design Component»: los **estilos en línea son los valores exactos** (colores, tamaños, espaciados, radios, sombras) y el texto es el copy final.
- `{{ algo }}`, `<sc-for>`, `<sc-if>`, `<x-dc>`, `<helmet>` y el `<script type="text/x-dc">` son del editor de mockups: **no se copian**; en Angular se reemplazan por `@for`, `@if`, señales y los servicios de `core/`.
- Las imágenes están en `img/` (ilustraciones de muestra hechas para NexFit, libres de uso). Copiar a `frontend/public/img/` solo las que se usen. Las de ejercicios y equipos del API ya existen en `frontend/public/img/ejercicios` y `equipos`.
- Los datos (nombres, cifras) son de ejemplo: en la app salen del API.

## Reglas
- **Solo web** (lo que se presenta el lunes en Vercel). El diseño móvil queda para después.
- **No inventar endpoints ni datos:** cada pantalla usa solo lo listado abajo. Si algo no está en `docs/api/README.md`, no va.
- Sin dependencias nuevas (ni Tailwind ni librerías de iconos): iconos SVG en línea, como en los mockups.
- Tokens en `frontend/src/styles.css`: `--acento` por defecto **lima `#C8F03C`** con texto tinta `#12151A` encima (el usuario lo puede cambiar en Apariencia), fondo `#F3F4EF`, superficie blanca, texto secundario `#5B616B`, borde `#E3E5DE`, menú lateral tinta. Tipografías ya autoalojadas: Space Grotesk (títulos) e Inter (texto).
- Espaciado en múltiplos de 4 (4, 8, 12, 16, 24, 32, 48, 64); radios 12 (botón y campo), 20 (tarjeta); controles de al menos 44 px; contraste ≥ 4,5:1. El lima nunca como texto sobre blanco.
- Logo: cuadro lima redondeado con la «N» y dos discos (ver `04-Login.html` y el menú lateral) + «NexFit» en Space Grotesk 700.
- No mostrar «Ingresos del mes» (`monthRevenue`) en el panel. Sin botones de cobro: la renovación es en recepción.
- Cambios en ramas con PR (lo pidió el profesor). Capturas del antes y el después de cada pantalla.

## Orden de trabajo
1. `01-SistemaDiseno` + menú lateral por rol (base para todo).
2. Público y acceso: `02` a `06`.
3. Cliente: `07` a `12`.
4. Entrenador y Recepción: `13` a `17`.
5. Administrador y Master: `18` a `23`.

## Página 1 · MVP: qué usa del API y qué hay que hacer en el front
### Sistema de diseño (pedido del profesor)
- **Sistema de diseño** — API: Tokens ya en frontend/src/styles.css. Front: Cambiar --acento por defecto a lima y aplicar escala 4/8, radios y componentes base.

### Público y acceso
- **Inicio público y directorio** — API: GET /public/gyms (nombre y sedes con ciudad, paginado). Front: Página de inicio con hero, buscador, filtro por ciudad (en el front, con las ciudades de las sedes) y tarjetas con iniciales (el API público no da imagen).
- **Página del gimnasio** — API: GET /public/gyms/{id}: sedes (dirección, ciudad) y planes (nombre, precio, días). Front: Planes en tarjetas, sedes en lista, pasos para afiliarse (texto fijo).
- **Iniciar sesión** — API: POST /auth/login, «Continuar con Google» (/oauth2/authorization/google), bloqueo tras 5 fallos. Front: Panel con imagen, mostrar contraseña. Sin «Recordarme» ni recuperación por correo (no existen).
- **Crear cuenta** — API: POST /auth/register y 409 con campo (DOCUMENT_TAKEN / EMAIL_TAKEN, NEX-149). Front: Mostrar el 409 junto a su campo, reglas de contraseña en vivo. /auth/register no recibe acceptPolicy: la casilla queda en fase 2.
- **Completar registro (Google)** — API: GET/POST /auth/google-registration (NEX-149, ya en código: /completar-registro). Front: Solo ajustar al sistema de diseño.

### Cliente
- **Cliente · Inicio** — API: GET /my-progress, /body-weight, /memberships, /routines (con kcal y minutos), /bookings, /check-ins; POST /check-ins y check-out. Front: «Registrar mi entrada» en vez de QR. Tarjeta de membresía con días. Quitar calorías semanales, nivel e insignias.
- **Cliente · Mis rutinas** — API: GET /routines y /routines/{id} (categoría, nivel, minutos, kcal, ejercicios con imagen, series, reps, descanso). Front: Solo «Mis rutinas» (activas y archivadas). Categorías: Fuerza, Cardio, Movilidad.
- **Cliente · Entrenando** — API: GET /routines/{id}, POST /workouts con los ejercicios marcados. Front: Cronómetro y descanso en el front. Imagen y descripción del ejercicio (no hay video). Sin peso en kg.
- **Cliente · Clases y reservas** — API: GET /classes (cupos libres, entrenador, sede), POST /bookings, PATCH /bookings/{id}/cancel. Front: Selector de día y sede. Clase llena: botón deshabilitado (no hay lista de espera).
- **Cliente · Mi progreso** — API: GET /my-progress, PUT /my-goal, GET/POST /body-weight, GET /workouts, GET /check-ins. Front: Gráfico de peso dibujado en el front.
- **Cliente · Perfil** — API: GET/PATCH /me, GET /memberships, GET /payments, GET /auth/establishments, POST /auth/password; Apariencia ya existe en el front. Front: Unir Mi perfil, Pagos, Apariencia y Cambiar contraseña en una pantalla con pestañas.


### Entrenador
- **Entrenador · Mis alumnos** — API: GET /my-students (nombre, edad, contacto de emergencia, rutinas activas, última entrada), GET /classes. Front: Filtros y conteos calculados en el front.
- **Entrenador · Ficha del alumno** — API: Datos de /my-students, GET /routines?cliente, GET /check-ins del alumno, PATCH /routines/{id}/archive. Front: Ficha nueva con lo que ya da el API (sin peso ni notas).
- **Entrenador · Crear rutina** — API: POST/PUT /routines (categoría, nivel, minutos y kcal estimados, ejercicios con orden, series, reps, descanso), GET/POST /exercises. Front: Sin peso en kg ni video.

### Recepción (Staff)
- **Recepción · Registrar entrada** — API: GET /clients (búsqueda), GET /memberships, POST /check-ins, PATCH check-out, GET /check-ins?onlyOpen. Front: Buscar por documento en vez de escanear QR. «En el gimnasio ahora» = entradas abiertas.
- **Recepción · Clientes y afiliación** — API: GET /clients/search, POST /clients, GET /clients, POST /memberships con pago, renovar, POST /payments. Front: Afiliación, plan y pago en un panel de 3 pasos.

### Administrador de gimnasio
- **Admin · Panel del gimnasio** — API: GET /dashboard/gym (entradas hoy, clientes activos, membresías vigentes y por vencer, ocupación), GET /check-ins, /equipment, /classes, /trainers. Front: Entradas por hora y recientes calculadas en el front con /check-ins de hoy. NO mostrar monthRevenue (acuerdo 8).
- **Admin · Personal y roles** — API: GET/POST/PATCH /staff, activar y desactivar, contraseña temporal. Front: Panel lateral para editar roles y especialidad.
- **Admin · Clases y horarios** — API: GET/POST/PUT /classes, PATCH /classes/{id}/cancel. Front: Vista de semana en el front. Sin repetición automática (cada clase es por fecha).
- **Admin · Equipos** — API: GET/POST/PUT /equipment, PATCH status (disponible, mantenimiento, fuera de servicio, retirado), imagen. Front: Tarjetas con imagen y filtros por estado y sede.
- **Admin · Planes y sedes** — API: Planes y sedes: GET/POST/PUT y activar/desactivar. Front: Una sola pantalla para los dos.

### Master de la plataforma
- **Master · Plataforma** — API: GET /dashboard/platform, /establishments, asignar administrador, EPS, /audit/events. Front: Alerta de gimnasio sin administrador (en el front).

