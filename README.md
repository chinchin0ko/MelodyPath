# MelodyPath — E2 / v0.3

Estudio musical local para configurar, generar, visualizar y escuchar melodías mediante A* y búsqueda de costo uniforme. Incluye el motor independiente de E1 y la aplicación de E2 en React, Vite y Web Audio.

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
5. Selecciona una nota para consultar el desglose de costo. Ajusta volumen general, volumen por pista y los botones M para silenciar.

La configuración inicial reproduce la referencia de costo 10. Cambiar reglas musicales, algoritmo o presupuestos elimina el resultado anterior para evitar atribuirlo a otra configuración. El tempo solo afecta al audio y conserva la melodía. El piano roll es de solo lectura; la edición y persistencia de proyectos corresponden a E3.

## Comprobar y compilar

```sh
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Las pruebas de navegador utilizan Chromium de Playwright. Si no está instalado, ejecuta `npx playwright install chromium`. `test:e2e` inicia y detiene una vista previa de `dist` en el puerto 4173: ejecuta `build` antes de probar cambios. Para revisar manualmente la compilación usa `npm run preview`.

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

Las pruebas cubren el ejemplo de costo 10, la heurística frente a costos exactos en escenarios pequeños, validación, límites, reconstrucción y comparación de ambos algoritmos en dos y cuatro compases. La prueba de navegador mide una señal de audio no nula, verifica transporte y errores de muestras, y comprueba la vista móvil. Estas comprobaciones no sustituyen una evaluación auditiva de calidad musical.

## Resolución rítmica

La interfaz usa una fusa por tick: **8 ticks por negra y 32 por compás de 4/4**.

| Figura | Ticks | Tiempos de negra | Duración a 120 BPM |
| --- | ---: | ---: | ---: |
| Blanca | 16 | 2 | 1 s |
| Negra | 8 | 1 | 0.5 s |
| Corchea | 4 | 1/2 | 0.25 s |
| Semicorchea | 2 | 1/4 | 0.125 s |
| Fusa | 1 | 1/8 | 0.0625 s |

Selecciona las figuras en **Figuras permitidas**. La cuadrícula adapta su subdivisión a la figura más corta y la nota seleccionada muestra su figura y duración en tiempos. Permitir una figura no obliga al motor a utilizarla: para exigir variedad aumenta **Duraciones distintas mínimas**, hasta cinco. Las figuras cortas pueden ampliar la búsqueda; siguen aplicándose los presupuestos y la cancelación.

En solicitudes nuevas usa `config.ticksPerQuarter: 8`, duraciones tomadas de `[1,2,4,8,16]` y acordes de 32 ticks por compás. La fórmula temporal es `60 / (BPM * ticksPerQuarter)` segundos por tick. `SearchResult.ticksPerQuarter` identifica las unidades del resultado y es `null` para entradas rechazadas.

Los JSON anteriores, sin `ticksPerQuarter` (o con valor 2), siguen usando una corchea por tick y 8 ticks por compás. Para convertirlos a la resolución nueva, fija el valor a 8 y multiplica por cuatro `allowedDurations`, `Chord.start` y `Chord.duration`. No cambies tempo ni pesos. La penalización de silencios se calcula en unidades de corchea para conservar su costo musical. El ejemplo anterior permanece en `fixtures/core-reference.json`; su equivalente nuevo está en `fixtures/fine-reference.json`. Ambos conservan el costo óptimo 10 y la duración de 2 segundos a 120 BPM.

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

## Decisiones y límites

- E2 amplía la validación de uno a cuatro compases, conservando hasta ocho alturas. Un escenario grande puede terminar por presupuesto; no se promete solución para cualquier combinación.
- `SearchResult.algorithm` es `null` cuando falta el algoritmo o es inválido.
- `Chord.name` es una etiqueta; `root` y `pitchClasses` definen la tríada.
- Los eventos generados usan `velocity: 90`, sin efecto en el costo.
- Los costos usan números de JavaScript; los pesos fraccionarios están sujetos a precisión de coma flotante.
- La cancelación puede conservar únicamente el último progreso recibido, nunca métricas finales inventadas.
- El archivo de configuración JSON y las especificaciones originales se conservan; no hay base de datos ni guardado automático de la sesión.

Fuentes técnicas: [Web Workers en Vite](https://vite.dev/guide/features#web-workers) y [programación de muestras con Web Audio](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode/start).

E3 incorporará análisis didáctico, edición y proyectos JSON; E4 ampliará la evaluación experimental y musical.
