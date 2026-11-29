# Rediseño del frontend: evidencia y medición (NEX-154, TT-24)

Fecha de las mediciones: 28/11/2026 (hora de Bogotá). Cubre FE-13 a FE-16 (NEX-150 a NEX-153), ya en `main` por el release [#130](https://github.com/NexFit-UPTC/NexFit/pull/130) (`4fe2260b`, v13). El escenario de calidad asociado es **E7 · Usabilidad** en [escenarios-calidad.md](../escenarios-calidad.md); la prueba con personas se registra en [prueba-con-personas.md](prueba-con-personas.md).

## Capturas antes y después

Las capturas viven en [`../capturas/`](../capturas/). «—» significa que esa variante no se capturó en ese lado (por ejemplo, una pantalla nueva sin «antes»). La numeración 01–23 sigue los mockups definitivos (`docs/frontend/mockups-definitivos/pantallas/`); las capturas de FE-13 usan su propio orden 01–05 y la columna indica a qué mockup corresponden. El mockup 01 (sistema de diseño) no tiene captura: son los tokens de `styles.css`.

### FE-13 · NEX-150 · Sistema de diseño y pantallas públicas

| Pantalla | Antes | Después |
| -- | -- | -- |
| 01-inicio-publico (mockup 02) | [ver](../capturas/fe-13/antes/01-inicio-publico.png) | [ver](../capturas/fe-13/despues/01-inicio-publico.png) |
| 02-gimnasio-detalle (mockup 03) | [ver](../capturas/fe-13/antes/02-gimnasio-detalle.png) | [ver](../capturas/fe-13/despues/02-gimnasio-detalle.png) |
| 03-login (mockup 04) | [ver](../capturas/fe-13/antes/03-login.png) | [ver](../capturas/fe-13/despues/03-login.png) |
| 04-registro (mockup 05) | [ver](../capturas/fe-13/antes/04-registro.png) | [ver](../capturas/fe-13/despues/04-registro.png) |
| 05-completar-registro (mockup 06) | [ver](../capturas/fe-13/antes/05-completar-registro.png) | [ver](../capturas/fe-13/despues/05-completar-registro.png) |

### FE-14 · NEX-151 · Menú lateral y pantallas del Cliente

| Pantalla | Antes | Después |
| -- | -- | -- |
| 07-inicio | [ver](../capturas/fe-14/antes-07-inicio.png) | [ver](../capturas/fe-14/despues-07-inicio.png) |
| 08-rutinas | [ver](../capturas/fe-14/antes-08-rutinas.png) | [ver](../capturas/fe-14/despues-08-rutinas.png) |
| 09-entrenando | — | [ver](../capturas/fe-14/despues-09-entrenando.png) |
| 10-clases | [ver](../capturas/fe-14/antes-10-clases.png) | [ver](../capturas/fe-14/despues-10-clases.png) |
| 11-progreso | [ver](../capturas/fe-14/antes-11-progreso.png) | [ver](../capturas/fe-14/despues-11-progreso.png) |
| 12-perfil | [ver](../capturas/fe-14/antes-12-perfil.png) | [ver](../capturas/fe-14/despues-12-perfil.png) |

**Menús por rol**

| Menú | Antes | Después |
| -- | -- | -- |
| admin | [ver](../capturas/fe-14/antes-menu-admin.png) | [ver](../capturas/fe-14/despues-menu-admin.png) |
| cliente | [ver](../capturas/fe-14/antes-menu-cliente.png) | [ver](../capturas/fe-14/despues-menu-cliente.png) |
| entrenador | [ver](../capturas/fe-14/antes-menu-entrenador.png) | [ver](../capturas/fe-14/despues-menu-entrenador.png) |
| master | [ver](../capturas/fe-14/antes-menu-master.png) | [ver](../capturas/fe-14/despues-menu-master.png) |
| recepcion | [ver](../capturas/fe-14/antes-menu-recepcion.png) | [ver](../capturas/fe-14/despues-menu-recepcion.png) |

### FE-15 · NEX-152 · Entrenador y Recepción

| Pantalla | Antes | Después |
| -- | -- | -- |
| 13-mis-alumnos | [ver](../capturas/fe-15/antes/13-mis-alumnos.png) | [ver](../capturas/fe-15/despues/13-mis-alumnos.png) |
| 14-ficha-alumno | — | [ver](../capturas/fe-15/despues/14-ficha-alumno.png) |
| 15-crear-rutina | [ver](../capturas/fe-15/antes/15-crear-rutina.png) | [ver](../capturas/fe-15/despues/15-crear-rutina.png) |
| 16-recepcion | [ver](../capturas/fe-15/antes/16-recepcion.png) | [ver](../capturas/fe-15/despues/16-recepcion.png) |
| 16-recepcion-inicial | — | [ver](../capturas/fe-15/despues/16-recepcion-inicial.png) |
| 17-afiliar-formulario | [ver](../capturas/fe-15/antes/17-afiliar-formulario.png) | — |
| 17-afiliar-paso1 | — | [ver](../capturas/fe-15/despues/17-afiliar-paso1.png) |
| 17-afiliar-paso2 | — | [ver](../capturas/fe-15/despues/17-afiliar-paso2.png) |
| 17-afiliar-paso3 | — | [ver](../capturas/fe-15/despues/17-afiliar-paso3.png) |
| 17-clientes | [ver](../capturas/fe-15/antes/17-clientes.png) | [ver](../capturas/fe-15/despues/17-clientes.png) |
| 17-renovar | — | [ver](../capturas/fe-15/despues/17-renovar.png) |

**Menús por rol**

| Menú | Antes | Después |
| -- | -- | -- |
| entrenador | [ver](../capturas/fe-15/antes/menu-entrenador.png) | [ver](../capturas/fe-15/despues/menu-entrenador.png) |
| recepcion | [ver](../capturas/fe-15/antes/menu-recepcion.png) | [ver](../capturas/fe-15/despues/menu-recepcion.png) |

### FE-16 · NEX-153 · Administrador y Master

| Pantalla | Antes | Después |
| -- | -- | -- |
| 18-admin-panel | [ver](../capturas/fe-16/antes/18-admin-panel.png) | [ver](../capturas/fe-16/despues/18-admin-panel.png) |
| 18-admin-panel-con-entradas | — | [ver](../capturas/fe-16/despues/18-admin-panel-con-entradas.png) |
| 19-admin-personal | [ver](../capturas/fe-16/antes/19-admin-personal.png) | [ver](../capturas/fe-16/despues/19-admin-personal.png) |
| 19-admin-personal-panel | — | [ver](../capturas/fe-16/despues/19-admin-personal-panel.png) |
| 20-admin-clases | [ver](../capturas/fe-16/antes/20-admin-clases.png) | — |
| 20-admin-clases-lista | — | [ver](../capturas/fe-16/despues/20-admin-clases-lista.png) |
| 20-admin-clases-programar | — | [ver](../capturas/fe-16/despues/20-admin-clases-programar.png) |
| 20-admin-clases-semana | — | [ver](../capturas/fe-16/despues/20-admin-clases-semana.png) |
| 21-admin-equipos | [ver](../capturas/fe-16/antes/21-admin-equipos.png) | [ver](../capturas/fe-16/despues/21-admin-equipos.png) |
| 21-admin-equipos-fuera-de-servicio | — | [ver](../capturas/fe-16/despues/21-admin-equipos-fuera-de-servicio.png) |
| 21-admin-equipos-panel | — | [ver](../capturas/fe-16/despues/21-admin-equipos-panel.png) |
| 22-admin-planes | [ver](../capturas/fe-16/antes/22-admin-planes.png) | — |
| 22-admin-planes-y-sedes | — | [ver](../capturas/fe-16/despues/22-admin-planes-y-sedes.png) |
| 22-admin-sedes | [ver](../capturas/fe-16/antes/22-admin-sedes.png) | — |
| 23-master-panel | [ver](../capturas/fe-16/antes/23-master-panel.png) | — |
| 23-master-plataforma | — | [ver](../capturas/fe-16/despues/23-master-plataforma.png) |
| admin-membresias | [ver](../capturas/fe-16/antes/admin-membresias.png) | — |
| admin-membresias-y-pagos | — | [ver](../capturas/fe-16/despues/admin-membresias-y-pagos.png) |
| admin-membresias-y-pagos-pagos | — | [ver](../capturas/fe-16/despues/admin-membresias-y-pagos-pagos.png) |
| admin-pagos | [ver](../capturas/fe-16/antes/admin-pagos.png) | — |

**Menús por rol**

| Menú | Antes | Después |
| -- | -- | -- |
| admin | [ver](../capturas/fe-16/antes/menu-admin.png) | [ver](../capturas/fe-16/despues/menu-admin.png) |
| master | [ver](../capturas/fe-16/antes/menu-master.png) | [ver](../capturas/fe-16/despues/menu-master.png) |

## Lighthouse antes y después

Lighthouse **13.6.0**, preset **desktop**, categorías Accesibilidad, Rendimiento y Buenas prácticas, **1 corrida por página y fase** (salvo `/` después, con 2). Chromium 1255 de Playwright. **Los HTML son la evidencia**: no se guardan los JSON (pesan entre 0,4 y 0,6 MB cada uno); los puntajes están en esta tabla. Se verificó que ningún archivo de esta carpeta contiene el nombre de la cookie de sesión ni el del token CSRF.

| Página | Entorno | Fase | Accesibilidad | Rendimiento | Buenas prácticas | Fecha y hora (Bogotá) | Informe |
| -- | -- | -- | -- | -- | -- | -- | -- |
| `/` | Producción (Vercel) | Antes | 93 | 96 | 96 | 28/11 22:16 | [HTML](lighthouse/antes/produccion-home.html) |
| `/` | Producción (Vercel) | Después, corrida 1 | 100 | 78 | 96 | 28/11 22:46 | [HTML](lighthouse/despues/produccion-home-corrida1.html) |
| `/` | Producción (Vercel) | Después, corrida 2 | 100 | 71 | 96 | 28/11 22:52 | [HTML](lighthouse/despues/produccion-home-corrida2.html) |
| `/login` | Producción (Vercel) | Antes | 95 | 100 | 96 | 28/11 22:16 | [HTML](lighthouse/antes/produccion-login.html) |
| `/login` | Producción (Vercel) | Después | 100 | 97 | 96 | 28/11 22:46 | [HTML](lighthouse/despues/produccion-login.html) |
| `/inicio` (Cliente, con sesión) | Local, build de producción de `origin/main` | Antes | 95 | 100 | 100 | 28/11 22:28 | [HTML](lighthouse/antes/local-main-inicio.html) |
| `/inicio` (Cliente, con sesión) | Local, build de producción de `develop` | Después | 96 | 97 | 100 | 28/11 22:50 | [HTML](lighthouse/despues/local-develop-inicio.html) |
| Clases (Cliente, con sesión): `/clases` antes, `/clases-reservas` después | Local, build de producción de `origin/main` | Antes (`/clases`) | 96 | 100 | 100 | 28/11 22:29 | [HTML](lighthouse/antes/local-main-clases.html) |
| Clases (Cliente, con sesión): `/clases` antes, `/clases-reservas` después | Local, build de producción de `develop` | Después (`/clases-reservas`) | 100 | 100 | 100 | 28/11 22:50 | [HTML](lighthouse/despues/local-develop-clases-reservas.html) |

«Clases» se midió en `/clases` en el «antes» y en `/clases-reservas` en el «después» porque son rutas equivalentes: en `main` el Cliente tiene `/clases` y `/reservas` separadas, y el rediseño las unió.

### Métricas de `/` en producción

| Métrica | Antes | Después, corrida 1 | Después, corrida 2 |
| -- | -- | -- | -- |
| LCP | 0,3 s | 0,7 s | 0,5 s |
| TBT | 0 ms | 300 ms | 550 ms |
| CLS | 0,003 | 0,2 | 0,145 |

### Auditorías de accesibilidad que fallaban (con sesión)

| Auditoría | Antes | Después |
| -- | -- | -- |
| `/inicio` · `color-contrast` | 5 elementos (botones y enlace activo, 3,54:1; dos `<small>`, 2,42:1) | **Sigue fallando en 2:** los `<small aria-hidden>` (2,42:1). Ya fallaba antes |
| `/clases` · `color-contrast` | 1 elemento | Corregida en `/clases-reservas` |
| `/clases` · `td-has-header` | 1 elemento | Corregida |
| `label-content-name-mismatch` | No fallaba | **Falla en `/inicio` y `/clases-reservas`:** enlace «Mi perfil» del menú (nuevo con el rediseño) |

### Límites de la medición

- **Local frente a producción:** las filas con sesión se midieron en el portátil (`ng serve --configuration production`, puerto 4300, backend local en Docker, mismo `cliente1` de Vital Studio). El rendimiento local **no** es comparable con Vercel (sin CDN ni compresión del borde); de esas filas solo se interpreta la **Accesibilidad**. La comparación es justa porque cambia solo el código del frontend: mismo backend, misma base, misma cuenta, mismo build de producción y mismo preset.
- **Una corrida por fase:** la variación entre corridas existe (`/` después: 78 y 71 de rendimiento). Las diferencias pequeñas de rendimiento no son concluyentes.
- **Sesión:** Lighthouse se conectó a un Chromium ya autenticado (`--port=9222 --disable-storage-reset`, sin `--extra-headers`); la cookie no entra en la configuración del informe. En producción solo se midieron páginas públicas.
- **Datos locales:** la base local tiene datos de prueba; las páginas con sesión no reflejan el volumen de producción.

## Capturas de producción tras el release

Tomadas con Playwright (Chromium, 1440×900) el 28/11/2026 después de fusionar el #130. El acento es `#c8f03c` (lima) y el logo es el cuadro con la «N».

| Pantalla | Captura |
| -- | -- |
| Inicio público `/` | [01-inicio-publico-produccion.png](produccion/01-inicio-publico-produccion.png) |
| Login `/login` | [03-login-produccion.png](produccion/03-login-produccion.png) |

## Hallazgos y pendientes

Son solo sugerencias: no se crearon issues en Linear ni se tocó el código de la aplicación.

1. **CLS de 0,2 en `/`.** `section#funciones` se desplaza cuando la lista de gimnasios reemplaza al marcador de «cargando» (`min-height: 280px`). Antes el CLS era de 0,003 (0,145 en la segunda corrida). Issue sugerido: «Reservar el alto de la lista de gimnasios en `/` para eliminar el CLS». Criterio: CLS ≤ 0,1 en Lighthouse desktop sobre `/`.
2. **`color-contrast` en `/inicio`.** Los `<small aria-hidden="true">` tienen un contraste de 2,42:1 (`#51585f` sobre `#151a1f`). Ya fallaba antes del rediseño.
3. **`label-content-name-mismatch` en el enlace «Mi perfil» del menú.** El `aria-label="Mi perfil"` no incluye el texto visible. Es nuevo con el rediseño y aparece en `/inicio` y `/clases-reservas`.
4. **El #129 entró al release sin estar en la lista original.** `develop` lo recibió después de abrir el plan; el cuerpo del #130 se editó para incluirlo (NEX-136, workflow `pr-issue.yml`).
5. **TBT de 300 y 550 ms en `/` (antes 0 ms).** Se repitió en las dos corridas, así que no parece variación. La única oportunidad de Lighthouse es `unused-javascript` (49 KB, 40 ms), insuficiente para explicarlo; falta investigar.
6. **Backend sin redesplegar.** El 404 estándar del detalle público (NEX-119) queda en el código, pero Azure sigue con la imagen anterior hasta un próximo despliegue.
7. **Pendiente de personas:** la prueba de E7 y la tarea opcional de E3 (ver [prueba-con-personas.md](prueba-con-personas.md)).
