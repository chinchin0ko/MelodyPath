# MelodyPath — Especificación técnica de desarrollo

**Proyecto:** Asistente inteligente de composición y aprendizaje musical mediante búsqueda heurística de melodías sobre progresiones armónicas configurables.  
**Desarrollador:** Juan Manuel Camacho Gómez  
**Matrícula:** 243704  
**Área:** Fundamentos de Inteligencia Artificial.  
**Versión:** 1.1 — Especificación revisada a partir de la retroalimentación técnica.  
**Estado:** Diseño técnico; implementación y validación experimental pendientes.  
**Vigencia:** esta es la especificación vigente de MelodyPath. El archivo `MelodyPath_Especificacion_Tecnica.md` (v1.0) es el diseño histórico y no debe usarse como referencia vigente. El README referencia esta versión (auditoría H-15).

Este documento conserva los 22 apartados de la especificación técnica y sustituye las decisiones ambiguas por una planificación de implementación y criterios de validación concretos. Los ejemplos son de diseño; no representan una aplicación implementada ni resultados de rendimiento medidos.

### Cambios principales respecto a la versión 1.0

1. Se separa el motor inicial sin interfaz (**Core v0.1**) del producto completo, y se asignan los requerimientos a entregas.  
2. Se establecen límites configurables de tiempo, estados y frontera, con estados de terminación inequívocos.  
3. Se conserva la función de costo inicial; la densidad rítmica y las preferencias musicales se calibrarán mediante experimentación.  
4. Se define una edición manual flexible con advertencias musicales y bloqueo de errores estructurales.  
5. Se plantea un escalamiento desde un compás y pocas alturas, con comparación controlada entre A\* y costo uniforme.

Los límites numéricos, perfiles de costo y criterios de aceptación de esta revisión son propuestas iniciales de ingeniería; podrán ajustarse con evidencia.

## 1\. Objetivo del software

Desarrollar una herramienta de asistencia a la composición musical que permita generar, reproducir, analizar y comprender melodías mediante un agente inteligente basado en A\*.

El usuario proporciona una configuración musical inicial y el sistema busca una secuencia de notas, duraciones y silencios que satisfaga las restricciones y minimice una función de costo musical.

Cuatro pilares:

- **Inteligencia artificial:** generación de melodías mediante A\*.  
- **Composición:** secuenciador musical con edición de notas.  
- **Reproducción:** motor de audio con banco de sonidos de piano.  
- **Aprendizaje:** análisis interválico, armónico y rítmico, y explicación de las decisiones del agente.

La finalidad es apoyar al compositor, especialmente durante el aprendizaje, la experimentación o el bloqueo creativo. El sistema no sustituye su criterio artístico.

### 1.1. Alcance por entregas

- **E1 — Core v0.1:** modelo musical, restricciones, A\*, costo uniforme, límites, entrada/salida JSON, pruebas y métricas. Sin interfaz, audio, edición ni persistencia de proyectos.  
- **E2 — Aplicación musical:** configuración gráfica, piano roll inicialmente de solo lectura, reproducción de melodía y acordes con piano, transporte y ejecución en Web Worker.  
- **E3 — Aprendizaje y edición:** análisis didáctico, desglose de costos, edición manual con validación, persistencia JSON de proyectos.  
- **E4 — Evaluación y reporte:** ampliación progresiva de escenarios, mediciones controladas, escucha y calibración, optimizaciones justificadas y documentación académica.

El proyecto final conserva su objetivo de asistencia a la composición, pero la primera entrega demuestra y verifica el algoritmo antes de depender de una interfaz.

## 2\. Stack tecnológico

Se propone una aplicación web ejecutable localmente, para facilitar la interfaz, la reproducción y la demostración académica.

| Tecnología | Aplicación |
| :---- | :---- |
| TypeScript | Lenguaje principal y algoritmo A\*. |
| React | Interfaz gráfica y componentes. |
| Vite | Entorno de desarrollo y compilación. |
| Web Audio API | Motor de reproducción musical. |
| Web Workers | Ejecutar la búsqueda sin bloquear la interfaz. |
| SVG o Canvas | Representación del piano roll. |
| CSS | Diseño visual. |
| Vitest | Pruebas unitarias. |
| JSON | Almacenamiento de configuraciones y proyectos. |
| Git | Control de versiones. |

Banco de sonidos propuesto: **Salamander Grand Piano V3**, de Alexander Holm, bajo licencia CC BY 3.0. Verificar la licencia de la distribución concreta antes de incluir las muestras, y conservar atribución, licencia e indicación de modificaciones cuando corresponda.

No se requieren APIs externas de IA, entrenamiento de redes neuronales, bases de datos remotas ni servicios de pago. Si la materia exige Python, el modelo y el algoritmo pueden trasladarse a ese lenguaje. TypeScript es una recomendación, no un requisito previamente acordado.

## 3\. Arquitectura general

```mermaid
flowchart TD
    UI[Interfaz React y TypeScript] <--> CTRL[Controlador de composición]
    CTRL <--> AI[Motor de IA: A* y costo uniforme]
    AI <--> MODEL[Modelo musical: notas, tiempos, acordes, costos y métricas]
    MODEL --> SEQ[Secuenciador]
    MODEL --> AUDIO[Motor de audio]
    MODEL --> ANALYSIS[Analizador musical]
```

&nbsp;

El algoritmo debe ser independiente de React, del banco de sonidos y del reproductor. El controlador administra la configuración y el proyecto; el modelo musical es compartido por los módulos. Esto permite probar y evaluar el motor de búsqueda de forma aislada.

## 4\. Requerimientos funcionales

| ID | Requerimiento | Prioridad | Entrega |
| :---- | :---- | :---- | :---- |
| RF-01 | Configurar tonalidad y escala musical. | Alta | E1 (JSON); E2 (interfaz) |
| RF-02 | Seleccionar nota inicial y nota objetivo. | Alta | E1 (JSON); E2 (interfaz) |
| RF-03 | Configurar rango de octavas. | Alta | E1 (JSON); E2 (interfaz) |
| RF-04 | Definir progresión de acordes. | Alta | E1 (JSON); E2 (interfaz) |
| RF-05 | Configurar tempo y cantidad de compases. | Alta | E1 (JSON); E2 (interfaz) |
| RF-06 | Seleccionar figuras rítmicas permitidas. | Alta | E1 (JSON); E2 (interfaz) |
| RF-07 | Configurar restricciones melódicas. | Alta | E1 (JSON); E2 (interfaz) |
| RF-08 | Generar melodías mediante A\*. | Alta | E1 |
| RF-09 | Generar melodías mediante costo uniforme. | Alta | E1 |
| RF-10 | Visualizar notas en piano roll. | Alta | E2 |
| RF-11 | Reproducir notas y acordes con sonido de piano. | Alta | E2 |
| RF-12 | Analizar relaciones interválicas. | Alta | E3 |
| RF-13 | Explicar la función armónica de las notas. | Alta | E3 |
| RF-14 | Mostrar costos de las transiciones. | Alta | E1 (datos); E3 (panel) |
| RF-15 | Mostrar estadísticas del algoritmo. | Alta | E1 (datos); E2 (panel) |
| RF-16 | Editar manualmente la melodía generada. | Media | E3 |
| RF-17 | Guardar y cargar proyectos. | Media | E3 |
| RF-18 | Generar propuestas alternativas. | Media | Opcional posterior |
| RF-19 | Reproducir en bucle. | Media | E2 (después de reproducción básica) |
| RF-20 | Exportar MIDI. | Baja | Opcional posterior |

### Requerimientos no funcionales

| ID | Requerimiento |
| :---- | :---- |
| RNF-01 | La interfaz debe permanecer responsiva durante la búsqueda. |
| RNF-02 | La aplicación debe poder funcionar localmente sin servicios externos. |
| RNF-03 | Resultados reproducibles bajo la misma configuración y criterio de desempate. |
| RNF-04 | Explicaciones fundamentadas en reglas musicales y costos reales. |
| RNF-05 | Distinguir solución óptima, frontera agotada, límite, cancelación, configuración inválida y error. |
| RNF-06 | Permitir cancelar la búsqueda. |
| RNF-07 | Respetar las duraciones y el tempo establecidos. |
| RNF-08 | Motor de búsqueda independiente de la interfaz. |
| RNF-09 | Limitar el uso de recursos mediante presupuestos configurables. |
| RNF-10 | No presentar una melodía editada o una búsqueda interrumpida como resultado óptimo. |

En E1, la configuración, los costos y las métricas son programáticos: no se requiere un formulario gráfico ni guardar/cargar proyectos de usuario. La comparación experimental comienza en E1 y se amplía en E4. La prioridad alta de una función no significa que deba implementarse toda en la primera entrega.

## 5\. Diseño de la interfaz gráfica

La aplicación tendrá una distribución similar a un entorno de producción musical simplificado y orientado al aprendizaje.

```
┌─────────────────────────────────────────────────────────────────────┐
│ MelodyPath · Proyecto sin título                  [Generar con A*] │
├──────────────────┬──────────────────────────────────────────────────┤
│ Configuración    │ Play / Pause / Stop / Loop · 120 BPM · 4/4       │
│ Tonalidad        ├──────────────────────────────────────────────────┤
│ Nota inicial     │ Acordes:      C       Am       F        G       │
│ Nota objetivo    │                                                  │
│ Compases         │               PIANO ROLL                        │
│ Tempo            │ Do5 ─────────────────────────────────────────── │
│ Intervalo máximo │ Sol4 ────────████───────────────████──────────── │
│ Duraciones       │ Mi4  ───████───────████───────────────────────── │
│ Algoritmo        │ Do4  ████────────────────────────────────────── │
│ Restricciones    ├──────────────────────────┬───────────────────────┤
│                  │ Análisis de nota         │ Estadísticas A*      │
│                  │ Intervalo, grado, acorde │ Costo, tiempo, OPEN  │
│                  │ duración y costos        │ Estados expandidos   │
└──────────────────┴──────────────────────────┴───────────────────────┘
```

Cinco áreas: configuración musical, transporte de reproducción, secuenciador, panel didáctico y estadísticas de búsqueda. La maqueta es conceptual, no una interfaz implementada. En E2 el piano roll será de solo lectura; el panel didáctico completo y la edición se incorporarán en E3.

## 6\. Modelo matemático musical

### 6.1. Representación de alturas

Se emplean números de nota MIDI como representación numérica, sin necesidad de dispositivos MIDI.

| Nota | Do4 | Re4 | Mi4 | Fa4 | Sol4 | La4 | Si4 | Do5 |
| :---- | ----: | ----: | ----: | ----: | ----: | ----: | ----: | ----: |
| MIDI | 60 | 62 | 64 | 65 | 67 | 69 | 71 | 72 |

Clase de altura:

$$pc(p)=p\bmod 12$$

Do4 y Do5 comparten clase de altura, pero son alturas distintas. Frecuencia con La4 \= 440 Hz:

$$F(p)=440\cdot {2}^{(p-69)/12}$$

### 6.2. Representación de escalas

| Escala | Desplazamientos en semitonos |
| :---- | :---- |
| Mayor | 0, 2, 4, 5, 7, 9, 11 |
| Menor natural | 0, 2, 3, 5, 7, 8, 10 |
| Menor armónica | 0, 2, 3, 5, 7, 8, 11 |
| Pentatónica mayor | 0, 2, 4, 7, 9 |
| Pentatónica menor | 0, 3, 5, 7, 10 |

Core v0.1 y producto base: mayor y menor natural.

```ts
const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10]
};

function getScaleNotes(
  tonic: number,
  intervals: number[],
  minPitch: number,
  maxPitch: number
): number[] {
  const classes = intervals.map(
    interval => (tonic + interval) % 12
  );
  const notes: number[] = [];
  for (let p = minPitch; p <= maxPitch; p++) {
    if (classes.includes(p % 12)) notes.push(p);
  }
  return notes;
}
```

### 6.3. Representación de acordes

| Acorde | Semitonos desde la fundamental |
| :---- | :---- |
| Mayor | 0, 4, 7 |
| Menor | 0, 3, 7 |
| Disminuido | 0, 3, 6 |
| Aumentado | 0, 4, 8 |
| Séptima dominante | 0, 4, 7, 10 |
| Séptima mayor | 0, 4, 7, 11 |
| Séptima menor | 0, 3, 7, 10 |

Core v0.1 y producto base: tríadas mayores, menores y disminuidas. El acompañamiento lo define el usuario, no el agente A\*.

### 6.4. Representación del tiempo musical

La resolución se parametriza con **Q = `ticksPerQuarter`** (ticks por negra). Hay dos resoluciones en uso:

| Resolución | Q | Ticks por compás | Unidad mínima | Duraciones admitidas |
| :---- | ---: | ---: | :---- | :---- |
| Corchea por tick (antigua, formato JSON anterior) | 2 | 8 | Corchea | Subconjuntos de \[1, 2, 4\] |
| Fusa por tick (vigente en la interfaz) | 8 | 32 | Fusa | Subconjuntos de \[1, 2, 4, 8, 16\] |

| Figura | Ticks (Q=2) | Ticks (Q=8) | Segundos a 120 BPM |
| :---- | ----: | ----: | ----: |
| Redonda | 8 | 32 | 2 |
| Blanca | 4 | 16 | 1 |
| Negra | 2 | 8 | 0.5 |
| Corchea | 1 | 4 | 0.25 |
| Semicorchea | — | 2 | 0.125 |
| Fusa | — | 1 | 0.0625 |

Para 4/4, con N compases:

$$T=4QN_{\text{compases}}$$
$$\Delta t=\frac{60}{BPM\cdot Q}\text{ segundos por tick}$$

Con Q=2, un compás equivale a 8 ticks y dura $240/BPM$ segundos (2 s a 120 BPM), punto de partida de Core v0.1; cuatro compases equivalen a 32 ticks y duran $960/BPM$ segundos (8 s a 120 BPM). Con Q=8, un compás equivale a 32 ticks y dura lo mismo en segundos ($960/BPM$ por compás): cambia la subdivisión, no la duración musical. La redonda se incluye como referencia teórica. El tempo modifica la reproducción, pero no el espacio de búsqueda mientras las reglas dependan de unidades musicales. `SearchResult.ticksPerQuarter` identifica las unidades del resultado. Los JSON anteriores, sin `ticksPerQuarter` (o con valor 2), conservan la resolución antigua; para convertirlos, fijar el valor a 8 y multiplicar por cuatro `allowedDurations`, `Chord.start` y `Chord.duration`, sin cambiar tempo ni pesos. Ambos fixtures de referencia (`fixtures/core-reference.json` con Q=2 y `fixtures/fine-reference.json` con Q=8) conservan el costo óptimo 10 y 2 segundos a 120 BPM (auditoría §18, H-09).

## 7\. Estructuras de datos

### 7.1. Evento musical

```ts
interface MusicalEvent {
  pitch: number | null;
  start: number;
  duration: number;
  velocity: number;
}
```

`pitch === null` representa un silencio. `start` y `duration` se expresan en ticks.

### 7.2. Acorde del acompañamiento

```ts
interface Chord {
  name: string;
  root: number;
  pitchClasses: number[];
  start: number;
  duration: number;
}
```

### 7.3. Configuración de búsqueda

```ts
interface SearchConfig {
  tonic: number;
  scale: "major" | "minor";
  startPitch: number;
  targetPitch: number;
  minPitch: number;
  maxPitch: number;
  bars: number;
  bpm: number;
  allowedDurations: number[];
  progression: Chord[];
  allowRests: boolean;
  maxInterval: number;
  maxRepetitions: number;
  minDistinctPitches: number;
  minDistinctDurations: number;
  weights: {
    interval: number;
    harmony: number;
    repetition: number;
    rest: number;
  };
}
```

### 7.4. Contrato de entrada y presupuestos de búsqueda

La configuración musical se conserva separada de los controles computacionales. Ambos algoritmos reciben el mismo formato.

```ts
type SearchAlgorithm = "astar" | "uniform_cost";

interface SearchLimits {
  maxExecutionTimeMs: number;
  maxExpandedStates: number;
  maxGeneratedStates: number;
  maxFrontierSize: number;
  maxRegisteredStates: number;
  progressIntervalMs: number;
}

interface SearchRequest {
  algorithm: SearchAlgorithm;
  config: SearchConfig;
  limits?: Partial<SearchLimits>;
}

const DEFAULT_SEARCH_LIMITS: SearchLimits = {
  maxExecutionTimeMs: 5000,
  maxExpandedStates: 100000,
  maxGeneratedStates: 500000,
  maxFrontierSize: 100000,
  maxRegisteredStates: 200000,
  progressIntervalMs: 100
};
```

&nbsp;

| Control | Valor inicial | Significado |
| :---- | ----: | :---- |
| Tiempo de búsqueda | 5 000 ms | Presupuesto medido con reloj monotónico. |
| Expansiones | 100 000 | Máximo de nodos no obsoletos expandidos. |
| Generaciones | 500 000 | Máximo de sucesores válidos producidos, incluidos los dominados. |
| Frontera | 100 000 | Máximo de entradas físicas en OPEN, incluidas las obsoletas. |
| Estados registrados | 200 000 | Máximo de claves distintas en bestG. |
| Intervalo de progreso | 100 ms | Frecuencia nominal máxima de reportes parciales; no es límite de búsqueda. |

Los valores son límites propuestos, no mediciones de capacidad ni garantías de memoria. El número de entradas en OPEN y bestG no equivale directamente a bytes de memoria. Todos estos parámetros deben ser enteros positivos finitos y sustituir los valores predeterminados solo cuando se proporcionen. No forman parte de las restricciones musicales ni cambian la función objetivo.

### 7.5. Ejemplo de entrada para Core v0.1

```json
{
  "algorithm": "astar",
  "config": {
    "tonic": 0,
    "scale": "major",
    "startPitch": 60,
    "targetPitch": 67,
    "minPitch": 60,
    "maxPitch": 72,
    "bars": 1,
    "bpm": 120,
    "allowedDurations": [1, 2, 4],
    "progression": [
      {"name": "C", "root": 0, "pitchClasses": [0, 4, 7], "start": 0, "duration": 8}
    ],
    "allowRests": false,
    "maxInterval": 4,
    "maxRepetitions": 2,
    "minDistinctPitches": 3,
    "minDistinctDurations": 2,
    "weights": {"interval": 1, "harmony": 3, "repetition": 2, "rest": 1}
  },
  "limits": {
    "maxExecutionTimeMs": 5000,
    "maxExpandedStates": 100000,
    "maxGeneratedStates": 500000,
    "maxFrontierSize": 100000,
    "maxRegisteredStates": 200000,
    "progressIntervalMs": 100
  }
}
```

La lista de alturas disponibles es \[60, 62, 64, 65, 67, 69, 71, 72\], ocho alturas MIDI concretas. Se preserva la posibilidad de elegir otros tonos, escalas, rangos y metas; no se codifica este ejemplo como única solución.

### 7.6. Contrato de salida

```ts
type SearchStatus =
  | "SOLVED" | "NO_SOLUTION"
  | "TIME_LIMIT" | "STATE_LIMIT" | "FRONTIER_LIMIT"
  | "CANCELLED" | "INVALID_CONFIG" | "ERROR";

type LimitReason =
  | "time" | "expanded" | "generated" | "registered" | "frontier";

interface SearchStatistics {
  executionTimeMs: number;
  generatedStates: number;
  expandedStates: number;
  registeredStates: number;
  maxFrontierSize: number;
  discardedDominated: number;
  discardedInvalid: number;
  stalePops: number;
}

interface SolutionValidation {
  allConstraintsSatisfied: boolean;
  totalDuration: number;
  distinctPitches: number;
  distinctDurations: number;
  harmonicCompatibility: number | null; // Fracción 0..1; null sin notas.
}

interface SearchResult {
  status: SearchStatus;
  algorithm: SearchAlgorithm;
  optimal: boolean;
  totalCost: number | null;
  melody: MusicalEvent[] | null;
  costBreakdown: CostBreakdown[] | null;
  statistics: SearchStatistics | null;
  validation: SolutionValidation | null;
  limitReason?: LimitReason;
  errors?: string[];
}
```

&nbsp;

| Estado | Interpretación |
| :---- | :---- |
| SOLVED | Meta válida extraída de OPEN; costo mínimo demostrado para las reglas establecidas. |
| NO\_SOLUTION | Agotamiento de OPEN sin meta válida. |
| TIME\_LIMIT | Se agotó el presupuesto temporal. |
| STATE\_LIMIT | Se alcanzó un presupuesto de expansiones, generaciones o claves registradas; indicar cuál en limitReason. |
| FRONTIER\_LIMIT | Se necesitaría superar el tamaño máximo de OPEN. |
| CANCELLED | Ejecución cancelada. |
| INVALID\_CONFIG | Entrada no válida según el contrato. |
| ERROR | Fallo inesperado del motor. |

Solo SOLVED tiene optimal=true, una melodía válida, su costo y desglose. En los demás estados se devuelve optimal=false y melody, totalCost, costBreakdown y validation en null; este contrato inicial no devuelve candidatos parciales como si fueran soluciones. Para búsquedas iniciadas se registran estadísticas reales; si la configuración se rechaza antes de iniciar o una cancelación abrupta impide recogerlas, statistics puede ser null. Los errores de entrada deben incluir descripciones concretas.

### 7.7. Solución de referencia del ejemplo

Una solución posible para la entrada de 7.5 es:

| Nota | MIDI | Inicio (ticks) | Duración (ticks) | Costo |
| :---- | ----: | ----: | ----: | ----: |
| Do4 | 60 | 0 | 2 | 1 |
| Mi4 | 64 | 2 | 2 | 5 |
| Sol4 | 67 | 4 | 4 | 4 |
| **Total** |  |  | **8** | **10** |

El costo 10 es demostrablemente óptimo en este ejemplo: se requieren al menos tres notas distintas (costo base \>= 3), el desplazamiento entre Do4 y Sol4 cuesta al menos 7 semitonos ponderados por 1, y los demás términos son no negativos. La secuencia de la tabla alcanza esa cota, respeta todos los requisitos y usa exclusivamente notas del acorde C. Pueden existir otras soluciones empatadas. No es un resultado de una ejecución del software.

Estructura de salida esperada (estadísticas null solamente como marcador documental, aún no medido; una ejecución SOLVED debe rellenarlas):

```json
{
  "status": "SOLVED",
  "algorithm": "astar",
  "optimal": true,
  "totalCost": 10,
  "melody": [
    {"pitch": 60, "start": 0, "duration": 2, "velocity": 90},
    {"pitch": 64, "start": 2, "duration": 2, "velocity": 90},
    {"pitch": 67, "start": 4, "duration": 4, "velocity": 90}
  ],
  "costBreakdown": [
    {"base": 1, "interval": 0, "harmony": 0, "repetition": 0, "rest": 0, "total": 1},
    {"base": 1, "interval": 4, "harmony": 0, "repetition": 0, "rest": 0, "total": 5},
    {"base": 1, "interval": 3, "harmony": 0, "repetition": 0, "rest": 0, "total": 4}
  ],
  "statistics": null,
  "validation": {
    "allConstraintsSatisfied": true,
    "totalDuration": 8,
    "distinctPitches": 3,
    "distinctDurations": 2,
    "harmonicCompatibility": 1
  }
}
```

El resultado real puede tener duraciones distintas con el mismo costo óptimo; el criterio de aceptación exige costo 10 y validez, no la secuencia exacta de la tabla.

### 7.8. Ejemplo ampliado para E4

La siguiente configuración de cuatro compases se conserva como escenario posterior de escalamiento; no se exige resolverla en Core v0.1.

```json
{
  "tonic": 0,
  "scale": "major",
  "startPitch": 60,
  "targetPitch": 67,
  "minPitch": 60,
  "maxPitch": 72,
  "bars": 4,
  "bpm": 120,
  "allowedDurations": [1, 2, 4],
  "progression": [
    {"name": "C", "root": 0, "pitchClasses": [0, 4, 7], "start": 0, "duration": 8},
    {"name": "Am", "root": 9, "pitchClasses": [9, 0, 4], "start": 8, "duration": 8},
    {"name": "F", "root": 5, "pitchClasses": [5, 9, 0], "start": 16, "duration": 8},
    {"name": "G", "root": 7, "pitchClasses": [7, 11, 2], "start": 24, "duration": 8}
  ],
  "allowRests": true,
  "maxInterval": 7,
  "maxRepetitions": 2,
  "minDistinctPitches": 5,
  "minDistinctDurations": 2,
  "weights": {
    "interval": 1,
    "harmony": 3,
    "repetition": 2,
    "rest": 1
  }
}
```

Valores ilustrativos, pendientes de calibración experimental.

## 8\. Implementación del agente inteligente

### 8.1. Modelo del estado

$$S=(t,p,r,V,D)$$

| Variable | Descripción |
| :---- | :---- |
| $t$ | Tiempo musical consumido. |
| $p$ | Última altura sonora utilizada. |
| $r$ | Repeticiones consecutivas de la última altura (incluyendo su primera aparición). |
| $V$ | Conjunto de alturas utilizadas. |
| $D$ | Conjunto de duraciones utilizadas en notas. |

&nbsp;

```ts
interface SearchState {
  time: number;
  lastPitch: number | null;
  repetitions: number;
  pitchMask: number;
  durationMask: number;
}
```

Los conjuntos se representan mediante máscaras de bits: por ejemplo, Do, Mi y Sol activan los índices 0, 2 y 4 de una lista de siete alturas. Los índices corresponden a alturas MIDI concretas, no a clases de altura. El límite técnico de este esquema de máscaras numéricas será de 30 alturas y 30 duraciones distintas. Core v0.1 admite como máximo ocho alturas y tres duraciones distintas; no debe confundirse el límite de representación con el presupuesto práctico del algoritmo.

### 8.2. Estado inicial

```ts
const initialState: SearchState = {
  time: 0,
  lastPitch: null,
  repetitions: 0,
  pitchMask: 0,
  durationMask: 0
};
```

La primera acción debe incorporar la nota inicial configurada.

### 8.3. Generación de acciones

$$a=(q,d)$$

```ts
interface SearchAction {
  pitch: number | null;
  duration: number;
}
```

Con ocho alturas y tres duraciones existen hasta 24 acciones de nota y tres de silencio si están habilitados. En el estado inicial solo se permite la altura inicial; la última acción no puede ser un silencio. Se descartan las acciones inválidas.

### 8.4. Restricciones obligatorias

| ID | Restricción |
| :---- | :---- |
| R-01 | La nota pertenece a la escala. |
| R-02 | La nota está dentro del rango. |
| R-03 | La duración pertenece al conjunto permitido. |
| R-04 | No exceder la duración total. |
| R-05 | No cruzar límites de compás en el MVP. |
| R-06 | No superar el intervalo máximo entre notas sonoras. |
| R-07 | No exceder el límite de repeticiones consecutivas. |
| R-08 | La primera nota debe ser la nota inicial. |
| R-09 | La última nota debe ser la nota objetivo. |
| R-10 | Completar exactamente el tiempo total. |
| R-11 | Cumplir la variedad mínima de alturas. |
| R-12 | Cumplir la variedad mínima de duraciones. |
| R-13 | Los silencios solo se admiten si allowRests=true, y nunca al inicio ni al final. |

R-05 simplifica el modelo al evitar ligaduras y notas sostenidas entre acordes (un acorde por compás). Estas trece restricciones definen el espacio de búsqueda. La densidad de notas por compás no será una restricción adicional en Core v0.1.

Transición de nota:

$$S'=(t+d,q,r',V\cup \{q\},D\cup \{d\})$$

$$r'=\begin{cases}r+1 & q=p\\1 & q\ne p\end{cases}$$

Transición de silencio:

$$S'=(t+d,p,0,V,D)$$

El silencio interrumpe las repeticiones consecutivas, pero conserva la última altura sonora para calcular el siguiente intervalo. Cuando $r=0$, una nueva nota inicia una cuenta de 1 incluso si coincide con $p$.

**Cambio documentado (auditoría §28, H-09):** la propuesta original definía la transición de silencio como $S'=(t+d,p,r,V,D)$, conservando el contador de repeticiones tras el silencio. Esta especificación y el código (`src/core/search/model.ts`, `transition`) definen $S'=(t+d,p,0,V,D)$. Ambas definiciones no son equivalentes; se documenta el cambio sin presentarlo como si siempre hubiera sido así. La definición vigente es razonable si un silencio interrumpe las repeticiones consecutivas, pero una revisión del código no modifica por sí sola la propuesta aceptada: queda registrado aquí como decisión explícita.

### 8.5. Estado objetivo

Deben cumplirse simultáneamente:

$$t=T,\quad p=p_{\text{objetivo}},\quad r>0,\quad |V|\ge K_p,\quad |D|\ge K_d$$

La condición $r>0$ garantiza que el evento final no sea un silencio. Alcanzar la nota objetivo antes de finalizar la duración total no es suficiente.

## 9\. Función de costo musical

$$c(s,a)=1+\alpha I+\beta H+\gamma R$$

| Variable | Significado |
| :---- | :---- |
| 1 | Costo base por evento. |
| $I$ | Distancia interválica en semitonos. |
| $H$ | Penalización por nota ajena al acorde. |
| $R$ | Indicador de repetición consecutiva. |
| $\alpha$ | Peso interválico. |
| $\beta$ | Peso armónico. |
| $\gamma$ | Peso de repetición. |

Todos los pesos son no negativos.

### 9.1. Costo interválico

$$I=|q-p|$$

Para la primera nota, $I=0$. Favorece movimientos cortos sin prohibir saltos válidos.

### 9.2. Costo armónico

$$H(q,t)=\begin{cases}0 & \text{nota del acorde}\\2 & \text{nota ajena en tiempo fuerte}\\1 & \text{nota ajena en tiempo débil}\end{cases}$$

Modelo simplificado de 4/4: primero y tercero se consideran fuertes (ticks 0 y 4 de cada compás con Q=2; ticks 0 y 16 con Q=8; en el código, `s.time % (quarterTicks * 2) === 0`).

| Subdivisión | 1 | & | 2 | & | 3 | & | 4 | & |
| :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- |
| Acento | Fuerte | Débil | Débil | Débil | Fuerte | Débil | Débil | Débil |

Una nota ajena al acorde no es necesariamente incorrecta; puede funcionar como nota de paso, bordadura u otro recurso legítimo. Se trata de una preferencia configurable.

### 9.3. Ejemplo de evaluación de costos

Do4 → Re4 sobre C, tiempo débil, $\alpha =1$, $\beta =3$, $\gamma =2$:

| Componente | Costo |
| :---- | ----: |
| Base | 1 |
| Intervalo | 2 |
| Armonía | 3 |
| Repetición | 0 |
| **Total** | **6** |

Do4 → Mi4 en las mismas condiciones cuesta 5 (1 \+ 4 \+ 0 \+ 0). A\* no elige únicamente por el costo inmediato: considera también el costo acumulado y la heurística. Una repetición consecutiva puede definirse mediante `r > 0 && q === p`.

### 9.4. Costo de silencio

$$c_{\text{silencio}}(d)=1+\delta d\frac{2}{Q}$$

$d$ es la duración del silencio en ticks y $\delta$ el peso de penalización por duración del silencio. La duración se normaliza a corcheas (factor $2/Q$) para conservar el costo musical al cambiar de resolución: con Q=2 es $1+\delta d$ y con Q=8 es $1+\delta d/4$. En el código (`src/core/search/model.ts`, `cost`): `rest = weights.rest * duration * 2 / quarterTicks`.

### 9.5. Costo acumulado

$$g(n)=\sum\limits_{i=1}^{k}c({s}_{i},{a}_{i})$$

**Limitación reconocida:** penalizar cada evento con una unidad favorece cubrir el compás con pocas notas largas. La variedad mínima ayuda, pero no garantiza una melodía interesante. En Core v0.1 se conserva esta función para verificar el comportamiento del algoritmo sin introducir variables adicionales.

### 9.6. Calibración musical posterior

En E4 se realizarán comparaciones auditivas de configuraciones equivalentes. Los siguientes perfiles son hipótesis iniciales, no estilos musicales validados:

| Perfil | Intervalo $\alpha$ | Armonía $\beta$ | Repetición $\gamma$ | Silencio $\delta$ |
| :---- | ----: | ----: | ----: | ----: |
| Equilibrado (referencia inicial) | 1 | 3 | 2 | 1 |
| Fluidez | 3 | 2 | 2 | 1 |
| Armonía | 1 | 5 | 2 | 1 |
| Exploración | 1 | 1 | 3 | 0 |

Para cada perfil, conservar la configuración musical, ejecutar ambos algoritmos, registrar densidad, duración media de notas, variedad, saltos y compatibilidad armónica y, una vez disponible el reproductor, escuchar los resultados. Documentar impresiones de fluidez, ritmo y relación con los acordes sin equiparar estas apreciaciones subjetivas al costo matemático. No comparar costos absolutos de perfiles diferentes como medida de calidad.

### 9.7. Densidad rítmica: mejora condicionada a la evaluación

Solo si se observa una tendencia problemática a melodías demasiado escasas, evaluar un mínimo y máximo de eventos sonoros por compás. Ejemplos de configuraciones futuras para 4/4: densidad baja de 2–3 notas, media de 4–5 y alta de 6–8. Son opciones ilustrativas que deben comprobarse junto con las demás restricciones.

Esta mejora exigiría añadir `notesInCurrentBar` al estado y a la clave de deduplicación. La transición incrementaría el contador para notas, no para silencios; al terminar un compás verificaría sus límites antes de reiniciarlo. Con un máximo $M$ y un contador entre 0 y $M$, la cota de estados se multiplicaría como máximo por $M+1$. Si se mantiene la función de costo y solo se añaden restricciones, la heurística original continúa siendo una cota inferior; cualquier término de costo nuevo requerirá revisar su demostración.

No incluir esta dimensión en E1 ni modificar la heurística sin validar su admisibilidad.

## 10\. Diseño de la heurística

$$h(n)=\max\left(\left\lceil\frac{T-t}{d_{\max}}\right\rceil,K_p-|V|,K_d-|D|,0\right)+\alpha|p_{\text{meta}}-p|$$

| Componente | Interpretación |
| :---- | :---- |
| $\lceil(T-t)/d_{\max}\rceil$ | Mínimo de eventos restantes. |
| \$K\_p- | V |
| \$K\_d- | D |
| \$\\alpha | p\_{\\text{meta}}-p |

Se utiliza el máximo, no la suma, porque un evento puede satisfacer simultáneamente tiempo, altura nueva y duración nueva.

```ts
function heuristic(
  state: SearchState,
  config: SearchConfig
): number {
  const totalTime = config.bars * 8;
  const maxDuration = Math.max(...config.allowedDurations);
  const remainingEvents = Math.ceil(
    (totalTime - state.time) / maxDuration
  );
  const remainingPitches =
    config.minDistinctPitches - popcount(state.pitchMask);
  const remainingDurations =
    config.minDistinctDurations - popcount(state.durationMask);
  const currentPitch = state.lastPitch ?? config.startPitch;
  const intervalCost = config.weights.interval *
    Math.abs(config.targetPitch - currentPitch);
  return Math.max(
    remainingEvents, remainingPitches, remainingDurations, 0
  ) + intervalCost;
}

function popcount(mask: number): number {
  let count = 0;
  while (mask !== 0) {
    mask &= mask - 1;
    count++;
  }
  return count;
}
```

### 10.1. Admisibilidad

Cada evento cuesta al menos una unidad y no puede durar más que ${d}_{\max\limits_{}}$. Una nota añade como máximo una altura y una duración nueva. Por tanto, el máximo de las tres cotas inferiores también es una cota inferior del costo base restante.

La desigualdad triangular garantiza que la distancia directa en semitonos hacia la nota objetivo no supera la suma de movimientos de cualquier secuencia que llegue a ella. Los silencios no eliminan la última altura registrada. Para el estado inicial se usa la nota inicial obligatoria como referencia.

Las penalizaciones armónicas, de repetición y de silencio son no negativas y se omiten en la estimación. Por tanto:

$$h(n)\leq {h}^{*}(n)$$

La heurística es admisible bajo estas reglas y vale cero en cualquier estado objetivo. A\* demuestra el costo mínimo si la frontera se administra correctamente, se permiten las reaperturas necesarias y la búsqueda termina extrayendo una meta sin haber sido truncada. La comparación con costo uniforme y con costos restantes exactos en instancias pequeñas debe comprobar esta propiedad en la implementación. Un límite agotado no demuestra ni optimalidad ni inexistencia de solución.

## 11\. Algoritmo A\*

### 11.1. Estructuras internas

```ts
interface SearchNode {
  state: SearchState;
  g: number;
  h: number;
  f: number;
  parent: SearchNode | null;
  action: SearchAction | null;
}
```

- **OPEN:** cola de prioridad ordenada por $f=g+h$, implementable mediante min-heap.  
- **bestG:** mapa del mejor costo conocido de cada estado.  
- **parent:** nodo padre para reconstruir la solución.  
- **action:** acción que produjo el estado.

### 11.2. Pseudocódigo completo

```
FUNCIÓN SEARCH(request):
    validar algoritmo, configuración y límites
    si falla: devolver INVALID_CONFIG
    iniciar reloj monotónico y contadores
    crear OPEN, bestG y estado inicial
    insertar inicial con g = 0 y h = heurística o 0
    registrar bestG[inicial] = 0
    actualizar máximo de OPEN y estados registrados

    MIENTRAS OPEN no esté vacío:
        comprobar cancelación y presupuesto temporal
        extraer nodo con menor (f, orden de inserción)

        SI nodo.g > bestG[clave(nodo.state)]:
            incrementar stalePops
            continuar

        SI nodo.state satisface la meta:
            reconstruir y validar melodía
            devolver SOLVED con optimal = true

        SI se alcanzó el máximo de expansiones:
            devolver STATE_LIMIT (expanded)
        incrementar expandedStates

        PARA cada acción en orden determinista:
            comprobar cancelación y presupuesto temporal
            SI la acción no es válida:
                incrementar discardedInvalid
                continuar

            SI se alcanzó el máximo de generaciones:
                devolver STATE_LIMIT (generated)
            calcular sucesor e incrementar generatedStates
            nuevoG = nodo.g + costoTransición

            SI nuevoG >= mejor costo conocido del sucesor:
                incrementar discardedDominated
                continuar

            SI la clave es nueva y excedería maxRegisteredStates:
                devolver STATE_LIMIT (registered)
            SI insertar excedería maxFrontierSize:
                devolver FRONTIER_LIMIT (frontier)

            nuevoH = heurística(sucesor) o 0
            registrar nuevoG en bestG
            insertar nodo con nuevoG, nuevoH, padre y acción
            actualizar contadores y máximos

        emitir progreso cuando corresponda

    devolver NO_SOLUTION con optimal = false
```

La cancelación y el presupuesto temporal se consultan también antes de confirmar el resultado y en operaciones costosas; se comprueba el tiempo con un reloj monotónico. El tiempo es un límite cooperativo y puede rebasarse ligeramente entre verificaciones, no una garantía de tiempo real estricto. Los presupuestos de cantidad se verifican antes de la operación que los excedería. Alcanzar exactamente el máximo no invalida una meta que puede extraerse sin otra expansión; si se agota OPEN sin truncamiento, el resultado es NO\_SOLUTION. Un nodo meta no se contabiliza como expandido. La verificación de la solución debe detectar errores del motor, no convertirlos en NO\_SOLUTION.

Clave de identificación:

```ts
function stateKey(s: SearchState): string {
  return [
    s.time,
    s.lastPitch,
    s.repetitions,
    s.pitchMask,
    s.durationMask
  ].join(":");
}
```

Si dos caminos alcanzan la misma configuración de estado, sus posibilidades futuras son idénticas bajo las reglas actuales; basta conservar el de menor costo. Usar desempate por orden creciente de inserción y enumerar notas por altura ascendente y duraciones por valor ascendente, después los silencios. Las ejecuciones no interrumpidas con entradas idénticas y el mismo algoritmo son reproducibles; los tiempos y el punto de interrupción temporal pueden variar. Reconstruir la secuencia recorriendo los padres y luego invertir el orden.

### 11.3. Comparación con búsqueda de costo uniforme

- A\*: $f(n)=g(n)+h(n)$.  
- Costo uniforme: $f(n)=g(n)$, equivalente a usar $h(n)=0$.

Ambos pueden compartir el motor, las restricciones, los costos y la representación de estados. Esto permite evaluar el beneficio de la heurística manteniendo el mismo problema.

### 11.4. Espacio de estados y complejidad

$$|S|\leq (T+1)(P+1)({R}_{\max\limits_{}}+1){2}^{P}{2}^{K}$$

$P$ es la cantidad de alturas y $K$ el número de duraciones disponibles, con $T=4QN$ (véase §6.4). Para cuatro compases, ocho alturas y dos repeticiones máximas:

| Resolución | T | K | Cota teórica |
| :---- | ---: | ---: | ---: |
| Antigua (Q=2) | 32 | 3 | $$33\cdot9\cdot3\cdot256\cdot8=1\,824\,768$$ |
| Vigente (Q=8) | 128 | 5 | $$129\cdot9\cdot3\cdot256\cdot32=28\,532\,736$$ |

Es una cota superior; muchos estados no son alcanzables. No representa estados que el programa necesariamente visite ni consumo real de memoria. El espacio de estados es finito y acíclico porque cada acción incrementa $t$ en una duración positiva.

### 11.5. Escalamiento controlado

Para ${R}_{\max\limits_{}}=2$ y $K=3$, los límites superiores calculados son:

| Nivel | Compases | Alturas disponibles | Cota superior de estados |
| :---- | ----: | ----: | ----: |
| A — Core inicial | 1 | 5 | 41 472 |
| B — Core completo | 1 | 8 | 497 664 |
| C — Ampliación | 2 | 8 | 940 032 |
| D — Producto base | 4 | 8 | 1 824 768 |
| E — Estrés posterior opcional | 4 | 15 | 415 236 096 |

Las cifras de esta tabla corresponden a la resolución antigua (Q=2, corchea por tick). Con la resolución vigente (Q=8, fusa por tick), T=128 y K=5, el nivel D (4 compases, 8 alturas) pasa a 28 532 736 (véase §11.4).

Las cifras resultan de la fórmula anterior; no son mediciones. Los niveles A y B pertenecen a E1. Los niveles C y D se habilitan progresivamente en E2/E4; E es una prueba de estrés fuera de alcance obligatorio, no una promesa de que se resolverá dentro de los límites.

Medidas de implementación: min-heap, bestG por clave completa, máscaras compactas, precomputación de alturas y pertenencia armónica, reconstrucción mediante referencias a padres y control de recursos. Evitar recortes arbitrarios de frontera o candidatos. Si se incorporan podas adicionales, demostrar que no eliminan soluciones válidas óptimas (por ejemplo, imposibilidad de cubrir el tiempo restante o de cumplir la diversidad mínima con los eventos disponibles). Registrar y comparar su efecto con una ejecución de referencia.

## 12\. Secuenciador musical

Organiza y representa dos pistas independientes:

- **Melodía monofónica:** una altura sonora a la vez, generada por A\*.  
- **Acompañamiento polifónico:** notas simultáneas que forman los acordes configurados.

```
Compás           1          2          3          4
Acorde           C          Am         F          G
Melodía          ▄ ▀ ▄▄     ▄▄ ▀ ▄     ▀ ▄▄ ▀     ▄ ▀▄▄
Acompañamiento   ████████   ████████   ████████   ████████
```

### 12.1. Conversión a coordenadas gráficas

```ts
// Solo para eventos cuya altura no es null.
const x = event.start * pixelsPerTick;
const y = (maxPitch - event.pitch) * rowHeight;
const width = event.duration * pixelsPerTick;
const height = rowHeight;
```

El eje X representa el tiempo; el eje Y, la altura. Los silencios no tienen rectángulo de altura, pero pueden representarse en una línea auxiliar.

### 12.2. Funcionalidades

| Funcionalidad | Descripción |
| :---- | :---- |
| Selección | Elegir una nota para analizarla. |
| Edición | Cambiar su altura. |
| Redimensionamiento | Modificar su duración. |
| Desplazamiento | Cambiar la posición temporal. |
| Eliminación | Quitar un evento. |
| Playhead | Mostrar la posición actual de reproducción. |
| Zoom | Ampliar o reducir la cuadrícula. |
| Cuantización | Ajustar posiciones a la unidad rítmica. |
| Validación | Informar de modificaciones que violen restricciones. |

### 12.3. Política de edición manual (E3)

La búsqueda conserva todas las restricciones R-01 a R-13. El editor, en cambio, distingue errores estructurales que impiden representar la melodía de incumplimientos musicales que se permiten para experimentar.

| Operación o condición | Comportamiento |
| :---- | :---- |
| Altura fuera de escala o fuera del rango de búsqueda, pero MIDI válido | Permitir y advertir. |
| Nota ajena al acorde | Permitir; explicar su posible función y mostrar el costo, sin declararla incorrecta. |
| Salto mayor al límite o exceso de repetición | Permitir y advertir. |
| Cambio de nota inicial u objetivo | Permitir y advertir. |
| Diversidad inferior al mínimo de alturas o duraciones | Permitir y advertir. |
| Duración entera positiva en ticks, pero no incluida en las figuras de búsqueda | Permitir y advertir, si no cruza límites de compás. |
| Silencios introducidos pese a allowRests=false, o silencios iniciales/finales | Permitir y advertir. |
| Eventos superpuestos en la pista monofónica | Bloquear la edición y explicar el conflicto. |
| Inicio negativo, no entero o fuera de la cuadrícula; duración no positiva o no entera | Bloquear. |
| Altura no entera o fuera de 0..127; intensidad no entera o fuera de 0..127 | Bloquear. |
| Evento que rebasa la duración del proyecto o cruza límite de compás | Bloquear en esta versión. |

Al mover, acortar o eliminar eventos, representar huecos mediante silencios explícitos, separados en los límites de compás; si su duración o posición contradice R-03/R-13 o la configuración, mostrar la advertencia correspondiente. Así el proyecto sigue cubriendo su línea temporal completa y puede reproducirse. No generar ligaduras ni corregir automáticamente la altura del usuario.

### 12.4. Procedencia y revalidación

Mantener el resultado original de búsqueda y una copia editable separada. Cada edición vuelve a calcular las infracciones R-01 a R-13, el desglose de costo usando la función original cuando todos sus términos estén definidos y los análisis didácticos. No confundir un costo recalculado de una secuencia que incumple restricciones con el costo de una solución válida del problema. Mostrar avisos individuales y una bandera de cumplimiento global.

El proyecto distingue `origin: "generated" | "edited"`. Una melodía modificada se etiqueta como editada y no conserva `optimal: true` del original, aunque casualmente tenga el mismo costo o sea válida. Para restaurar la solución certificada, el usuario puede volver a la versión original sin cambios o ejecutar nuevamente el agente.

El editor de E3 permite exploración musical: las advertencias nunca se usan como motivo para bloquear una nota musicalmente representable.

### 12.5. Persistencia de proyectos (E3)

El formato JSON del proyecto será independiente del contrato SearchRequest/SearchResult: tendrá una versión de esquema, configuración musical, resultado original de búsqueda si existe, melodía de trabajo, origen e infracciones calculadas. Al cargar se validarán la estructura, la configuración y los eventos; nunca se certificará como óptima una melodía importada solo por el valor de una bandera del archivo. El usuario podrá guardar y abrir archivos locales, sin base de datos remota. En E1 solo se intercambian solicitudes y resultados JSON por un comando o función de prueba, no se implementa el editor de proyectos.

## 13\. Motor de audio

Se utilizarán muestras individuales de piano, combinadas para reproducir cualquier secuencia generada. No se requieren grabaciones de melodías completas.

### 13.1. Banco de sonidos

Estructura ilustrativa para un banco reducido local:

```
public/
└── samples/
    └── piano/
        ├── manifest.json
        ├── C3.wav
        ├── F3.wav
        ├── A3.wav
        ├── C4.wav
        ├── F4.wav
        ├── A4.wav
        ├── C5.wav
        ├── F5.wav
        ├── A5.wav
        └── LICENSE.txt
```

Los nombres no corresponden necesariamente a la distribución original de Salamander Grand Piano. El manifiesto relacionará cada archivo con su altura MIDI original. Puede seleccionarse la muestra más cercana y ajustar su velocidad:

$$\text{playbackRate}=2^{(p-p_{\text{muestra}})/12}$$

Por ejemplo, una muestra de Do4 reproducida ligeramente más rápido produce Do sostenido4. Los desplazamientos grandes pueden alterar perceptiblemente el timbre.

### 13.2. Arquitectura del audio

```mermaid
flowchart TD
    E[Eventos musicales: altura, inicio, duración, intensidad] --> S[Planificador temporal]
    S --> M[Canal melódico]
    S --> H[Canal armónico]
    M --> MIX[Mezclador principal]
    H --> MIX
    MIX --> A[Salida de audio]
```

&nbsp;

### 13.3. Reproducción mediante Web Audio API

| Interfaz | Función |
| :---- | :---- |
| `AudioContext` | Administrar contexto y reloj de audio. |
| `AudioBuffer` | Almacenar muestras decodificadas. |
| `AudioBufferSourceNode` | Reproducir una muestra. |
| `GainNode` | Controlar volumen y envolvente. |

Programar los eventos usando el reloj `currentTime` y `start()` de Web Audio, en lugar de temporizadores individuales para cada nota.

```ts
function scheduleNote(
  context: AudioContext,
  destination: AudioNode,
  sample: AudioBuffer,
  samplePitch: number,
  event: MusicalEvent,
  bpm: number,
  originTime: number
) {
  if (event.pitch === null) return;
  const secondsPerTick = 30 / bpm;
  const startTime = originTime + event.start * secondsPerTick;
  const duration = event.duration * secondsPerTick;
  const source = context.createBufferSource();
  const gain = context.createGain();
  source.buffer = sample;
  source.playbackRate.value = Math.pow(
    2, (event.pitch - samplePitch) / 12
  );
  const volume = event.velocity / 127;
  const endTime = startTime + duration;
  const attack = Math.min(0.005, duration / 4);
  const release = Math.min(0.05, duration / 4);
  gain.gain.setValueAtTime(0, startTime);
  gain.gain.linearRampToValueAtTime(volume, startTime + attack);
  gain.gain.setValueAtTime(volume, endTime - release);
  gain.gain.linearRampToValueAtTime(0, endTime);
  source.connect(gain);
  gain.connect(destination);
  source.start(startTime);
  source.stop(endTime);
  return source;
}
```

Este fragmento es una base, no un reproductor completo. Se deben precargar y decodificar las muestras, activar el contexto tras una interacción del usuario, mantener referencias a fuentes programadas y asegurar que las muestras cubran la duración necesaria. Usar un origen temporal futuro suficiente para programar los eventos y desconectar los nodos una vez terminados. Ajustar la ganancia de las pistas para evitar saturación al reproducir acordes.

| Control | Comportamiento |
| :---- | :---- |
| Play | Iniciar reproducción. |
| Pause | Detener temporalmente conservando posición. |
| Stop | Detener y regresar al inicio. |
| Loop | Repetir la composición. |
| BPM | Modificar velocidad de reproducción. |
| Volumen general | Controlar mezcla completa. |
| Volumen melódico | Controlar melodía. |
| Volumen armónico | Controlar acordes. |
| Mute | Silenciar una pista. |

Para pocos compases es posible programar toda la secuencia al iniciar. Si cambia el tempo durante la reproducción, cancelar eventos pendientes y reprogramarlos desde la posición musical correspondiente. En pausa, reanudación y cambios de tempo se deberán tratar también las notas que estaban sonando. El playhead visual se sincroniza con el reloj de audio.

## 14\. Motor didáctico de análisis musical

Genera explicaciones a partir de reglas musicales y datos reales del algoritmo. No requiere un modelo generativo de texto externo.

### 14.1. Análisis interválico

$$\Delta p=p_{\text{actual}}-p_{\text{anterior}}$$

El signo indica dirección y el valor absoluto, distancia cromática.

| Semitonos | Intervalo común |
| ----: | :---- |
| 0 | Unísono |
| 1 | Segunda menor |
| 2 | Segunda mayor |
| 3 | Tercera menor |
| 4 | Tercera mayor |
| 5 | Cuarta justa |
| 6 | Tritono |
| 7 | Quinta justa |
| 8 | Sexta menor |
| 9 | Sexta mayor |
| 10 | Séptima menor |
| 11 | Séptima mayor |
| 12 | Octava justa |

El nombre exacto también depende de la escritura de las notas. Seis semitonos pueden ser una cuarta aumentada o quinta disminuida. Esta tabla es una clasificación simplificada por distancia cromática, no un analizador enarmónico completo.

### 14.2. Grados de la escala

| Grado | Nota en Do mayor | Función o denominación |
| :---- | :---- | :---- |
| I | Do | Tónica |
| II | Re | Supertónica |
| III | Mi | Mediante |
| IV | Fa | Subdominante |
| V | Sol | Dominante |
| VI | La | Submediante |
| VII | Si | Sensible |

En la escala menor natural, el séptimo grado está a un tono de la tónica y es subtónica, no sensible.

### 14.3. Función armónica

```ts
interface HarmonicAnalysis {
  pitch: number;
  chordName: string;
  belongsToChord: boolean;
  belongsToScale: boolean;
  scaleDegree: number | null;
  intervalFromChordRoot: number;
  harmonicRole: string;
}
```

Identificar fundamentales, terceras, quintas, séptimas cuando corresponda y notas ajenas al acorde. Distinguir grado tonal de función dentro del acorde.

### 14.4. Tensión y resolución

Ejemplo sobre Do mayor:

```
Do4 ──────── Re4 ──────── Mi4
Estabilidad  Nota de paso  Resolución
```

Re no pertenece a C, pero puede funcionar como nota de paso porque une Do y Mi por movimiento conjunto ascendente. Identificar estas funciones requiere examinar notas anteriores y posteriores y el contexto armónico y temporal.

| Recurso | Regla simplificada de detección |
| :---- | :---- |
| Nota de paso | Une dos notas por movimiento conjunto en la misma dirección. |
| Bordadura | Se aleja por grado conjunto y regresa a la altura original. |
| Movimiento conjunto | Movimiento de segunda dentro de la escala. |
| Salto | Movimiento interválico mayor que una segunda. |
| Repetición | Misma altura en eventos consecutivos. |
| Arpegio | Sucesión de notas de un mismo acorde. |

Estas reglas son interpretaciones contextuales, no afirmaciones absolutas sobre la intención del compositor. Para identificar notas de paso y bordaduras armónicas, comprobar también las notas de apoyo y la pertenencia o no al acorde.

### 14.5. Explicabilidad del algoritmo

```ts
interface CostBreakdown {
  base: number;
  interval: number;
  harmony: number;
  repetition: number;
  rest: number;
  total: number;
}
```

Ejemplo para Mi4 después de Do4 sobre acorde C, con peso interválico 1:

| Campo | Valor |
| :---- | :---- |
| Nota anterior | Do4 |
| Intervalo | Tercera mayor ascendente |
| Distancia | 4 semitonos |
| Función armónica | Tercera de C |
| Costo base | 1 |
| Costo interválico | 4 |
| Costo armónico | 0 |
| Costo de repetición | 0 |
| **Costo de transición** | **5** |

Explicación: Mi es la tercera mayor de C. El salto de cuatro semitonos respeta el límite del ejemplo y no recibe penalización armónica porque Mi pertenece al acorde activo.

Para explicar por qué A\* prefirió un camino completo, registrar también $g$, $h$, $f$ y alternativas realmente evaluadas. El costo local no demuestra por sí solo por qué se seleccionó la solución final. Las detecciones didácticas posteriores no modifican la función de costo original, salvo que se amplíe formalmente el modelo de búsqueda.

## 15\. Comunicación entre la interfaz y el agente

A\* puede consumir recursos suficientes para bloquear la interfaz si corre en el hilo principal. Se utilizará un Web Worker separado.

```ts
const worker = new Worker(
  new URL("./workers/search.worker.ts", import.meta.url),
  { type: "module" }
);
```

&nbsp;

| Mensaje | Dirección | Función |
| :---- | :---- | :---- |
| `START_SEARCH` | Interfaz → Worker | Iniciar búsqueda. |
| `PROGRESS` | Worker → Interfaz | Informar estadísticas parciales. |
| `SEARCH_RESULT` | Worker → Interfaz | Entregar melodía y métricas. |
| `NO_SOLUTION` | Worker → Interfaz | Informar agotamiento del espacio alcanzable. |
| `SEARCH_LIMIT` | Worker → Interfaz | Informar límite alcanzado. |
| `ERROR` | Worker → Interfaz | Informar fallo. |

En E2, enviar SearchRequest y SearchResult serializables; evitar transferir la frontera o todos los padres. Core v0.1 ejecuta el motor sin Worker y comparte su contrato de entrada/salida. Los mensajes de estado transportan el SearchResult correspondiente; no duplican la semántica de la sección 7\. Incluir un identificador de ejecución para descartar resultados de búsquedas anteriores. Se puede cancelar una búsqueda síncrona con `worker.terminate()` y crear otro worker. Un mensaje de cancelación ordinario no se procesa hasta liberar el hilo del worker, salvo que la búsqueda se divida en lotes que cedan el control.

Distinguir **no existe solución** (frontera agotada) de **no se encontró una solución dentro del límite**, cancelación y error con los estados de la sección 7\. Cada mensaje incluirá un requestId, y PROGRESS publicará contadores según progressIntervalMs. Al terminar un Worker para cancelar, el controlador crea un resultado CANCELLED para la solicitud activa, invalida su identificador y conserva como máximo las estadísticas parciales disponibles, nunca inventa métricas finales. La UI no debe reutilizar un resultado obsoleto de una solicitud anterior.

## 16\. Estructura de carpetas del proyecto

```
MelodyPath/
├── public/
│   └── samples/
│       └── piano/
├── src/
│   ├── core/
│   │   ├── music/
│   │   │   ├── notes.ts
│   │   │   ├── scales.ts
│   │   │   ├── chords.ts
│   │   │   ├── intervals.ts
│   │   │   └── rhythm.ts
│   │   ├── search/
│   │   │   ├── astar.ts
│   │   │   ├── uniformCost.ts
│   │   │   ├── heuristic.ts
│   │   │   ├── cost.ts
│   │   │   ├── transitions.ts
│   │   │   ├── constraints.ts
│   │   │   ├── priorityQueue.ts
│   │   │   ├── reconstruct.ts
│   │   │   ├── limits.ts
│   │   │   └── validation.ts
│   │   └── analysis/
│   │       ├── melodicAnalysis.ts
│   │       ├── harmonicAnalysis.ts
│   │       ├── rhythmicAnalysis.ts
│   │       └── explanations.ts
│   ├── audio/
│   │   ├── pianoSampler.ts
│   │   ├── audioEngine.ts
│   │   ├── scheduler.ts
│   │   └── mixer.ts
│   ├── components/
│   │   ├── configuration/
│   │   ├── sequencer/
│   │   ├── transport/
│   │   ├── harmony/
│   │   ├── analysis/
│   │   └── statistics/
│   ├── workers/
│   │   └── search.worker.ts
│   ├── types/
│   │   ├── music.ts
│   │   ├── search.ts
│   │   └── project.ts
│   ├── utils/
│   ├── App.tsx
│   └── main.tsx
├── scripts/
│   └── run-search.ts
├── fixtures/
│   └── core-reference.json
├── tests/
│   ├── music.test.ts
│   ├── transitions.test.ts
│   ├── heuristic.test.ts
│   ├── limits.test.ts
│   ├── validation.test.ts
│   ├── astar.test.ts
│   └── analysis.test.ts
├── docs/
│   ├── requirements.md
│   ├── architecture.md
│   └── algorithm.md
├── package.json
├── README.md
└── vite.config.ts
```

Todos los archivos de `core` deben poder ejecutarse y probarse sin cargar React ni el motor de audio. La estructura representa el producto final; en E1 crear y probar solo los módulos musicales, búsqueda, tipos, comando JSON, fixtures y pruebas pertinentes. Los demás directorios no implican que deban implementarse de inmediato.

## 17\. Métricas de rendimiento

### 17.1. Métricas computacionales

| Métrica | Unidad o definición |
| :---- | :---- |
| Tiempo de ejecución | Milisegundos, desde el inicio de la búsqueda hasta su terminación. |
| Estados generados | Sucesores válidos producidos, incluyendo los dominados; no incluye el estado inicial. |
| Estados expandidos | Nodos vigentes procesados para enumerar acciones; excluye metas y entradas obsoletas. Una expansión interrumpida cuenta desde su inicio. |
| Estados registrados | Claves distintas en bestG, incluido el estado inicial. |
| Acciones inválidas | Candidatos descartados por restricciones. |
| Sucesores dominados | Sucesores válidos que no mejoran bestG. |
| Extracciones obsoletas | Entradas de OPEN cuyo g supera el registrado en bestG. |
| Tamaño máximo de OPEN | Cantidad máxima de entradas físicas en la cola, incluidas las obsoletas. |
| Costo de solución | Unidades de costo; óptimo cuando esté demostrado. |
| Estado de resolución | Resuelto, imposible, limitado, cancelado o error. |

### 17.2. Métricas musicales

| Métrica | Unidad |
| :---- | :---- |
| Compatibilidad armónica | Fracción de notas pertenecientes al acorde activo; multiplicar por 100 para mostrar porcentaje. |
| Variedad melódica | Cantidad de alturas distintas. |
| Variedad rítmica | Cantidad de duraciones distintas en notas. |
| Movimiento interválico | Semitonos acumulados. |
| Intervalo máximo | Semitonos. |
| Cantidad de silencios | Eventos. |
| Densidad melódica | Cantidad de eventos sonoros iniciados por compás; los silencios no cuentan. |
| Duración media de notas | Promedio de ticks por evento sonoro, excluyendo silencios. |
| Cumplimiento de restricciones | Booleano o porcentaje de verificaciones cumplidas. |

La compatibilidad armónica se calculará sobre eventos sonoros, excluyendo silencios. Registrar las mismas definiciones y denominadores en todos los casos.

El protocolo se ejecuta con `npm run benchmark` (`scripts/benchmark.ts`): 1 ejecución de calentamiento y 5 repeticiones medidas por escenario y algoritmo; resultados en `docs/benchmark/benchmark-YYYY-MM-DD.json` y `.csv`, y reporte en `docs/reporte-benchmark.tex` (auditoría H-08 / P1-07). La evaluación auditiva queda como pendiente explícita de E4 (véase el reporte); no se afirma ninguna escucha no realizada.

### 17.3. Comparación experimental

Utilizar exactamente la misma configuración, restricciones, costos, presupuestos, orden de acciones y criterio de desempate; solo cambia la heurística. Medir el motor sin incluir precarga de audio ni renderizado. Registrar ambiente de ejecución, versiones y configuración. Como procedimiento inicial propuesto, repetir cada caso al menos cinco veces después de una ejecución de calentamiento y reportar mediana y rango de tiempo; registrar también estados, costos y terminaciones. Comparar costos óptimos solo cuando ambas ejecuciones terminan SOLVED. Una ejecución limitada se informa como tal, no como fracaso de existencia ni como evidencia de que el otro costo es superior. La calibración auditiva de la sección 9 es independiente de la evaluación de optimalidad.

Ejemplo exclusivamente ilustrativo de un panel de resultados:

| Métrica | A\* | Costo uniforme |
| :---- | ----: | ----: |
| Estados expandidos | 1,250 | 8,400 |
| Costo total | 42 | 42 |

**Estos datos son simulados, no resultados medidos.** Hipótesis: A\* reduce expansiones respecto a costo uniforme manteniendo el mismo costo óptimo. No necesariamente será más rápido en todos los casos, porque calcular la heurística también cuesta tiempo.

## 18\. Escenarios de prueba

| Parámetro | Caso 1 | Caso 2 | Caso 3 |
| :---- | :---- | :---- | :---- |
| Tonalidad | Do mayor | La menor | Sol mayor |
| Progresión | C | Am–F | G–D–Em–C |
| Compases | 1 | 2 | 4 |
| Nota inicial | Do4 | La4 | Sol4 |
| Nota objetivo | Sol4 | Mi4 | Sol4 |
| BPM | 120 | 80 | 120 |
| Salto máximo | 4 | 5 | 7 |
| Duraciones | 1, 2, 4 | 1, 2, 4 | 1, 2, 4 |
| Alturas mínimas | 3 | 4 | 5 |
| Duraciones distintas mínimas | 2 | 2 | 3 |

Escenarios propuestos, no resultados verificados. Caso 1: adoptar íntegramente el ejemplo de la sección 7.5 (120 BPM), rango MIDI 60–72, sin silencios, repeticiones máximas 2, pesos (1,3,2,1). Caso 2: rango MIDI 64–76, sin silencios, repeticiones máximas 2, pesos (1,3,2,1). Caso 3: rango MIDI 67–79, permitir silencios, repeticiones máximas 2, pesos (1,3,2,1). Cada acorde dura ocho ticks, con inicio en el múltiplo de ocho correspondiente. Los casos 2 y 3 corresponden a ampliación, no se exigen para aceptar Core v0.1. Verificar factibilidad durante las pruebas; usar entradas idénticas para ambos algoritmos.

Añadir un escenario A más pequeño para desarrollar el motor: derivar del caso 1 el rango MIDI 60–67 (cinco alturas disponibles en Do mayor), manteniendo la meta y demás parámetros. Probar primero este escenario y después el caso 1 completo.

### Pruebas unitarias indispensables

| Prueba | Resultado esperado |
| :---- | :---- |
| Construcción de Do mayor | Do, Re, Mi, Fa, Sol, La, Si. |
| Intervalo Do4–Sol4 | 7 semitonos. |
| Acorde C | Clases 0, 4 y 7\. |
| Duración de cuatro compases | 32 ticks. |
| Nota fuera de escala | Transición rechazada. |
| Salto superior al límite | Transición rechazada. |
| Exceso de duración | Transición rechazada. |
| Silencio final | Transición rechazada. |
| Nota objetivo inalcanzable en escenario válido | Sin solución. |
| Heurística en estado objetivo | Cero. |
| A\* frente a costo uniforme | Mismo costo óptimo si ambos completan la búsqueda. |
| Reconstrucción | Secuencia que satisface las restricciones. |
| Costo de referencia | A\* y costo uniforme devuelven 10 para 7.5, si completan búsqueda. |
| Configuración inválida | INVALID\_CONFIG para duraciones vacías, pesos negativos, nota inicial fuera de escala o límites inválidos. |
| Caso válido insoluble | NO\_SOLUTION para 7.5 con maxInterval=0 y nota inicial distinta de la meta. |
| Presupuesto de expandir | STATE\_LIMIT con razón expanded al exigir una expansión más de lo permitido. |
| Presupuesto de generar | STATE\_LIMIT con razón generated cuando un sucesor válido adicional excedería el límite. |
| Presupuesto de frontera | FRONTIER\_LIMIT cuando insertar un sucesor mejor excedería el presupuesto. |
| Presupuesto de registro | STATE\_LIMIT con razón registered ante una clave nueva que excedería el límite. |
| Presupuesto de tiempo | TIME\_LIMIT usando un reloj controlable en pruebas; no depender de lo rápida que sea la máquina. |
| Reproducibilidad | Mismo camino y costos bajo configuración y algoritmo idénticos sin truncamiento; no exigir mismo tiempo. |
| Edición manual (E3) | Revalidación, pérdida de certificación y recálculo del análisis. |

Comprobar experimentalmente la admisibilidad en escenarios pequeños: desde cada estado alcanzable, obtener el costo restante exacto mediante costo uniforme y verificar $h(n)\leq {h}^{*}(n)$; si no existe camino a la meta, el costo restante se considera infinito.

Validar también la configuración: tonic y clases de altura enteras 0..11; escala reconocida; minPitch y maxPitch enteros MIDI 0..127 en orden; notas inicial y objetivo enteras dentro del rango y de la escala; BPM finito positivo; compases enteros positivos dentro del alcance de la entrega; lista no vacía de duraciones enteras distintas tomadas de \[1,2,4\]; maxInterval entero no negativo; maxRepetitions entero \>=1; minDistinctPitches y minDistinctDurations enteros positivos no superiores a sus conjuntos disponibles; allowRests booleano; pesos finitos no negativos, con costos acumulables finitos; y progresión de un acorde por compás que cubra toda la línea temporal (start=8\*i, duration=8, raíz y clases de altura válidas y coherentes con la tríada indicada). En E1 exigir bars=1 y no más de ocho alturas disponibles. Validar la estructura del JSON, algoritmo y todos los presupuestos. No confundir el caso válido maxInterval=0 con un error de configuración. Distinguir configuración inválida de escenario válido pero insoluble.

## 19\. Roadmap de desarrollo

### E1 — Core v0.1: fundamentos musicales y búsqueda

- [ ] Inicializar el repositorio, TypeScript y pruebas.  
- [ ] Implementar notas, escalas, acordes, duraciones y el modelo de datos.  
- [ ] Normalizar y validar entradas JSON y límites.  
- [ ] Implementar estado, acciones, restricciones y reconstrucción.  
- [ ] Implementar la función de costo y el desglose por transición.  
- [ ] Implementar min-heap, A\*, heurística y costo uniforme con el mismo motor.  
- [ ] Registrar contadores comunes y estados de terminación.  
- [ ] Exponer una función y un comando headless de entrada/salida JSON.  
- [ ] Probar escenarios de un compás, primero cinco y luego ocho alturas.  
- [ ] Verificar admisibilidad, igualdad del costo óptimo en casos resolubles y los casos inválidos, insolubles y limitados.

**Criterio de salida:** motor probado sin React ni banco de audio. El ejemplo de 7.5 debe alcanzar costo 10 con ambos algoritmos y respetar todas las restricciones.

### E2 — Aplicación musical y reproducción

- [ ] Crear interfaz y panel de configuración.  
- [ ] Integrar Web Worker, progreso y cancelación.  
- [ ] Construir piano roll de solo lectura, estadísticas y pistas de acordes.  
- [ ] Preparar y verificar licencia de muestras de piano.  
- [ ] Implementar sampler, scheduler, transporte, tempo y mezcla de pistas.  
- [ ] Extender escenarios a dos y luego cuatro compases si las pruebas lo permiten.

**Criterio de salida:** configurar, generar, visualizar y escuchar una propuesta con melodía y acompañamiento; distinguir correctamente estados de terminación.

### E3 — Aprendizaje, edición y persistencia

- [ ] Analizar intervalos, grados, acorde activo y posibles recursos melódicos.  
- [ ] Mostrar desglose real de costos, información de búsqueda y explicaciones contextuales.  
- [ ] Implementar edición con bloqueos estructurales y advertencias musicales.  
- [ ] Conservar resultado original separado de la versión editada.  
- [ ] Guardar y cargar proyectos JSON, validando archivos y versión de esquema.

**Criterio de salida:** la aplicación sirve como apoyo didáctico a la escritura musical, no solo como visualizador y reproductor.

### E4 — Evaluación, calibración y reporte académico

- [ ] Ejecutar comparaciones controladas de A\* y costo uniforme con configuración y presupuestos equivalentes.  
- [ ] Aumentar escenarios por niveles de la sección 11 y documentar límites.  
- [ ] Escuchar propuestas, registrar métricas musicales y evaluar perfiles de costo.  
- [ ] Ajustar ponderaciones con evidencia; evaluar densidad solo si es necesario.  
- [ ] Optimizar el motor conservando las garantías de optimalidad.  
- [ ] Recopilar resultados reales y capturas para redactar el reporte en LaTeX.

La generación de múltiples alternativas y exportación MIDI quedan como ampliaciones opcionales. No son requisitos de aceptación de E1 ni del producto base.

## 20\. Alcance definitivo de la primera versión

La expresión «primera versión» distingue el primer entregable técnico (Core v0.1) y el producto académico completo (E1–E4).

| Característica | Core v0.1 (E1) | Producto académico base |
| :---- | :---- | :---- |
| Escalas | Mayor y menor natural. | Iguales. |
| Compás | 4/4. | 4/4. |
| Extensión | Un compás. | De uno a cuatro, escalamiento validado. |
| Rango | Hasta ocho alturas de escala; comenzar con cinco. | Una octava como referencia, rango configurable dentro de límites evaluados. |
| Acordes | Una tríada configurable. | Una tríada por compás. |
| Melodía | Monofónica, eventos JSON. | Monofónica, visualización y edición. |
| Acompañamiento | Datos armónicos para evaluar costos. | Polifónico, reproducible. |
| Duraciones | Subconjuntos de corcheas, negras y blancas. | Iguales. |
| Silencios | Configurables, sin silencios iniciales/finales en búsqueda. | Iguales, edición flexible con avisos. |
| Algoritmos | A\* y costo uniforme. | Iguales. |
| Límites | Configurables, resultados JSON y contadores. | Iguales más progreso y cancelación en UI. |
| Análisis | Validación y desglose de costos. | Interválico, armónico, rítmico y computacional. |
| Audio | No incluido. | Banco local de piano acústico. |
| Persistencia | Entrada y salida JSON; no gestor de proyectos. | Guardar y cargar proyectos JSON. |
| Plataforma | Motor TypeScript ejecutable y comprobable sin navegador. | Aplicación web local de escritorio. |

Futuras versiones opcionales: generación automática de acordes, improvisación en tiempo real, cambios de tonalidad, instrumentos adicionales, tresillos, síncopas más complejas, partituras, exportación MIDI y múltiples soluciones alternativas. No se amplía el alcance obligatorio por incorporar estas posibilidades en la documentación.

## 21\. Inicialización del proyecto

Instalar una versión de Node.js compatible con Vite (consultar requisitos vigentes de la versión elegida). Inicialización propuesta del repositorio que alojará el producto. En E1 Vite/React pueden quedar sin intervención; el código del motor y sus pruebas no deben depender de ellos. Los comandos son ejemplos de diseño, no una instalación ya ejecutada:

```sh
npm create vite@latest melodypath -- --template react-ts
cd melodypath
npm install
npm install -D vitest
npm run dev
```

Para ejecutar pruebas una vez creadas:

```sh
npx vitest run
```

### Primer comando de ejecución del motor

Configurar en package.json un script propio `search` que invoque un ejecutor TypeScript compatible con la versión de Node elegida (por ejemplo, tras instalar la herramienta `tsx` como dependencia de desarrollo) y el archivo scripts/run-search.ts. Contrato propuesto de uso:

```sh
npm run search -- fixtures/core-reference.json
```

El comando deberá leer el JSON de la ruta proporcionada, ejecutar el algoritmo solicitado y escribir únicamente el SearchResult JSON a la salida estándar (mensajes diagnósticos a la salida de errores). El script es parte de la implementación pendiente; todavía no existe. Se podrá cambiar algorithm a uniform\_cost en la solicitud para comparar con A\*.

### Criterios de aceptación de Core v0.1

- [ ] El motor compila y sus pruebas se ejecutan sin cargar React ni audio.  
- [ ] El comando acepta una configuración JSON válida de un compás y emite JSON ajustado a SearchResult.  
- [ ] A\* y costo uniforme resuelven la referencia de 7.5 con costo 10, melodía válida y estadísticas medidas por cada ejecución.  
- [ ] La suma de costos por evento coincide con totalCost y la validación independiente confirma todas las restricciones.  
- [ ] Las pruebas verifican casos inválidos, insolubles, límites de tiempo, generaciones, expansiones, frontera y registro de estados sin confundir los estados de terminación.  
- [ ] La heurística vale cero en metas y no supera el costo restante exacto en los escenarios pequeños evaluados.  
- [ ] Las ejecuciones completas con igual configuración y algoritmo producen el mismo resultado musical y costo, siguiendo el desempate acordado.  
- [ ] Los resultados empíricos se documentan sin presentar ejemplos ilustrativos como mediciones.

La cancelación interactiva, la edición, el audio y la persistencia de proyectos se validan en sus entregas posteriores, no bloquean Core v0.1.

### Documentación técnica de referencia

- [Vite — funcionalidades y Web Workers](https://vite.dev/guide/features)  
- [MDN — Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)  
- [MDN — Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers)  
- [Salamander Grand Piano — banco de sonidos](https://github.com/sfzinstruments/SalamanderGrandPiano)  
- Hart, P. E., Nilsson, N. J. y Raphael, B. (1968). *A Formal Basis for the Heuristic Determination of Minimum Cost Paths*. [DOI: 10.1109/TSSC.1968.300136](https://doi.org/10.1109/TSSC.1968.300136).

Enlaces de referencia conservados de la especificación previa; no se han revisado nuevamente durante esta revisión. Los fragmentos de código son ejemplos de diseño, no un proyecto compilado ni probado.

## 22\. Principio fundamental del desarrollo

- *A encuentra una solución:*\* explora secuencias y minimiza los costos musicales definidos.  
- **El secuenciador permite experimentar:** representa, reproduce y permite modificar las propuestas.  
- **El analizador permite aprender:** explica relaciones musicales y decisiones computacionales.  
- **El músico conserva la decisión creativa:** puede aceptar, modificar o descartar la melodía.

La optimalidad se refiere exclusivamente a la función de costo y restricciones establecidas, no a la belleza de la melodía ni a una regla estética universal.

**Primer entregable definido:** Core v0.1, un motor musical sin interfaz que reciba SearchRequest y devuelva SearchResult en JSON, con A\*, costo uniforme, restricciones, costos, heurística admisible, presupuestos y pruebas. Empezar por un compás. Incorporar interfaz, audio, módulo didáctico y edición solo después de estabilizar el núcleo.

---

**Nota de alcance:** esta versión 1.1 integra la retroalimentación sobre entregas, límites, comportamiento musical, edición y escalamiento sin eliminar los 22 apartados. Conserva la función de costo, la representación de estado y la heurística de la versión 1.0 para Core v0.1. Los fragmentos de código y los ejemplos son especificaciones, no implementación. Los límites y ponderaciones deberán calibrarse, y las referencias técnicas y licencias verificarse cuando se implementen. No incluye un banco de muestras, una aplicación ejecutable ni resultados experimentales medidos.