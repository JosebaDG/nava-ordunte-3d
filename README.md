# Nava de Ordunte 3D

Laboratorio **abierto, comunitario y no comercial** para narrar Nava de Ordunte y el Valle de Mena mediante relieve 3D, ortofotografía pública, rutas GPX, fotografía, vídeo y futuros enclaves reconstruidos en 3D.

> Estado: **MVP v0.7.0 — terreno 3D con reserva oficial, atmósfera, recorrido por los hitos del valle, caminos del agua, GPX local con perfil de elevación y diagnóstico**. No es todavía la maqueta artística final. La matriz de navegadores y los tiempos del hito M0.3 siguen pendientes.

## Ver el prototipo

**Web:** https://josebadg.github.io/nava-ordunte-3d/

La aplicación carga un terreno interactivo alrededor de la plaza de Nava de Ordunte, permite revelar el valle con una cámara inclinada, alternar ortofoto/relieve, recorrer ocho hitos del valle, encender los canales del valle y abrir un GPX sin subirlo a ningún servidor, con su distancia, su desnivel y su perfil de elevación.

## La ambición

El objetivo no es dibujar una línea sobre un mapa genérico. Queremos construir una experiencia geográfica y narrativa que:

- revele el efecto de anfiteatro entre los Montes de Ordunte y la Peña de Mena;
- preserve y comparta rutas caminadas por la comunidad;
- conecte paisaje, calzadas históricas, Camino de Santiago, canales hidroeléctricos y memoria local;
- combine vuelos de cámara, fotografías, vídeo y, cuando aporte valor, Gaussian splats de enclaves concretos;
- documente cada decisión para que otras comunidades rurales puedan reproducir el método.

## Arquitectura actual

| Capa | Tecnología | Motivo |
|---|---|---|
| Render cartográfico | MapLibre GL JS 5.24 | WebGL, terreno, cámara y capas abiertas |
| Imagen | WMTS PNOA máxima actualidad (IGN/CNIG) | Pública y oficial: foto aérea de cerca y satélite Sentinel-2 de lejos, con el color del satélite ajustado para unirlos |
| Elevación del MVP | Mapterhorn, teselas Terrarium | Arranque rápido sin alojar aún un MDT propio |
| Elevación de reserva | Servicio XYZ MDT05 del IGN/CNIG, Terrain-RGB | Mantiene el relieve si Mapterhorn no responde; menos detalle |
| Rutas | GPX leído en el navegador | Privacidad y prototipado sin backend |
| Canales | `data/agua.geojson`, extraído de OpenStreetMap | Red hidráulica del valle sin servicios nuevos en tiempo de ejecución |
| Hitos | `data/hitos-relieve.json` (IGN) y `data/hitos-osm.json` (OpenStreetMap) | Contornos y siluetas generados con un script reproducible |
| Hosting | GitHub Pages | Código y proceso públicos |

MapLibre se carga con **dos CDN alternativos**. Si ambos fallan, WebGL no está disponible o no responde ninguna capa, la página muestra una ortofoto oficial de respaldo y un diagnóstico copiable, en lugar de quedarse vacía.

El relieve se muestra con una **exageración vertical de ×1,22**, indicada también en el propio mapa. La luz del sombreado queda fija al terreno (desde el suroeste), así que las sombras no giran con la cámara. El cielo y la bruma son decorativos: no representan una hora ni una meteorología reales.

Si Mapterhorn falla o no entrega teselas en 10 segundos, el mapa comprueba la reserva del IGN y, si responde, cambia a ella y lo avisa. La reserva cubre el valle y su entorno (de 5,4° O a 2° O y de 41,7° N a 43,6° N); fuera de esa zona el terreno se ve plano. **Reintentar 3D** vuelve a probar Mapterhorn.

### Perfil de elevación

Al abrir un GPX, la página calcula en el propio navegador la distancia, la subida, la bajada y las altitudes mínima y máxima, y dibuja el perfil. Al recorrer la gráfica con el ratón, el dedo o las flechas del teclado, un punto marca el lugar en el mapa.

- **Origen de la altitud.** Se usa la del propio GPX si la incluye al menos el 90 % de sus puntos. Si no, se estima con las teselas de Mapterhorn o, si fallan, con las del IGN. El panel indica siempre cuál se ha usado. Si ninguna responde, solo se muestra la distancia.
- **Método.** Cada altitud se promedia con las de los puntos a menos de 30 m y solo cuentan los desniveles de 5 m o más, para no sumar el ruido del GPS. Los saltos entre tramos separados no suman distancia ni desnivel. La exageración ×1,22 del mapa no afecta a las cifras.
- **Límites.** Otras aplicaciones usan otros filtros y darán desniveles distintos. La altitud estimada es la del terreno, así que se equivoca en puentes y túneles, y donde el trazado se aparta del camino real. La distancia es horizontal.
- **Privacidad.** El archivo no se envía. Al mostrar la ruta, los servidores de mapas reciben la dirección IP y las teselas de la zona; si falta la altitud, también se piden las teselas de elevación por las que pasa.

El cálculo está en `profile.js`.

### El valle en escena

**Recorrer el valle**, en la portada, y **Hitos**, en la barra, abren un recorrido por Nava, el pantano de Ordunte, Kolitza, Baljerri, Zalama, el nacimiento del Ordunte, la Peña de Mena y el nacimiento del Cadagua. En cada parada la cámara vuela hasta el lugar, el resto del mapa se oscurece, el perímetro se dibuja solo y aparecen la ficha, el perfil y el texto.

- **Mandos.** Anterior, pausa y siguiente, o las flechas del teclado; **Esc** cierra. Al mover el mapa, el recorrido se pausa y la cámara queda libre.
- **Perímetros.** El de cada cima es una curva de nivel elegida para que se reconozca su forma: 1.200 m en Zalama, 940 m en Baljerri y 800 m en Kolitza. No son límites oficiales. En la Peña se dibuja la cresta entre Peña Mayor y Castro Grande.
- **Cifras.** Cada dato de la ficha enlaza a su fuente. Las publicaciones no coinciden en la altitud de Peña Mayor; se muestra la del relieve del IGN, «unos 1.255 m». La distancia desde Nava es en línea recta.
- **Movimiento reducido.** Si el sistema lo pide, no hay vuelos ni giros y el recorrido empieza en pausa.
- **Pendiente.** El Mirador de Ordunte no está incluido: falta una posición verificable.

Las fichas están en `hitos.js`, el controlador en `escena.js` y el aspecto en `escena.css`. Los datos se generan con `tools/hitos.py`; fuentes y método en [`data/README.md`](data/README.md).

### Caminos del agua

El botón **Agua** muestra los canales de las centrales de Maltrana, Nava, Ahedillo y Villasuso y el trasvase Cerneja-Ordunte. El trazo continuo es canal a cielo abierto; el discontinuo, túnel o tubería. El archivo de trazados se pide al propio sitio la primera vez que se pulsa.

- **Trazados.** Proceden de OpenStreetMap; detalle y consulta en [`data/README.md`](data/README.md). Contrastados con el relieve de Mapterhorn, los tramos abiertos se mantienen casi en llano, como corresponde a un canal.
- **Cifras.** Cada ficha enlaza a su fuente. La Confederación Hidrográfica del Cantábrico (CHC) publica dos saltos distintos para la central de Nava, [52 m](https://www.chcantabrico.es/documents/d/guest/centrales-hidroelectricas-en-explotacion) y [26 m](https://www.chcantabrico.es/documents/20143/69538/apendice0601.pdf/699f63a6-dcb8-51c5-df13-2996386e7d9c), así que la ficha no lo indica.
- **Límites.** El túnel del trasvase es una línea recta de unos 2 km, mientras que el [CEDEX](https://www.miteco.gob.es/content/dam/miteco/es/agua/temas/planificacion-hidrologica/CEH-CEDEX_Trasvases_en_Espa%C3%B1a.pdf) da 1.030 m de túnel: su posición es aproximada.
- **Paso.** OpenStreetMap recoge sendas o pistas junto a los canales, pero eso no acredita que el paso esté permitido. Hay que respetar señales y cortes.

El código está en `water.js`.

## Fuentes y atribución

- Canales, azudes y centrales: © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright), licencia **ODbL 1.0**. `data/agua.geojson` se distribuye con esa licencia, no con la MIT del código.
- Contornos de las cimas, cresta de la Peña, núcleo de Nava y siluetas: obra derivada de MDT y núcleos de población CC-BY 4.0 scne.es, en `data/hitos-relieve.json`.
- Embalse de Ordunte y ríos Ordunte y Cadagua: © colaboradores de OpenStreetMap, **ODbL 1.0**, en `data/hitos-osm.json`.
- Tipografía Barlow Condensed: © The Barlow Project Authors, licencia [SIL OFL 1.1](fonts/OFL.txt), alojada en este repositorio.
- Ortofotos PNOA máxima actualidad e imágenes Sentinel-2: © IGN/CNIG, servicio WMTS, licencia indicada por el servicio **CC BY 4.0 scne.es**.
- Elevación provisional: © Mapterhorn y las fuentes detalladas en https://mapterhorn.com/attribution/.
- Elevación de reserva: MDT05-cob1 2008-2015 CC-BY 4.0 scne.es, servicio `xyz-mdt.idee.es`.
- Motor: MapLibre GL JS, licencia BSD-3-Clause.

No se utilizan teselas de Google. Antes de incorporar una fuente nueva se documentarán licencia, atribución, límites de caché y compatibilidad con distribución pública.

## Hoja de ruta

### Fase 0 — Base reproducible

- [x] Repositorio y GitHub Pages públicos.
- [x] Punto de partida en la plaza.
- [x] Ortofoto PNOA y terreno 3D provisional.
- [x] Importación local de GPX.
- [x] Diagnóstico visible y respaldo 2D.
- [ ] Pruebas automatizadas en Safari/iOS, Chromium y Firefox.
- [ ] Auditoría de accesibilidad y rendimiento.

### Fase 1 — Terreno soberano

- [ ] Delimitar el recorte narrativo del valle.
- [ ] Identificar y descargar MDT del CNIG para el área.
- [ ] Reproyectar, unir, recortar y validar el modelo con GDAL/QGIS.
- [ ] Crear pirámide de detalle y teselas propias.
- [ ] Comparar alturas con hitos conocidos y documentar incertidumbre.

### Fase 2 — Maqueta

- [ ] Terreno con borde visible y materiales propios.
- [ ] Agua separada del MDT para el embalse.
- [ ] Iluminación, sombras, atmósfera y dirección artística.
- [ ] Vista inicial que explique el “efecto cráter”.
- [ ] Rendimiento adaptativo para móvil y escritorio.

### Fase 3 — Rutas narrativas

- [ ] Catálogo versionado de rutas y metadatos.
- [x] Perfil de elevación, distancia y desnivel.
- [x] Caminos del agua: canales, túneles y centrales.
- [ ] Vuelo de cámara «Seguir el agua».
- [x] Hitos del valle con recorrido guiado.
- [ ] Mirador de Ordunte y otros puntos de interés.
- [ ] Editor de hitos, fotografías y fragmentos de vídeo.
- [ ] Travelings diseñados, no simples seguimientos automáticos del GPX.
- [ ] Modo accesible sin animación y ficha descargable de cada ruta.

### Fase 4 — Patrimonio inmersivo

- [ ] Piloto fotogramétrico/Gaussian splat de un enclave pequeño.
- [ ] Flujo de captura móvil, limpieza, compresión y georreferenciación.
- [ ] Integración progresiva con límites de peso y dispositivos compatibles.
- [ ] Fichas de procedencia, permisos y conservación digital.

## Método académico

Cada fase producirá cuatro evidencias públicas:

1. **Pregunta:** qué intentamos resolver.
2. **Datos:** origen, licencia, resolución y límites.
3. **Experimento:** código y parámetros reproducibles.
4. **Evaluación:** capturas, métricas, errores y decisión final.

Las decisiones importantes se registrarán como ADR en `docs/decisions/`. Los fallos no se ocultarán: formarán parte del aprendizaje y del manual replicable.

## Ejecutar localmente

```bash
git clone https://github.com/JosebaDG/nava-ordunte-3d.git
cd nava-ordunte-3d
python3 -m http.server 8080
```

Abre `http://localhost:8080`. La aplicación necesita Internet mientras use los servicios remotos de imagen y elevación.

Para comprobar el cálculo del perfil y los datos de los canales y los hitos, con Node.js (probado con la versión 26) y sin instalar nada más:

```bash
node --test tests/*.test.js
```

## Cómo colaborar

- Abre un issue para errores, propuestas de rutas, patrimonio o documentación.
- No publiques coordenadas de elementos sensibles, propiedades privadas o patrimonio vulnerable.
- Para contribuir código, crea una rama y un pull request pequeño y explicable.
- Un GPX abierto desde la interfaz permanece en el dispositivo; solo entrará al repositorio mediante una contribución explícita y revisada.

Consulta `CONTRIBUTING.md` y `docs/ROADMAP.md` para el flujo completo.

## Ética

Este proyecto pretende ampliar el conocimiento del territorio, no convertirlo en un parque temático digital. Priorizaremos consentimiento, contexto histórico, seguridad de senderistas, protección ambiental, accesibilidad y atribución correcta.
