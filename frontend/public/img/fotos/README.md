# Fotos reales de ejercicios y equipos (NEX-162)

**Fuente:** [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (carpeta `exercises/`).
**Licencia:** dominio público ([Unlicense](https://github.com/yuhonas/free-exercise-db/blob/main/LICENSE)): se pueden
usar, modificar y publicar sin pedir permiso ni citar. Son personas reales en un gimnasio real.

- `ejercicios/<nombre>-0.jpg` y `-1.jpg`: posición inicial y final de cada uno de los 39 ejercicios globales
  (`backend/src/main/resources/bootstrap/exercises.txt`). En «Entrenando» se alternan para mostrar el movimiento.
- `equipos/<nombre>.jpg`: una foto por tipo de máquina o equipo (caminadora, prensa, poleas, mancuernas…).
- Todas son JPG de 850×567 y pesan menos de 100 KB.

Qué foto se muestra lo decide `frontend/src/app/core/imagenes.ts`: primero la imagen propia del registro
(`image_url`), luego la foto por nombre exacto o por palabra clave, luego por categoría o grupo muscular y, si la foto no
carga, la ilustración SVG. Para agregar una foto: copia el JPG aquí y añade su nombre en el mapa correspondiente.

| Foto en el repo | Carpeta de origen en free-exercise-db |
|---|---|
| `ejercicios/press-banca-plano` | `Barbell_Bench_Press_-_Medium_Grip` |
| `ejercicios/press-inclinado-mancuernas` | `Incline_Dumbbell_Press` |
| `ejercicios/aperturas-mancuernas` | `Dumbbell_Flyes` |
| `ejercicios/flexiones-pecho` | `Pushups` |
| `ejercicios/fondos-paralelas` | `Dips_-_Chest_Version` |
| `ejercicios/dominadas` | `Pullups` |
| `ejercicios/jalon-pecho` | `Wide-Grip_Lat_Pulldown` |
| `ejercicios/remo-barra` | `Bent_Over_Barbell_Row` |
| `ejercicios/remo-mancuerna` | `One-Arm_Dumbbell_Row` |
| `ejercicios/peso-muerto` | `Barbell_Deadlift` |
| `ejercicios/sentadilla-barra` | `Barbell_Squat` |
| `ejercicios/prensa-piernas` | `Leg_Press` |
| `ejercicios/zancadas` | `Dumbbell_Lunges` |
| `ejercicios/peso-muerto-rumano` | `Romanian_Deadlift` |
| `ejercicios/extension-cuadriceps` | `Leg_Extensions` |
| `ejercicios/curl-femoral` | `Lying_Leg_Curls` |
| `ejercicios/elevacion-talones` | `Standing_Calf_Raises` |
| `ejercicios/puente-gluteos` | `Butt_Lift_Bridge` |
| `ejercicios/hip-thrust` | `Barbell_Hip_Thrust` |
| `ejercicios/press-militar` | `Standing_Military_Press` |
| `ejercicios/elevaciones-laterales` | `Side_Lateral_Raise` |
| `ejercicios/vuelos-posteriores` | `Bent_Over_Dumbbell_Rear_Delt_Raise_With_Head_On_Bench` |
| `ejercicios/curl-biceps-barra` | `Barbell_Curl` |
| `ejercicios/curl-martillo` | `Hammer_Curls` |
| `ejercicios/extension-triceps-polea` | `Triceps_Pushdown` |
| `ejercicios/press-frances` | `EZ-Bar_Skullcrusher` |
| `ejercicios/plancha` | `Plank` |
| `ejercicios/crunch` | `Crunches` |
| `ejercicios/elevacion-piernas-colgado` | `Hanging_Leg_Raise` |
| `ejercicios/giro-ruso` | `Russian_Twist` |
| `ejercicios/caminata-cinta` | `Walking_Treadmill` |
| `ejercicios/trote-cinta` | `Jogging_Treadmill` |
| `ejercicios/bicicleta-estatica` | `Bicycling_Stationary` |
| `ejercicios/eliptica` | `Elliptical_Trainer` |
| `ejercicios/saltar-cuerda` | `Rope_Jumping` |
| `ejercicios/burpees` | `Mountain_Climbers` (no hay burpees; es el más parecido) |
| `ejercicios/estiramiento-isquiotibiales` | `Seated_Hamstring` |
| `ejercicios/rotacion-toracica` | `Cat_Stretch` (no hay rotación torácica; es el más parecido) |
| `ejercicios/movilidad-cadera` | `90_90_Hamstring` |
| `equipos/bicicleta` | `Bicycling_Stationary` |
| `equipos/caminadora` | `Running_Treadmill` |
| `equipos/eliptica` | `Elliptical_Trainer` |
| `equipos/escaladora` | `Stairmaster` |
| `equipos/remo` | `Rowing_Stationary` |
| `equipos/banco-inclinado` | `Barbell_Incline_Bench_Press_-_Medium_Grip` |
| `equipos/banco-plano` | `Barbell_Bench_Press_-_Medium_Grip` |
| `equipos/banco-ajustable` | `Incline_Dumbbell_Press` |
| `equipos/jaula-sentadillas` | `Barbell_Squat` |
| `equipos/abductores` | `Thigh_Abductor` |
| `equipos/maquina-pecho` | `Leverage_Chest_Press` |
| `equipos/polea-alta` | `Wide-Grip_Lat_Pulldown` |
| `equipos/polea-alta-baja` | `Cable_Crossover` |
| `equipos/prensa-piernas` | `Leg_Press` |
| `equipos/colchonetas` | `Childs_Pose` |
| `equipos/kettlebells` | `One-Arm_Kettlebell_Swings` |
| `equipos/trx` | `Suspended_Row` |
| `equipos/barra-olimpica` | `Barbell_Deadlift` |
| `equipos/mancuernas` | `Hammer_Curls` |
