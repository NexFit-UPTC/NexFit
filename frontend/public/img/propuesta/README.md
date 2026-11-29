# Fotos de la propuesta de rediseño

Fotos reales de gimnasio de la propuesta «NexFit · Auditoría y propuesta de
rediseño» (NEX-162, piloto 3). Van en esta carpeta porque el build solo sirve
`public/` (ver `angular.json`); la ruta pública de cada archivo es
`/img/propuesta/<nombre>.jpg`.

## Correspondencia (archivo original del ZIP → nombre en el repo → qué muestra → uso)

| Archivo original (hash) | Nombre en el repo | Tamaño (bytes) | Qué muestra | Uso |
|---|---|---|---|---|
| `0988732e7243388c87078c099ba713a6.jpg` | `jaula-potencia.jpg` | 225240 | Jaula de potencia con barra, banca y discos | Equipos de fuerza; respaldo genérico de ejercicios sin grupo |
| `1ec0788106e96ecd056d771ffbe52d3e.jpg` | `peso-muerto-barra.jpg` | 106238 | Hombre haciendo peso muerto con barra, fondo oscuro | Ejercicios de espalda |
| `878a85b1e337ae5d9fb5747ee87191f6.jpg` | `agarre-barra.jpg` | 392058 | Piernas y manos agarrando una barra con discos en piso de caucho | Foto principal del Inicio; ejercicios de piernas; respaldo genérico de equipos |
| `8f668f58e6e4e1f820fb6d27d3a5a3a3.jpg` | `press-hombros-barra.jpg` | 254303 | Mujer de espaldas haciendo press de hombros con barra en el rack | Ejercicios de hombros |
| `dafff93bc4d207d157f8946aa711934a.jpg` | `rack-mancuernas.jpg` | 258808 | Rack de mancuernas en un gimnasio claro, mujer entrenando al fondo | Equipos de pesas libres |
| `ffdcb9815d3c3634d001df87023d9d7b.jpg` | `manos-mancuernas.jpg` | 160993 | Manos tomando mancuernas del rack | Ejercicios de brazos |

## Procedencia y licencia

Las 6 fotos se subieron a la herramienta de diseño y llegaron en el ZIP del
proyecto (`NexFit___Auditor_a_y_propuesta_de_redise_o-project.zip`, carpeta
`assets/`). No se conoce su licencia: solo valen para el proyecto y la demo.
Para un uso público habría que verificar la licencia de cada una.

## Archivos del ZIP que NO se copian (capturas de la propia propuesta)

El ZIP trae 13 JPG; los 7 restantes no son fotos sino capturas de las
pantallas de la propuesta (auditoría y comparación) y no sirven como imágenes
de la app:

| Archivo original | Qué muestra |
|---|---|
| `3eda30f2b9515933ce60af561bd20d64.jpg` | Captura móvil del Inicio del cliente |
| `4b41e376f038984358c4758261eaa076.jpg` | Captura del Panel del gimnasio |
| `65ad6f42e939520baea1ae9980a410a0.jpg` | Captura de Entrenando |
| `acf35b0afc6ddc5e9970d3e6ba2f788f.jpg` | Captura del Inicio del cliente |
| `b4e142e858b42e5654cb044e303e36d9.jpg` | Captura del catálogo de ejercicios |
| `be938274262537ed854d81ce5e78faa0.jpg` | Captura del Login |
| `dc4bd20d7717adbb0e2f63be3777cdd1.jpg` | Captura de Equipos |

## Cómo poner las fotos en su lugar (lo hace Jeferson en su PC)

El conector de GitHub no sube binarios, así que esta rama trae el código y
esta nota, pero NO los 6 JPG. Antes de verificar la rama en local, copia cada
foto desde la carpeta donde descomprimiste el ZIP:

```powershell
$origen = "<carpeta donde descomprimiste el ZIP>\assets"
$destino = "<ruta del repo>\frontend\public\img\propuesta"
New-Item -ItemType Directory -Force -Path $destino | Out-Null
Copy-Item "$origen\0988732e7243388c87078c099ba713a6.jpg" "$destino\jaula-potencia.jpg"
Copy-Item "$origen\1ec0788106e96ecd056d771ffbe52d3e.jpg" "$destino\peso-muerto-barra.jpg"
Copy-Item "$origen\878a85b1e337ae5d9fb5747ee87191f6.jpg" "$destino\agarre-barra.jpg"
Copy-Item "$origen\8f668f58e6e4e1f820fb6d27d3a5a3a3.jpg" "$destino\press-hombros-barra.jpg"
Copy-Item "$origen\dafff93bc4d207d157f8946aa711934a.jpg" "$destino\rack-mancuernas.jpg"
Copy-Item "$origen\ffdcb9815d3c3634d001df87023d9d7b.jpg" "$destino\manos-mancuernas.jpg"
Get-ChildItem $destino
```

Deben quedar 6 archivos. Sin ellos, las pantallas muestran la ilustración de
respaldo (o, en Inicio, ninguna foto): las pruebas automatizadas no necesitan
los binarios porque solo comprueban las rutas que devuelve el ayudante.
