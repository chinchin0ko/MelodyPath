# MelodyPath — Especificación técnica de desarrollo

**Proyecto:** Asistente inteligente de composición y aprendizaje musical mediante búsqueda heurística de melodías sobre progresiones armónicas configurables.  
**Desarrollador:** Juan Manuel Camacho Gómez  
**Matrícula:** 243704  
**Área:** Fundamentos de Inteligencia Artificial.  
**Estado:** Diseño técnico preliminar; implementación y validación experimental pendientes.

Este documento reúne los 22 apartados del diseño acordado. Las interfaces gráficas interactivas de la explicación se representan mediante diagramas Mermaid, tablas y ejemplos reproducibles. Los valores de configuración, límites y tecnologías son decisiones iniciales de diseño, modificables.

## 1. Objetivo del software

Desarrollar una herramienta de asistencia a la composición musical que permita generar, reproducir, analizar y comprender melodías mediante un agente inteligente basado en A*.

El usuario proporciona una configuración musical inicial y el sistema busca una secuencia de notas, duraciones y silencios que satisfaga las restricciones y minimice una función de costo musical.

Cuatro pilares:

- **Inteligencia artificial:** generación de melodías mediante A*.
- **Composición:** secuenciador musical con edición de notas.
- **Reproducción:** motor de audio con banco de sonidos de piano.
- **Aprendizaje:** análisis interválico, armónico y rítmico, y explicación de las decisiones del agente.

La finalidad es apoyar al compositor, especialmente durante el aprendizaje, la experimentación o el bloqueo creativo. El sistema no sustituye su criterio artístico.

## 2. Stack tecnológico

Se propone una aplicación web ejecutable localmente, para facilitar la interfaz, la reproducción y la demostración académica.

| Tecnología | Aplicación |
|---|---|
| TypeScript | Lenguaje principal y algoritmo A*. |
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

## 3. Arquitectura general

```mermaid
flowchart TD
    UI[Interfaz React y TypeScript] <--> CTRL[Controlador de composición]
    CTRL <--> AI[Motor de IA: A* y costo uniforme]
    AI <--> MODEL[Modelo musical: notas, tiempos, acordes, costos y métricas]
    MODEL --> SEQ[Secuenciador]
    MODEL --> AUDIO[Motor de audio]
    MODEL --> ANALYSIS[Analizador musical]
```

El algoritmo debe ser independiente de React, del banco de sonidos y del reproductor. El controlador administra la configuración y el proyecto; el modelo musical es compartido por los módulos. Esto permite probar y evaluar el motor de búsqueda de forma aislada.

## 4. Requerimientos funcionales

| ID | Requerimiento | Prioridad |
|---|---|---|
| RF-01 | Configurar tonalidad y escala musical. | Alta |
| RF-02 | Seleccionar nota inicial y nota objetivo. | Alta |
| RF-03 | Configurar rango de octavas. | Alta |
| RF-04 | Definir progresión de acordes. | Alta |
| RF-05 | Configurar tempo y cantidad de compases. | Alta |
| RF-06 | Seleccionar figuras rítmicas permitidas. | Alta |
| RF-07 | Configurar restricciones melódicas. | Alta |
| RF-08 | Generar melodías mediante A*. | Alta |
| RF-09 | Generar melodías mediante costo uniforme. | Alta |
| RF-10 | Visualizar notas en piano roll. | Alta |
| RF-11 | Reproducir notas y acordes con sonido de piano. | Alta |
| RF-12 | Analizar relaciones interválicas. | Alta |
| RF-13 | Explicar la función armónica de las notas. | Alta |
| RF-14 | Mostrar costos de las transiciones. | Alta |
| RF-15 | Mostrar estadísticas del algoritmo. | Alta |
| RF-16 | Editar manualmente la melodía generada. | Media |
| RF-17 | Guardar y cargar proyectos. | Media |
| RF-18 | Generar propuestas alternativas. | Media |
| RF-19 | Reproducir en bucle. | Media |
| RF-20 | Exportar MIDI. | Baja |

### Requerimientos no funcionales

| ID | Requerimiento |
|---|---|
| RNF-01 | La interfaz debe permanecer responsiva durante la búsqueda. |
| RNF-02 | La aplicación debe poder funcionar localmente sin servicios externos. |
| RNF-03 | Resultados reproducibles bajo la misma configuración y criterio de desempate. |
| RNF-04 | Explicaciones fundamentadas en reglas musicales y costos reales. |
| RNF-05 | Informar cuando no exista una solución válida. |
| RNF-06 | Permitir cancelar la búsqueda. |
| RNF-07 | Respetar las duraciones y el tempo establecidos. |
| RNF-08 | Motor de búsqueda independiente de la interfaz. |

## 5. Diseño de la interfaz gráfica

La aplicación tendrá una distribución similar a un entorno de producción musical simplificado y orientado al aprendizaje.

```text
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

Cinco áreas: configuración musical, transporte de reproducción, secuenciador, panel didáctico y estadísticas de búsqueda. La maqueta es conceptual, no una interfaz implementada.

## 6. Modelo matemático musical

### 6.1. Representación de alturas

Se emplean números de nota MIDI como representación numérica, sin necesidad de dispositivos MIDI.

| Nota | Do4 | Re4 | Mi4 | Fa4 | Sol4 | La4 | Si4 | Do5 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| MIDI | 60 | 62 | 64 | 65 | 67 | 69 | 71 | 72 |

Clase de altura:

$$pc(p)=p\bmod 12$$

Do4 y Do5 comparten clase de altura, pero son alturas distintas. Frecuencia con La4 = 440 Hz:

$$F(p)=440\cdot 2^{(p-69)/12}$$

### 6.2. Representación de escalas

| Escala | Desplazamientos en semitonos |
|---|---|
| Mayor | 0, 2, 4, 5, 7, 9, 11 |
| Menor natural | 0, 2, 3, 5, 7, 8, 10 |
| Menor armónica | 0, 2, 3, 5, 7, 8, 11 |
| Pentatónica mayor | 0, 2, 4, 7, 9 |
| Pentatónica menor | 0, 3, 5, 7, 10 |

Primera versión: mayor y menor natural.

```typescript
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
|---|---|
| Mayor | 0, 4, 7 |
| Menor | 0, 3, 7 |
| Disminuido | 0, 3, 6 |
| Aumentado | 0, 4, 8 |
| Séptima dominante | 0, 4, 7, 10 |
| Séptima mayor | 0, 4, 7, 11 |
| Séptima menor | 0, 3, 7, 10 |

MVP: tríadas mayores, menores y disminuidas. El acompañamiento lo define el usuario, no el agente A*.

### 6.4. Representación del tiempo musical

La unidad mínima es la corchea (tick).

| Figura | Unidades | Segundos a 120 BPM |
|---|---:|---:|
| Redonda | 8 | 2 |
| Blanca | 4 | 1 |
| Negra | 2 | 0.5 |
| Corchea | 1 | 0.25 |

Para 4/4:

$$T=8N_{\text{compases}}$$

$$\text{segundos por tick}=\frac{60}{2\cdot BPM}=\frac{30}{BPM}$$

Cuatro compases equivalen a 32 ticks y duran $960/BPM$ segundos (8 s a 120 BPM). El tempo modifica la reproducción, pero no el espacio de búsqueda mientras las reglas dependan de unidades musicales.

## 7. Estructuras de datos

### 7.1. Evento musical

```typescript
interface MusicalEvent {
  pitch: number | null;
  start: number;
  duration: number;
  velocity: number;
}
```

`pitch === null` representa un silencio. `start` y `duration` se expresan en ticks.

### 7.2. Acorde del acompañamiento

```typescript
interface Chord {
  name: string;
  root: number;
  pitchClasses: number[];
  start: number;
  duration: number;
}
```

### 7.3. Configuración de búsqueda

```typescript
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

### 7.4. Ejemplo de configuración JSON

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

## 8. Implementación del agente inteligente

### 8.1. Modelo del estado

$$S=(t,p,r,V,D)$$

| Variable | Descripción |
|---|---|
| $t$ | Tiempo musical consumido. |
| $p$ | Última altura sonora utilizada. |
| $r$ | Repeticiones consecutivas de la última altura (incluyendo su primera aparición). |
| $V$ | Conjunto de alturas utilizadas. |
| $D$ | Conjunto de duraciones utilizadas en notas. |

```typescript
interface SearchState {
  time: number;
  lastPitch: number | null;
  repetitions: number;
  pitchMask: number;
  durationMask: number;
}
```

Los conjuntos se representan mediante máscaras de bits: por ejemplo, Do, Mi y Sol activan los índices 0, 2 y 4 de una lista de siete alturas. Los índices corresponden a alturas MIDI concretas, no a clases de altura. Limitar a 30 alturas (y 30 duraciones como máximo) para usar cómodamente las operaciones binarias de JavaScript.

### 8.2. Estado inicial

```typescript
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

```typescript
interface SearchAction {
  pitch: number | null;
  duration: number;
}
```

Con siete alturas y tres duraciones existen hasta 21 acciones de nota y tres de silencio si están habilitados. Se descartan las acciones inválidas.

### 8.4. Restricciones obligatorias

| ID | Restricción |
|---|---|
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
| R-13 | No permitir silencios iniciales ni finales. |

R-05 simplifica el modelo al evitar ligaduras y notas sostenidas entre acordes (un acorde por compás).

Transición de nota:

$$S'=(t+d,q,r',V\cup\{q\},D\cup\{d\})$$

$$r'=\begin{cases}r+1 & q=p\\1 & q\ne p\end{cases}$$

Transición de silencio:

$$S'=(t+d,p,0,V,D)$$

El silencio interrumpe las repeticiones consecutivas, pero conserva la última altura sonora para calcular el siguiente intervalo. Cuando $r=0$, una nueva nota inicia una cuenta de 1 incluso si coincide con $p$.

### 8.5. Estado objetivo

Deben cumplirse simultáneamente:

$$t=T,\quad p=p_{\text{objetivo}},\quad r>0,\quad |V|\ge K_p,\quad |D|\ge K_d$$

La condición $r>0$ garantiza que el evento final no sea un silencio. Alcanzar la nota objetivo antes de finalizar la duración total no es suficiente.

## 9. Función de costo musical

$$c(s,a)=1+\alpha I+\beta H+\gamma R$$

| Variable | Significado |
|---|---|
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

Modelo simplificado de 4/4: primero y tercero se consideran fuertes (ticks 0 y 4 de cada compás).

| Subdivisión | 1 | & | 2 | & | 3 | & | 4 | & |
|---|---|---|---|---|---|---|---|---|
| Acento | Fuerte | Débil | Débil | Débil | Fuerte | Débil | Débil | Débil |

Una nota ajena al acorde no es necesariamente incorrecta; puede funcionar como nota de paso, bordadura u otro recurso legítimo. Se trata de una preferencia configurable.

### 9.3. Ejemplo de evaluación de costos

Do4 → Re4 sobre C, tiempo débil, $\alpha=1$, $\beta=3$, $\gamma=2$:

| Componente | Costo |
|---|---:|
| Base | 1 |
| Intervalo | 2 |
| Armonía | 3 |
| Repetición | 0 |
| **Total** | **6** |

Do4 → Mi4 en las mismas condiciones cuesta 5 (1 + 4 + 0 + 0). A* no elige únicamente por el costo inmediato: considera también el costo acumulado y la heurística. Una repetición consecutiva puede definirse mediante `r > 0 && q === p`.

### 9.4. Costo de silencio

$$c_{\text{silencio}}(d)=1+\delta d$$

$\delta$ es el peso de penalización por duración del silencio.

### 9.5. Costo acumulado

$$g(n)=\sum_{i=1}^{k}c(s_i,a_i)$$

Limitación: el costo base por evento favorece las notas largas y las secuencias con pocos eventos. La variedad mínima ayuda a evitar resultados excesivamente simples. Evaluar experimentalmente y, si es necesario, introducir restricciones de densidad rítmica con los cambios correspondientes al estado.

## 10. Diseño de la heurística

$$h(n)=\max\left(\left\lceil\frac{T-t}{d_{\max}}\right\rceil,K_p-|V|,K_d-|D|,0\right)+\alpha|p_{\text{meta}}-p|$$

| Componente | Interpretación |
|---|---|
| $\lceil(T-t)/d_{\max}\rceil$ | Mínimo de eventos restantes. |
| $K_p-|V|$ | Alturas diferentes pendientes. |
| $K_d-|D|$ | Figuras rítmicas diferentes pendientes. |
| $\alpha|p_{\text{meta}}-p|$ | Costo interválico mínimo hasta la meta. |

Se utiliza el máximo, no la suma, porque un evento puede satisfacer simultáneamente tiempo, altura nueva y duración nueva.

```typescript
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

Cada evento cuesta al menos una unidad y no puede durar más que $d_{\max}$. Una nota añade como máximo una altura y una duración nueva. Por tanto, el máximo de las tres cotas inferiores también es una cota inferior del costo base restante.

La desigualdad triangular garantiza que la distancia directa en semitonos hacia la nota objetivo no supera la suma de movimientos de cualquier secuencia que llegue a ella. Los silencios no eliminan la última altura registrada. Para el estado inicial se usa la nota inicial obligatoria como referencia.

Las penalizaciones armónicas, de repetición y de silencio son no negativas y se omiten en la estimación. Por tanto:

$$h(n)\le h^*(n)$$

La heurística es admisible bajo estas reglas. A* puede encontrar el costo mínimo si la frontera se administra correctamente, se permiten las reaperturas necesarias y la búsqueda termina extrayendo una meta sin haber sido truncada.

## 11. Algoritmo A*

### 11.1. Estructuras internas

```typescript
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

```text
FUNCIÓN A_STAR(configuración):
    validar configuración
    inicializar OPEN y bestG
    crear estado inicial
    calcular h inicial
    establecer g = 0 y f = g + h
    insertar nodo inicial en OPEN
    registrar bestG[inicial] = 0

    MIENTRAS OPEN no esté vacío:
        comprobar límites de ejecución
        extraer nodo con menor f

        SI su costo supera el registrado en bestG:
            continuar

        SI el estado satisface la meta:
            reconstruir melodía
            devolver solución y estadísticas

        generar acciones posibles
        PARA cada acción:
            SI la acción no es válida:
                continuar
            calcular estado sucesor
            nuevoG = nodo.g + costoTransición
            SI nuevoG < mejor costo conocido del sucesor:
                calcular nuevoH
                calcular nuevoF = nuevoG + nuevoH
                registrar nuevoG en bestG
                crear nodo sucesor con padre y acción
                insertar nodo sucesor en OPEN

    devolver "No existe solución"
```

Clave de identificación:

```typescript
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

Si dos caminos alcanzan la misma configuración de estado, sus posibilidades futuras son idénticas bajo las reglas actuales; basta conservar el de menor costo. Definir un criterio de desempate determinista (por ejemplo, orden de inserción). Reconstruir la secuencia recorriendo los padres y luego invertir el orden.

### 11.3. Comparación con búsqueda de costo uniforme

- A*: $f(n)=g(n)+h(n)$.
- Costo uniforme: $f(n)=g(n)$, equivalente a usar $h(n)=0$.

Ambos pueden compartir el motor, las restricciones, los costos y la representación de estados. Esto permite evaluar el beneficio de la heurística manteniendo el mismo problema.

### 11.4. Espacio de estados y complejidad

$$|S|\le(T+1)(P+1)(R_{\max}+1)2^P2^K$$

$P$ es la cantidad de alturas y $K$ el número de duraciones disponibles. Para cuatro compases, ocho alturas, tres duraciones y dos repeticiones máximas:

$$33\cdot9\cdot3\cdot256\cdot8=1\,824\,768$$

Es una cota superior; muchos estados no son alcanzables. Ampliar octavas, duración y variedad puede incrementar sustancialmente la memoria. Empezar con escenarios pequeños y aumentar la complejidad progresivamente.

## 12. Secuenciador musical

Organiza y representa dos pistas independientes:

- **Melodía monofónica:** una altura sonora a la vez, generada por A*.
- **Acompañamiento polifónico:** notas simultáneas que forman los acordes configurados.

```text
Compás           1          2          3          4
Acorde           C          Am         F          G
Melodía          ▄ ▀ ▄▄     ▄▄ ▀ ▄     ▀ ▄▄ ▀     ▄ ▀▄▄
Acompañamiento   ████████   ████████   ████████   ████████
```

### 12.1. Conversión a coordenadas gráficas

```typescript
// Solo para eventos cuya altura no es null.
const x = event.start * pixelsPerTick;
const y = (maxPitch - event.pitch) * rowHeight;
const width = event.duration * pixelsPerTick;
const height = rowHeight;
```

El eje X representa el tiempo; el eje Y, la altura. Los silencios no tienen rectángulo de altura, pero pueden representarse en una línea auxiliar.

### 12.2. Funcionalidades

| Funcionalidad | Descripción |
|---|---|
| Selección | Elegir una nota para analizarla. |
| Edición | Cambiar su altura. |
| Redimensionamiento | Modificar su duración. |
| Desplazamiento | Cambiar la posición temporal. |
| Eliminación | Quitar un evento. |
| Playhead | Mostrar la posición actual de reproducción. |
| Zoom | Ampliar o reducir la cuadrícula. |
| Cuantización | Ajustar posiciones a la unidad rítmica. |
| Validación | Informar de modificaciones que violen restricciones. |

Una melodía editada manualmente debe revalidarse, recalcular sus costos y volver a analizarse. No debe etiquetarse como solución óptima de A* tras la edición.

## 13. Motor de audio

Se utilizarán muestras individuales de piano, combinadas para reproducir cualquier secuencia generada. No se requieren grabaciones de melodías completas.

### 13.1. Banco de sonidos

Estructura ilustrativa para un banco reducido local:

```text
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

### 13.3. Reproducción mediante Web Audio API

| Interfaz | Función |
|---|---|
| `AudioContext` | Administrar contexto y reloj de audio. |
| `AudioBuffer` | Almacenar muestras decodificadas. |
| `AudioBufferSourceNode` | Reproducir una muestra. |
| `GainNode` | Controlar volumen y envolvente. |

Programar los eventos usando el reloj `currentTime` y `start()` de Web Audio, en lugar de temporizadores individuales para cada nota.

```typescript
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
|---|---|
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

## 14. Motor didáctico de análisis musical

Genera explicaciones a partir de reglas musicales y datos reales del algoritmo. No requiere un modelo generativo de texto externo.

### 14.1. Análisis interválico

$$\Delta p=p_{\text{actual}}-p_{\text{anterior}}$$

El signo indica dirección y el valor absoluto, distancia cromática.

| Semitonos | Intervalo común |
|---:|---|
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
|---|---|---|
| I | Do | Tónica |
| II | Re | Supertónica |
| III | Mi | Mediante |
| IV | Fa | Subdominante |
| V | Sol | Dominante |
| VI | La | Submediante |
| VII | Si | Sensible |

En la escala menor natural, el séptimo grado está a un tono de la tónica y es subtónica, no sensible.

### 14.3. Función armónica

```typescript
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

```text
Do4 ──────── Re4 ──────── Mi4
Estabilidad  Nota de paso  Resolución
```

Re no pertenece a C, pero puede funcionar como nota de paso porque une Do y Mi por movimiento conjunto ascendente. Identificar estas funciones requiere examinar notas anteriores y posteriores y el contexto armónico y temporal.

| Recurso | Regla simplificada de detección |
|---|---|
| Nota de paso | Une dos notas por movimiento conjunto en la misma dirección. |
| Bordadura | Se aleja por grado conjunto y regresa a la altura original. |
| Movimiento conjunto | Movimiento de segunda dentro de la escala. |
| Salto | Movimiento interválico mayor que una segunda. |
| Repetición | Misma altura en eventos consecutivos. |
| Arpegio | Sucesión de notas de un mismo acorde. |

Estas reglas son interpretaciones contextuales, no afirmaciones absolutas sobre la intención del compositor. Para identificar notas de paso y bordaduras armónicas, comprobar también las notas de apoyo y la pertenencia o no al acorde.

### 14.5. Explicabilidad del algoritmo

```typescript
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
|---|---|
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

Para explicar por qué A* prefirió un camino completo, registrar también $g$, $h$, $f$ y alternativas realmente evaluadas. El costo local no demuestra por sí solo por qué se seleccionó la solución final. Las detecciones didácticas posteriores no modifican la función de costo original, salvo que se amplíe formalmente el modelo de búsqueda.

## 15. Comunicación entre la interfaz y el agente

A* puede consumir recursos suficientes para bloquear la interfaz si corre en el hilo principal. Se utilizará un Web Worker separado.

```typescript
const worker = new Worker(
  new URL("./workers/search.worker.ts", import.meta.url),
  { type: "module" }
);
```

| Mensaje | Dirección | Función |
|---|---|---|
| `START_SEARCH` | Interfaz → Worker | Iniciar búsqueda. |
| `PROGRESS` | Worker → Interfaz | Informar estadísticas parciales. |
| `SEARCH_RESULT` | Worker → Interfaz | Entregar melodía y métricas. |
| `NO_SOLUTION` | Worker → Interfaz | Informar agotamiento del espacio alcanzable. |
| `SEARCH_LIMIT` | Worker → Interfaz | Informar límite alcanzado. |
| `ERROR` | Worker → Interfaz | Informar fallo. |

Enviar configuraciones y resultados serializables; evitar transferir la frontera o todos los padres. Incluir un identificador de ejecución para descartar resultados de búsquedas anteriores. Se puede cancelar una búsqueda síncrona con `worker.terminate()` y crear otro worker. Un mensaje de cancelación ordinario no se procesa hasta liberar el hilo del worker, salvo que la búsqueda se divida en lotes que cedan el control.

Distinguir **no existe solución** (frontera agotada) de **no se encontró una solución dentro del límite**, cancelación y error. Definir límites configurables de estados o tiempo y no declarar optimalidad cuando una ejecución se interrumpe antes de completar su criterio de parada.

## 16. Estructura de carpetas del proyecto

```text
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
│   │   │   └── reconstruct.ts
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
├── tests/
│   ├── music.test.ts
│   ├── transitions.test.ts
│   ├── heuristic.test.ts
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

Todos los archivos de `core` deben poder ejecutarse y probarse sin cargar React ni el motor de audio.

## 17. Métricas de rendimiento

### 17.1. Métricas computacionales

| Métrica | Unidad o definición |
|---|---|
| Tiempo de ejecución | Milisegundos, desde el inicio de la búsqueda hasta su terminación. |
| Estados generados | Cantidad de sucesores producidos; fijar una definición común para ambos algoritmos. |
| Estados expandidos | Cantidad de nodos procesados para generar sucesores. |
| Estados descartados | Cantidad; distinguir inválidos, dominados y entradas obsoletas si se desea. |
| Tamaño máximo de OPEN | Cantidad máxima de entradas en la cola. |
| Costo de solución | Unidades de costo; óptimo cuando esté demostrado. |
| Estado de resolución | Resuelto, imposible, limitado, cancelado o error. |

### 17.2. Métricas musicales

| Métrica | Unidad |
|---|---|
| Compatibilidad armónica | Porcentaje de notas pertenecientes al acorde activo. |
| Variedad melódica | Cantidad de alturas distintas. |
| Variedad rítmica | Cantidad de duraciones distintas en notas. |
| Movimiento interválico | Semitonos acumulados. |
| Intervalo máximo | Semitonos. |
| Cantidad de silencios | Eventos. |
| Densidad melódica | Notas por compás. |
| Cumplimiento de restricciones | Booleano o porcentaje de verificaciones cumplidas. |

La compatibilidad armónica se calculará sobre eventos sonoros, excluyendo silencios. Registrar las mismas definiciones y denominadores en todos los casos.

### 17.3. Comparación experimental

Utilizar exactamente la misma configuración, restricciones, costos y criterio de desempate. Medir el motor sin incluir precarga de audio ni renderizado. Repetir las mediciones de tiempo para reducir variabilidad.

Ejemplo exclusivamente ilustrativo de un panel de resultados:

| Métrica | A* | Costo uniforme |
|---|---:|---:|
| Estados expandidos | 1,250 | 8,400 |
| Costo total | 42 | 42 |

**Estos datos son simulados, no resultados medidos.** Hipótesis: A* reduce expansiones respecto a costo uniforme manteniendo el mismo costo óptimo. No necesariamente será más rápido en todos los casos, porque calcular la heurística también cuesta tiempo.

## 18. Escenarios de prueba

| Parámetro | Caso 1 | Caso 2 | Caso 3 |
|---|---|---|---|
| Tonalidad | Do mayor | La menor | Sol mayor |
| Progresión | C | Am–F | G–D–Em–C |
| Compases | 1 | 2 | 4 |
| Nota inicial | Do4 | La4 | Sol4 |
| Nota objetivo | Sol4 | Mi4 | Sol4 |
| BPM | 100 | 80 | 120 |
| Salto máximo | 4 | 5 | 7 |
| Duraciones | 1, 2, 4 | 1, 2, 4 | 1, 2, 4 |
| Alturas mínimas | 3 | 4 | 5 |
| Duraciones distintas mínimas | 2 | 2 | 3 |

Escenarios propuestos, no resultados verificados. Completar rangos, límites de repetición, permiso de silencios y ponderaciones antes de ejecutarlos; utilizar los mismos valores para ambos algoritmos en cada comparación.

### Pruebas unitarias indispensables

| Prueba | Resultado esperado |
|---|---|
| Construcción de Do mayor | Do, Re, Mi, Fa, Sol, La, Si. |
| Intervalo Do4–Sol4 | 7 semitonos. |
| Acorde C | Clases 0, 4 y 7. |
| Duración de cuatro compases | 32 ticks. |
| Nota fuera de escala | Transición rechazada. |
| Salto superior al límite | Transición rechazada. |
| Exceso de duración | Transición rechazada. |
| Silencio final | Transición rechazada. |
| Nota objetivo inalcanzable en escenario válido | Sin solución. |
| Heurística en estado objetivo | Cero. |
| A* frente a costo uniforme | Mismo costo óptimo si ambos completan la búsqueda. |
| Reconstrucción | Secuencia que satisface las restricciones. |
| Edición manual | Revalidación y recálculo del análisis. |

Comprobar experimentalmente la admisibilidad en escenarios pequeños: desde cada estado alcanzable, obtener el costo restante exacto mediante costo uniforme y verificar $h(n)\le h^*(n)$; si no existe camino a la meta, el costo restante se considera infinito.

Validar también la configuración: notas inicial y objetivo dentro del rango y de la escala, BPM positivo, duración y compases enteros positivos, pesos finitos no negativos, lista no vacía de duraciones positivas, diversidad mínima no superior a los conjuntos disponibles y progresión de un acorde por compás que cubra toda la línea temporal. Distinguir configuración inválida de escenario válido pero insoluble.

## 19. Roadmap de desarrollo

### Fase 1 — Fundamentos musicales

- [ ] Inicializar repositorio y entorno.
- [ ] Implementar tipos de datos musicales.
- [ ] Implementar escalas, acordes, notas, intervalos y duraciones.
- [ ] Realizar pruebas unitarias.

### Fase 2 — Inteligencia artificial

- [ ] Implementar representación de estados.
- [ ] Implementar restricciones y transiciones.
- [ ] Implementar función de costo.
- [ ] Implementar cola de prioridad y A*.
- [ ] Implementar heurística y costo uniforme.
- [ ] Verificar optimalidad en casos pequeños.

### Fase 3 — Interfaz y secuenciador

- [ ] Crear panel de configuración.
- [ ] Implementar Web Worker.
- [ ] Construir piano roll.
- [ ] Representar progresiones armónicas.

### Fase 4 — Motor de audio

- [ ] Preparar banco de muestras y licencias.
- [ ] Implementar sampler.
- [ ] Implementar planificador temporal.
- [ ] Implementar reproducción y mezcla.

### Fase 5 — Módulo educativo

- [ ] Analizar intervalos y grados.
- [ ] Analizar compatibilidad armónica.
- [ ] Detectar recursos melódicos.
- [ ] Mostrar desglose de costos.

### Fase 6 — Evaluación y reporte

- [ ] Ejecutar escenarios de prueba.
- [ ] Comparar A* con costo uniforme.
- [ ] Recopilar métricas y capturas.
- [ ] Redactar reporte en LaTeX.

## 20. Alcance definitivo de la primera versión

| Característica | Alcance inicial |
|---|---|
| Escalas | Mayor y menor natural. |
| Compás | 4/4. |
| Extensión | 1 a 4 compases. |
| Rango | Una octava inicialmente. |
| Acordes | Tríadas, un acorde por compás. |
| Melodía | Monofónica. |
| Acompañamiento | Polifónico. |
| Duraciones | Corcheas, negras y blancas. |
| Instrumento | Piano acústico. |
| Algoritmos | A* y costo uniforme. |
| Análisis | Interválico, armónico, rítmico y computacional. |
| Persistencia | Archivos JSON. |
| Plataforma | Navegador web de escritorio. |

Futuras versiones: generación automática de acordes, improvisación en tiempo real, cambios de tonalidad, múltiples instrumentos, tresillos, síncopas más complejas y exportación de partituras. La exportación MIDI y la generación de varias soluciones alternativas son ampliaciones opcionales, no requisitos indispensables para demostrar A*.

## 21. Inicialización del proyecto

Instalar una versión de Node.js compatible con Vite (consultar requisitos vigentes de la versión elegida). Inicialización propuesta:

```bash
npm create vite@latest melodypath -- --template react-ts
cd melodypath
npm install
npm install -D vitest
npm run dev
```

Para ejecutar pruebas una vez creadas:

```bash
npx vitest run
```

### Documentación técnica de referencia

- [Vite — funcionalidades y Web Workers](https://vite.dev/guide/features)
- [MDN — Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
- [MDN — Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers)
- [Salamander Grand Piano — banco de sonidos](https://github.com/sfzinstruments/SalamanderGrandPiano)
- Hart, P. E., Nilsson, N. J. y Raphael, B. (1968). *A Formal Basis for the Heuristic Determination of Minimum Cost Paths*. [DOI: 10.1109/TSSC.1968.300136](https://doi.org/10.1109/TSSC.1968.300136).

Enlaces de referencia conservados de la especificación previa; no se han revisado nuevamente durante esta conversión. Los fragmentos de código son ejemplos de diseño, no un proyecto compilado ni probado.

## 22. Principio fundamental del desarrollo

- **A* encuentra una solución:** explora secuencias y minimiza los costos musicales definidos.
- **El secuenciador permite experimentar:** representa, reproduce y permite modificar las propuestas.
- **El analizador permite aprender:** explica relaciones musicales y decisiones computacionales.
- **El músico conserva la decisión creativa:** puede aceptar, modificar o descartar la melodía.

La optimalidad se refiere exclusivamente a la función de costo y restricciones establecidas, no a la belleza de la melodía ni a una regla estética universal.

**Primer entregable recomendado:** implementar el motor musical y A* sin interfaz gráfica, de modo que reciban una configuración y devuelvan una melodía válida en JSON con su costo y estadísticas. Solo después incorporar el secuenciador, el reproductor y el módulo didáctico.

---

**Nota de alcance:** este archivo documenta los 22 puntos de la especificación técnica anterior. Los simuladores, diagramas y controles interactivos se sustituyeron por representaciones estáticas; se conservan las fórmulas, tablas, estructuras, fragmentos de código y plan de implementación. Se añadieron aclaraciones puntuales para evitar ambigüedades sobre silencios, repeticiones, grados de la escala menor, validación de entradas y programación de audio. Las ponderaciones y decisiones de arquitectura son propuestas pendientes de validación. No se incluye un banco de muestras ni una aplicación ejecutable.
