# Datos

## Caminos del agua

`agua.geojson` contiene los canales, túneles, tuberías, azudes y centrales que muestra el botón **Agua**.

- **Fuente:** © colaboradores de OpenStreetMap, https://www.openstreetmap.org/copyright
- **Licencia:** [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). La licencia MIT del repositorio no se aplica a este archivo.
- **Estado de los datos:** 2027-01-01T00:57:49Z, a través de Overpass API.
- **Verificación:** trazados sin comprobar sobre el terreno.

### Campos

| Campo | Contenido |
|---|---|
| `canal` | Canal al que pertenece; coincide con las fichas de `water.js` |
| `tipo` | `abierto`, `cubierto` (túnel o tubería), `central`, `azud` o `captacion` |
| `osm`, `version` | Elemento de OpenStreetMap y versión usada |
| `aproximado` | Posición aproximada: túnel del trasvase, dibujado en línea recta, y punto de captación, situado al inicio del canal |

### Cambios respecto al original

Los tramos se han agrupado por canal y ordenado en el sentido del agua, lo que invierte `way/480529931`. Las centrales se reducen al centro de su edificio. El canal de Villasuso está interrumpido en OpenStreetMap antes de su último tramo y se muestra igual. La conducción de abastecimiento entre Ordunte y Bilbao no se incluye.

### Consulta

```
[out:json];
way(id:219844363,256387175,256387174,158717360,256387177,256387176,899359711,899359710,899359709,219790801,1475437372,480529931,1475437040,1475437039,158624476,1232060616,1469198607,1475663587,1469198606,158054579,158054574,256387164,256387165,480529930,158056159,1328547595);
out meta geom;
```

## El valle en escena

`tools/hitos.py` genera los dos archivos desde sus fuentes:

```bash
pip install numpy pillow contourpy
python3 tools/hitos.py
```

### `hitos-relieve.json`

- **Fuente:** obra derivada de MDT y núcleos de población CC-BY 4.0 [scne.es](https://www.scne.es/). Relieve de `xyz-mdt.idee.es`, nivel 14; núcleos de `api-features.ign.es`.
- **Licencia:** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

| Hito | Contenido |
|---|---|
| `zalama`, `baljerri`, `kolitza` | Curva de nivel cerrada que rodea la cima, a 1.200, 940 y 800 m (`cota`), sobre el relieve suavizado |
| `pena` | Línea de mayor altitud entre Peña Mayor y Castro Grande, 12,3 km |
| `nava` | Núcleo principal de Nava de Ordunte, código 09410003303; el IGN lo llama «Nava» |
| `siluetas` | 56 altitudes por hito a lo largo de la línea que indica su ficha. Las tres `agua-*` siguen los canales de `agua.geojson` |

Las curvas se eligieron para que se reconozca la forma del monte. No son límites administrativos ni de protección.

### `hitos-osm.json`

- **Fuente:** © colaboradores de OpenStreetMap, https://www.openstreetmap.org/copyright
- **Licencia:** [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). La licencia MIT del repositorio no se aplica a este archivo.
- **Estado de los datos:** 2027-01-01T01:47:58Z, a través de Overpass API.

| Hito | Elementos y versión |
|---|---|
| `embalse` | way/49166201 v11 |
| `ordunte` | way/171844429 v5, way/171844428 v5 |
| `cadagua` | way/158054542 v7, way/902182522 v4 |

Del Cadagua solo se incluye el primer kilómetro y medio. Los trazados se han simplificado a la resolución del relieve y no se han comprobado sobre el terreno.
