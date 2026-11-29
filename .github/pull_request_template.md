## Issue

Closes NEX-

<!-- Usa `Refs NEX-xx` si el PR no cierra la issue. Todo PR lleva una issue; si no existe, créala antes. -->

- [ ] La base del PR es `develop` (solo el integrador abre PR hacia `main`)

## Qué cambia

-

## Cómo se probó

- [ ] `mvn verify` pasa (backend)
- [ ] `npm run build` pasa (frontend)
- [ ] Probé a mano los criterios de aceptación de la issue
- [ ] El CI está en verde (`backend` y `frontend`)

Evidencia (comando y resultado, o captura):

-

## Impacto

- [ ] ¿Toca migraciones Flyway? Si sí, es una `V#__` nueva (no edité ninguna existente)
- [ ] ¿Cambia la API (rutas, entradas o salidas)? Si sí, actualicé `docs/api`

## Revisión

- [ ] Entiendo todo el código de este PR (aunque lo haya generado la IA)
- [ ] Toda consulta filtra por establecimiento (aislamiento, RNF-01)
- [ ] No hay contraseñas, claves ni cadenas de conexión en el código
- [ ] No hay archivos generados (`frontend/coverage/`, `target/`) en Files changed
