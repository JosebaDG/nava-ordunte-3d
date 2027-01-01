# Datos: caminos del agua

`agua.geojson` contiene los canales, túneles, tuberías, azudes y centrales que muestra el botón **Agua**.

- **Fuente:** © colaboradores de OpenStreetMap, https://www.openstreetmap.org/copyright
- **Licencia:** [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). La licencia MIT del repositorio no se aplica a este archivo.
- **Estado de los datos:** 2027-01-01T00:57:49Z, a través de Overpass API.
- **Verificación:** trazados sin comprobar sobre el terreno.

## Campos

| Campo | Contenido |
|---|---|
| `canal` | Canal al que pertenece; coincide con las fichas de `water.js` |
| `tipo` | `abierto`, `cubierto` (túnel o tubería), `central`, `azud` o `captacion` |
| `osm`, `version` | Elemento de OpenStreetMap y versión usada |
| `aproximado` | Posición aproximada: túnel del trasvase, dibujado en línea recta, y punto de captación, situado al inicio del canal |

## Cambios respecto al original

Los tramos se han agrupado por canal y ordenado en el sentido del agua, lo que invierte `way/480529931`. Las centrales se reducen al centro de su edificio. El canal de Villasuso está interrumpido en OpenStreetMap antes de su último tramo y se muestra igual. La conducción de abastecimiento entre Ordunte y Bilbao no se incluye.

## Consulta

```
[out:json];
way(id:219844363,256387175,256387174,158717360,256387177,256387176,899359711,899359710,899359709,219790801,1475437372,480529931,1475437040,1475437039,158624476,1232060616,1469198607,1475663587,1469198606,158054579,158054574,256387164,256387165,480529930,158056159,1328547595);
out meta geom;
```
