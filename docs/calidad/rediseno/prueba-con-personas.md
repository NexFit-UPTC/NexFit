# Prueba de usabilidad con personas (E7 y tarea opcional de E3)

Plantilla para llenar a mano. Escenario: **E7 · Usabilidad** en [escenarios-calidad.md](../escenarios-calidad.md). Mediciones de Lighthouse y límites en [README.md](README.md).

**Estado: pendiente.** Aún no hay resultados; todas las tablas están vacías a propósito.

## Qué se mide

Una persona ajena al equipo, sin capacitación, parte de `/inicio` con la sesión ya iniciada. Debe **registrar su entrada al gimnasio** y **abrir su rutina**.

- **Cronómetro:** empieza cuando la persona termina de oír el guion, con `/inicio` cargado; termina cuando ve su rutina abierta en `/rutinas` habiendo registrado antes su entrada («Entraste a las …»). El orden es libre.
- **Error:** un clic en un control que no lleva a la meta, volver atrás, pedir ayuda, o un mensaje de error de la aplicación. Repetir una acción tras un error cuenta como otro error.
- **Éxito de la persona:** ambas acciones completas, **≤ 30 s y 0 errores**.
- **E7 se cumple** si lo logran **al menos 4 de 5** personas (y Lighthouse Accesibilidad ≥ 90, ya medido).

## Guion (lo que se dice, sin pistas)

Leer tal cual, sin añadir nada:

> «Esta es NexFit, la aplicación de un gimnasio. Tú eres una persona que acaba de llegar al gimnasio y ya tiene una cuenta. Quiero que avises que llegaste y que abras la rutina que te asignó tu entrenador. Haz lo que harías normalmente; yo no te voy a ayudar, pero puedes pensar en voz alta. Dime «listo» cuando termines.»

Reglas para quien modera:

- No nombrar botones, menús ni pantallas («Registrar mi entrada», «Rutinas», «Empezar»).
- Si la persona pide ayuda, anotarlo como error y responder solo «haz lo que harías normalmente».
- Si pasan 90 s sin terminar, detener, anotar «no completó» y los motivos.
- No corregir ni explicar durante la prueba; las preguntas van al final.

## Preparación

Todo corre en el portátil. Los scripts de cuentas viven en `%TEMP%\nex154` (fuera del repositorio; si se borró esa carpeta, hay que volver a crearlos). **Cada participante usa una cuenta distinta: `cliente1.vital` a `cliente5.vital` (`@nexfit.test`)**, todas del gimnasio Vital Studio, con membresía vigente (hasta el 08/12/2026 o después) y rutinas activas.

1. **Backend y base:** `docker ps` debe mostrar `nexfit-api-local` (puerto 8080) y `nexfit-db-1` arriba. Si no, `docker start nexfit-db-1 nexfit-api-local` (sin recrearlos).
2. **Frontend de la prueba: `npm start` en `frontend/`, puerto 4200.** Antes, comprobar que el puerto 4200 está libre: `Get-NetTCPConnection -LocalPort 4200` (si devuelve algo, otro proceso lo usa; no arrancar hasta resolverlo). Usa `proxy.conf.json` (`/api` → `http://localhost:8080`), por lo que la cookie de sesión es de mismo origen. No hace falta el servidor de producción del puerto 4300 (ese es solo para Lighthouse).
3. **Claves de prueba** (una sola vez): `powershell -ExecutionPolicy Bypass -File "$env:TEMP\nex154\preparar-cuentas.ps1"`. Guarda los hashes originales de las 5 cuentas en `hashes-originales.sql` y fija la clave de prueba con pgcrypto dentro de una transacción (la extensión no queda instalada). Si el respaldo ya existe, lo conserva. Hay que verificar que ya se haya corrido y que la clave sea la que se recuerda; si no, volver a correrlo.
4. **Sesión de cada persona** (la prepara el moderador antes de que llegue la persona; no se usa `iniciar-sesion.ps1`):
   1. Abrir una ventana **InPrivate** en `http://localhost:4200/login`.
   2. Iniciar sesión a mano con `clienteN.vital@nexfit.test` (N = n.º del participante) y la clave de prueba.
   3. Dejar la pantalla en `/inicio`.
   4. Al terminar la prueba, cerrar esa ventana InPrivate (con eso se pierde la sesión). Cada participante usa una ventana nueva.

   La sesión vence a los 30 minutos de inactividad.

**¿Por qué sesión ya iniciada en `/inicio`?** E7 mide «desde el inicio»: operabilidad de entrada y rutina. El login se evalúa aparte (Lighthouse) y así el tiempo no mezcla escribir la clave con encontrar la acción.

**Antes de cada persona:** confirmar que su cuenta no tenga una entrada abierta (la pantalla no debe decir «Entraste a las …»). Las cuentas parten sin entradas abiertas.

## Resultados por participante

| N.º | Cuenta | Perfil (sin nombre) | Tiempo (s) | Errores | Éxito (sí/no) | Comentarios |
| -- | -- | -- | -- | -- | -- | -- |
| 1 | cliente1.vital | | | | | |
| 2 | cliente2.vital | | | | | |
| 3 | cliente3.vital | | | | | |
| 4 | cliente4.vital | | | | | |
| 5 | cliente5.vital | | | | | |

Perfil sugerido: rango de edad, uso habitual de aplicaciones web (bajo/medio/alto), si va a un gimnasio.

## Cálculo final

- Personas que cumplen **≤ 30 s y 0 errores**: ___ de ___
- ¿Se cumple «4 de 5»? **sí / no**
- Mediana del tiempo (s): ___ · Total de errores: ___
- Lighthouse (ya medido, 28/11/2026): Login 100, `/inicio` 96, `/clases-reservas` 100 → **cumple** ≥ 90.
- **Veredicto E7:** cumplido / no cumplido

## Heurísticas de Nielsen observadas

Severidad: 0 = no es un problema, 1 = cosmético, 2 = menor, 3 = mayor, 4 = catastrófico.

| # | Heurística | Hallazgo | Severidad (0–4) |
| -- | -- | -- | -- |
| 1 | Visibilidad del estado del sistema | | |
| 2 | Coincidencia entre el sistema y el mundo real | | |
| 3 | Control y libertad del usuario | | |
| 4 | Consistencia y estándares | | |
| 5 | Prevención de errores | | |
| 6 | Reconocer en lugar de recordar | | |
| 7 | Flexibilidad y eficiencia de uso | | |
| 8 | Diseño estético y minimalista | | |
| 9 | Ayudar a reconocer, diagnosticar y recuperarse de los errores | | |
| 10 | Ayuda y documentación | | |

## Tarea opcional de E3 (Recepción: asistencia y pago en ≤ 3 pasos)

Opcional y **separada de E7**: E3 sale del RNF-03 aprobado y no se modifica. Si hay tiempo, con el usuario de Recepción del conjunto `demo` (ver [usuarios-demo.md](../../seeds/usuarios-demo.md)), pedir **registrar una asistencia** y **registrar un pago** desde el menú principal y contar los pasos (clics hasta terminar; meta: 3 o menos), con al menos 3 personas ajenas. La tabla para registrarlo está en [usabilidad-y-compatibilidad.md](../usabilidad-y-compatibilidad.md), sección 1. No se anota nada en esa tabla desde esta plantilla.

## Al terminar

1. Cerrar la ventana InPrivate del último participante.
2. Correr `powershell -ExecutionPolicy Bypass -File "$env:TEMP\nex154\restaurar-cuentas.ps1"`. Lista las entradas creadas durante la prueba, **cierra con check-out** (UPDATE, sin borrar) las que sigan abiertas, repone los hashes originales de las 5 cuentas y borra `hashes-originales.sql`.
3. Dejar constancia de las entradas de prueba creadas (no se borran; RN: sin borrado físico):

| Cuenta | Hora de entrada | Hora de salida | Cerrada por el script (sí/no) |
| -- | -- | -- | -- |
| | | | |

4. Detener `npm start`. Para parar los contenedores sin perder datos: `docker stop nexfit-api-local nexfit-db-1` (nunca con `-v`).
5. Copiar los resultados a la tabla de arriba, actualizar el «Estado» de E7 en [escenarios-calidad.md](../escenarios-calidad.md) y no subir al repositorio ningún archivo de `%TEMP%\nex154`.
