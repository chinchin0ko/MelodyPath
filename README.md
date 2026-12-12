# MelodyPath — v0.3.0

Estudio musical local para configurar, generar, visualizar, analizar, editar y escuchar melodías mediante A* y búsqueda de costo uniforme. Incluye el motor de búsqueda (E1), la aplicación en React, Vite y Web Audio (E2), el análisis didáctico, la edición manual y los proyectos JSON (E3), las propuestas alternativas (RF-18), la exportación MIDI (RF-20) y el benchmark reproducible (E4, con la evaluación auditiva aún pendiente: ver `docs/evaluacion-auditiva.md`).

**Especificación vigente:** `MelodyPath_Especificacion_Tecnica_v1.1.md` (v1.1). El archivo `MelodyPath_Especificacion_Tecnica.md` (v1.0) es el diseño histórico y no debe usarse como referencia vigente (H-15).

## Abrir la aplicación

Entorno utilizado: Node.js 26.13.1 y npm 12.2.3. Las versiones exactas están en `package-lock.json`.

```sh
npm ci
npm run dev
```

Abre la dirección que imprime Vite, normalmente **http://127.0.0.1:5173**.

1. Elige tonalidad, escala, registro, notas inicial y objetivo, compases y figuras.
2. Ajusta un acorde por compás. Las opciones avanzadas incluyen variedad, repeticiones, pesos y presupuestos.
3. Pulsa **Generar melodía**. El motor trabaja en un Web Worker; puedes cancelar la ejecución.
4. Pulsa **Reproducir** para activar el audio y cargar las muestras locales. Usa pausa, detener, bucle y tempo entre 40 y 240 BPM.
5. Selecciona una nota para consultar su análisis y el desglose de costo. Ajusta volumen general, volumen por pista y los botones M para silenciar.
6. En el inspector pegado al piano roll, las pestañas **Análisis**, **Métricas**, **Proyecto**, **Alternativas** y **Exportar** reúnen la explicación didáctica de cada nota, las métricas de la melodía, la edición manual y el guardado/carga de proyectos JSON, hasta 3 propuestas alternativas y la exportación MIDI. También puedes abrir un proyecto guardado desde la cabecera, sin generar una melodía antes.

La configuración inicial reproduce la referencia de costo 10. Cambiar reglas musicales, algoritmo o presupuestos elimina el resultado anterior para evitar atribuirlo a otra configuración. El tempo es único para la configuración, el audio, el proyecto guardado y la exportación MIDI. El piano roll visualiza y selecciona las notas (su rango se amplía si una nota editada queda fuera del registro configurado); la edición manual se hace en la pestaña Proyecto, con el costo actual recalculado y separado del costo original de la melodía generada.

## Comprobar y compilar

```sh
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run benchmark
```

Las pruebas de navegador utilizan Chromium de Playwright. Si no está instalado, ejecuta `npx playwright install chromium`. `test:e2e` inicia y detiene una vista previa de `dist` en el puerto 4173: ejecuta `build` antes de probar cambios. Para revisar manualmente la compilación usa `npm run preview`.

La integración continua (`.github/workflows/ci.yml`) ejecuta `typecheck`, las pruebas de Vitest, `build` y las pruebas E2E de Playwright (Chromium) en cada push y pull request, con shell bash explícito (`pipefail`: un fallo real bloquea el CI aunque el registro se escriba bien), `npm audit` informativo (no bloqueante) y los registros conservados como artefactos.

## Conservar el flujo JSON de E1

```sh
npm run --silent search -- fixtures/core-reference.json
```

El comando produce `SearchResult` en JSON. `--silent` evita el encabezado de npm. Los errores de lectura se escriben en stderr. Código de salida: 0 para `SOLVED`, 1 para los demás resultados o errores de entrada/salida. Para comparar algoritmos, cambia `algorithm` a `uniform_cost` en una copia de la solicitud.

## Alcance

- De uno a cuatro compases de 4/4, hasta ocho alturas de escala y blancas, negras, corcheas, semicorcheas y fusas.
- Escalas mayor y menor natural; tríadas mayores, menores y disminuidas.
- Restricciones R-01 a R-13, silencios opcionales y desglose de costos.
- Motor compartido con min-heap, mejor costo por estado y desempate determinista.
- Límites de tiempo, expansiones, generaciones, estados registrados y frontera.
- Progreso, cancelación mediante terminación del Worker e identificación de solicitudes para ignorar respuestas obsoletas.
- Piano roll con selección, zoom y posición sincronizada con el reloj de audio.
- Piano acústico local, acompañamiento, pausa/reanudación, tempo, bucle y mezcla.
- Propuestas alternativas (RF-18): hasta 3 melodías válidas por configuración, ordenadas por costo no decreciente; solo la primera es la óptima global y cada siguiente es la óptima excluyendo exactamente las anteriores.
- Exportación MIDI (RF-20): la melodía actual con su acompañamiento como archivo `.mid` estándar (formato 1, 480 ticks por negra, tempo de la configuración).
- Análisis didáctico (E3): intervalos, grados y función armónica de cada nota en la tonalidad vigente, con explicación al pasar el cursor o enfocar la nota y detalle completo en el inspector.
- Métricas (E3): densidad, variedad, compatibilidad armónica y desglose de costos de la melodía actual.
- Edición y proyectos (E3): edición manual de la melodía con validación y costo recalculado; guardar y abrir proyectos JSON versionados (también desde la cabecera, sin generar antes). La optimalidad de un proyecto importado o editado solo se certifica tras reverificarla con una búsqueda real; restaurar el original no la certifica por sí solo.

Las pruebas cubren el ejemplo de costo 10, la heurística frente a costos exactos en escenarios pequeños, validación, límites, reconstrucción, comparación de ambos algoritmos en dos y cuatro compases, análisis y métricas, edición y persistencia de proyectos, alternativas contrastadas con enumeración exhaustiva en una instancia pequeña, y exportación MIDI. Las pruebas de navegador miden una señal de audio no nula, verifican transporte y errores de muestras, el inspector con pestañas, la apertura de proyectos y la vista móvil. Estas comprobaciones no sustituyen una evaluación auditiva de calidad musical.

## Resolución rítmica

La resolución se parametriza con **Q = `ticksPerQuarter`** (ticks por negra). Hay dos resoluciones en uso:

| Resolución | Q | Ticks por compás | Unidad mínima |
| --- | ---: | ---: | --- |
| Corchea por tick (antigua, formato JSON anterior) | 2 | 8 | Corchea |
| Fusa por tick (vigente en la interfaz) | 8 | 32 | Fusa |

Fórmulas generalizadas, con Q ticks por negra y N compases (H-09):

- Tiempo total: **T = 4·Q·N** ticks.
- Segundos por tick: **Δt = 60 / (BPM · Q)**.
- Costo de silencio de duración d ticks: **c = 1 + δ·d·(2/Q)**, donde δ es el peso de silencio. La duración se normaliza a corcheas para conservar el costo musical al cambiar de resolución: con Q=2 es 1 + δ·d y con Q=8 es 1 + δ·d/4.
- Cota del espacio de estados: **|S| ≤ (T+1)(P+1)(Rmax+1)·2^P·2^K**, con P alturas, K duraciones distintas y Rmax repeticiones máximas. Es una cota superior, no estados realmente alcanzados ni memoria medida.

Ejemplo — 4 compases, 8 alturas, Rmax = 2:

| Resolución | T | K | Cota teórica |
| --- | ---: | ---: | ---: |
| Antigua (Q=2) | 32 | 3 | 1 824 768 |
| Vigente (Q=8) | 128 | 5 | 28 532 736 |

Tabla de figuras con la resolución vigente (Q=8):

| Figura | Ticks | Tiempos de negra | Duración a 120 BPM |
| --- | ---: | ---: | ---: |
| Blanca | 16 | 2 | 1 s |
| Negra | 8 | 1 | 0.5 s |
| Corchea | 4 | 1/2 | 0.25 s |
| Semicorchea | 2 | 1/4 | 0.125 s |
| Fusa | 1 | 1/8 | 0.0625 s |

Selecciona las figuras en **Figuras permitidas**. La cuadrícula adapta su subdivisión a la figura más corta y la nota seleccionada muestra su figura y duración en tiempos. Permitir una figura no obliga al motor a utilizarla: para exigir variedad aumenta **Duraciones distintas mínimas**, hasta cinco. Las figuras cortas pueden ampliar la búsqueda; siguen aplicándose los presupuestos y la cancelación.

En solicitudes nuevas usa `config.ticksPerQuarter: 8`, duraciones tomadas de `[1,2,4,8,16]` y acordes de 32 ticks por compás. `SearchResult.ticksPerQuarter` identifica las unidades del resultado y es `null` para entradas rechazadas.

Los JSON anteriores, sin `ticksPerQuarter` (o con valor 2), siguen usando una corchea por tick y 8 ticks por compás. Para convertirlos a la resolución nueva, fija el valor a 8 y multiplica por cuatro `allowedDurations`, `Chord.start` y `Chord.duration`. No cambies tempo ni pesos. La penalización de silencios se calcula en unidades de corchea para conservar su costo musical. El ejemplo anterior permanece en `fixtures/core-reference.json`; su equivalente nuevo está en `fixtures/fine-reference.json`. Ambos conservan el costo óptimo 10 y la duración de 2 segundos a 120 BPM.

### Transición de silencio: cambio documentado

El silencio reinicia el contador de repeticiones: **S' = (t+d, p, 0, V, D)** — conserva la última altura sonora `p` para el siguiente intervalo, pero pone el contador `r` a 0, de modo que la siguiente nota con esa misma altura inicia una cuenta de 1.

Esto es un **cambio respecto a la propuesta original**, que definía S' = (t+d, p, r, V, D), conservando el contador tras el silencio. Ambas definiciones no son equivalentes; la vigente (especificación v1.1 §8.4 y código en `src/core/search/model.ts`) es la que se documenta aquí, sin presentarla como si siempre hubiera sido así (auditoría §28, H-09).

## Benchmark reproducible

`npm run benchmark` ejecuta A* y costo uniforme sobre seis escenarios definidos en `scripts/benchmark.ts` (referencias de 1 y 4 compases, un caso con silencios, dos casos limitados por presupuesto/frontera y un caso sin solución), con 1 ejecución de calentamiento y 5 repeticiones medidas por escenario y algoritmo. Escribe los resultados reales en `docs/benchmark/benchmark-<fecha-local>.json` y `.csv` —con el SHA de HEAD, la rama y si el árbol estaba limpio registrados en ambos—, y el reporte con protocolo, ambiente y discusión en `docs/reporte-benchmark.tex` (PDF en `docs/reporte-benchmark.pdf`).

Corrida vigente (H-27): 2026-12-11 sobre el commit `63da535fc763badf5a4cad39b1929dbd8b3239c4` de la rama `segunda-auditoria`, con el árbol limpio; los commits posteriores solo sincronizan documentación y resultados, sin cambiar el código medido. JSON, CSV, esta tabla y el reporte LaTeX/PDF traen los mismos números de esa única corrida (medianas de 5 repeticiones; tiempos orientativos, expansiones y costos deterministas). Donde no hay solución el costo es «—», no cero: en el JSON esas métricas son `null` y en el CSV quedan vacías.

| Escenario | A* costo | A* expandidos | A* mediana | UCS costo | UCS expandidos | UCS mediana |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Referencia 1 compás | 10 | 7 | 0.760 ms | 10 | 42 | 1.623 ms |
| Referencia 4 compases C–Am–F–G | 25 | 2 265 | 65.574 ms | 25 | 18 238 | 389.134 ms |
| Con silencios, 1 compás | 10 | 7 | 0.176 ms | 10 | 113 | 1.591 ms |
| Denso 4 compases, limitado | — | 500 | 20.122 ms | — | 500 | 13.349 ms |
| Frontera 4 compases, limitada | — | 3 | 0.212 ms | — | 3 | 0.125 ms |
| Sin solución, salto cero | — | 9 | 0.202 ms | — | 9 | 0.218 ms |

Estados: los tres primeros escenarios terminan `SOLVED` en ambos algoritmos (la referencia de costo 10 se conserva); el caso denso termina `STATE_LIMIT` (presupuesto de expansiones), el de frontera `FRONTIER_LIMIT` y el de salto cero `NO_SOLUTION`. Un caso limitado no afirma que no exista solución, solo que el presupuesto se agotó.

La evaluación auditiva de las melodías generadas queda como **pendiente explícita** de E4: no se afirma ninguna escucha que no haya ocurrido. El protocolo y la hoja de escucha están en [`docs/evaluacion-auditiva.md`](docs/evaluacion-auditiva.md); el costo mínimo no se equipara a calidad artística.

## Seguimiento de la tercera auditoría (11 de diciembre de 2026)

- **H-28:** los controles respetan la resolución del proyecto. En Q=2 se muestran corchea, negra y blanca; cambiar acordes, escala, tonalidad o número de compases conserva los ocho ticks por compás. No se migra el archivo ni cambia la compatibilidad de la CLI.
- **H-29:** un original debe declarar `SOLVED`, incluir una melodía estructuralmente válida y un costo numérico finito no negativo. El costo, desglose y validación se recalculan; las estadísticas externas se descartan porque no pueden verificarse. Los límites malformados se rechazan. Importar o restaurar no acepta las banderas externas como prueba de optimalidad.
- **H-30:** generación y verificación se asocian a un identificador de solicitud y a la configuración capturada. Importar o invalidar descarta la intención pendiente. La certificación exige validez y el mismo costo exacto que una búsqueda óptima; admite empates sin reemplazar la melodía ni el original histórico. Editar vuelve a retirar la certificación.
- **H-31:** se conserva el caso con infracción de salto y se agrega Do4–Re4–Mi4–Sol4 con duraciones 2,1,1,4 (Q=2), comprobando primero su validez y costo 14 antes de intentar falsificar la certificación.

También se completó el contexto tonal de las etiquetas restantes y se indica en el análisis que la interpretación de recursos melódicos es aproximada cuando cambia el acorde.

Las regresiones están en `tests/project.test.ts`, `tests/retune.test.ts` y `e2e/third-audit.spec.ts`. Validación local del 11 de diciembre de 2026: compilación y tipos correctos, 182/182 pruebas Vitest, 19/19 pruebas Playwright/Chromium y cero vulnerabilidades reportadas por `npm audit --audit-level=high`. Esta ejecución local no sustituye una nueva ejecución remota de GitHub Actions sobre el commit de entrega. El benchmark publicado conserva su procedencia histórica; no se modificó el motor de búsqueda ni se atribuyen sus tiempos a esta revisión.

**Pendiente para la entrega:** completar la escucha humana y guardar sus proyectos y juicios reales según `docs/evaluacion-auditiva.md`; confirmar el workflow remoto del commit de estas correcciones. No se presentan esos pasos como realizados.

## Audio y atribución

`public/samples/piano/` incluye 17 muestras MP3 de Salamander Grand Piano, de **Alexander Holm**, bajo **CC BY 3.0**, seleccionadas de [la distribución de Tone.js](https://github.com/Tonejs/audio/tree/master/salamander). Ocupan aproximadamente 950 kB y se sirven desde la propia aplicación; el navegador no carga sonidos ni fuentes desde servicios externos.

Se incluyen `ATTRIBUTION.txt`, `LICENSE.txt`, `UPSTREAM-README.txt` y un manifiesto con alturas, procedencia y hashes SHA-256. Los MP3 no se modificaron. El reproductor ajusta afinación y envolvente. Es una selección de muestras, no el banco completo con todas sus capas de velocidad y pedal.

El navegador requiere una interacción para activar el audio. Las notas se programan con `AudioContext.currentTime`. Pausar o cambiar tempo cancela fuentes programadas y reprograma desde la posición musical, incluyendo notas sostenidas con un desplazamiento dentro de la muestra. Las muestras decaen naturalmente: al agotarse su grabación no se prolongan artificialmente. Los bucles se programan con anticipación; pestañas suspendidas por el sistema pueden interrumpir la continuidad. Los mensajes de error permiten reintentar la carga.

## Organización

- `src/core/`: modelo musical, búsqueda y validación, sin React ni audio.
- `src/workers/` y `src/hooks/useSearch.ts`: ejecución y ciclo de vida de la búsqueda.
- `src/audio/`: línea temporal, muestras y reproducción.
- `src/components/`, `src/ui/`, `src/App.tsx`: configuración, secuenciador y estudio.
- `tests/`: pruebas del núcleo y de la línea temporal.
- `e2e/`: pruebas de la aplicación compilada en Chromium.
- `scripts/benchmark.ts`: benchmark reproducible (H-08).
- `docs/benchmark/`: resultados JSON/CSV del benchmark.
- `docs/reporte-benchmark.tex`: reporte LaTeX del benchmark (PDF junto a él).
- `docs/evaluacion-auditiva.md`: protocolo y hoja de escucha de E4 (pendiente de la escucha de Juan).

## Decisiones y límites

- El alcance es de uno a cuatro compases, conservando hasta ocho alturas. Un escenario grande puede terminar por presupuesto; no se promete solución para cualquier combinación.
- `SearchResult.algorithm` es `null` cuando falta el algoritmo o es inválido.
- `Chord.name` es una etiqueta; `root` y `pitchClasses` definen la tríada.
- Los eventos generados usan `velocity: 90`, sin efecto en el costo.
- Los costos son exactos en el dominio admitido: los pesos van de 0 a 100 en pasos de 0.5 y la aritmética interna escala por 8 (enteros exactos, sin pérdida de precisión de coma flotante en las comparaciones); solo la presentación divide por 8.
- La cancelación puede conservar únicamente el último progreso recibido, nunca métricas finales inventadas.
- Los proyectos se guardan y abren como JSON versionado de forma manual; no hay base de datos ni guardado automático de la sesión. El archivo de configuración JSON de E1 y las especificaciones originales se conservan.

Fuentes técnicas: [Web Workers en Vite](https://vite.dev/guide/features#web-workers) y [programación de muestras con Web Audio](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode/start).

E3 (análisis didáctico, edición y proyectos JSON) está implementado. De E4, el benchmark reproducible está hecho y sincronizado con una corrida identificable por commit; la evaluación auditiva tiene protocolo y hoja de escucha en `docs/evaluacion-auditiva.md`, pero la escucha de Juan sigue pendiente y no se afirma ningún resultado auditivo.
