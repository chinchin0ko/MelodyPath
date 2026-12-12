# MelodyPath — Evaluación auditiva (E4): protocolo y hoja de escucha

> **Estado: pendiente de escucha.** Este documento prepara el protocolo y
> la hoja de registro; **no contiene resultados de escucha**. La escucha
> la hace Juan (humano) y su registro queda pendiente hasta que complete
> la hoja de la sección 5. Ninguna valoración de este documento debe
> citarse como si la escucha ya hubiera ocurrido.

## 1. Propósito y principio

Valorar musicalmente las melodías que genera MelodyPath y, si hace falta,
calibrar los pesos del modelo de costo a partir de lo escuchado.

Principio rector: **el costo mínimo no es calidad artística**. El costo es
una función definida por el modelo (intervalo, armonía, repetición,
silencio, con los pesos que elija la configuración); que A* y costo
uniforme encuentren el mínimo de esa función —verificado en el benchmark
de `docs/reporte-benchmark.tex`— no dice que la melodía suene bien, sea
interesante o cierre con naturalidad. Esta evaluación es el juicio
humano que el benchmark computacional no puede sustituir, y sus
conclusiones se reportan separadas de los tiempos, expansiones y costos.

## 2. Preparación

- Oyente: Juan. Fecha, hora y equipo (audífonos/altavoces): se anotan en
  la hoja al escuchar, no antes.
- Versión escuchada: anotar el commit o la versión de la aplicación
  (`package.json`) con la que se genera cada melodía.
- Mismo volumen y mismo tempo (120 BPM salvo que se anote otro) para
  todas las escuchas de una sesión; bucle activado si ayuda a comparar.
- Escuchar cada melodía completa al menos dos veces antes de puntuar:
  la primera sin mirar el piano roll ni el costo, la segunda ya con el
  análisis a la vista.
- Al comparar alternativas de una misma configuración, escucharlas en
  orden mezclado (sin saber cuál es la de menor costo) y anotar el orden
  real de escucha; revelar los costos solo después de puntuar.
- Guardar el proyecto JSON de cada configuración escuchada (pestaña
  Proyecto) para que la escucha sea reproducible; anotar el nombre del
  archivo en la hoja. Si una configuración no resuelve o termina por
  límite, se registra ese estado y no se puntúa ninguna melodía.

## 3. Escenarios y perfiles a escuchar

Configuraciones concretas; si al escuchar se cambia algo, se anota la
configuración exacta usada en la hoja (la tabla es el plan, no el
registro).

| # | Escenario | Configuración | Qué escuchar en especial |
| --- | --- | --- | --- |
| A | Referencia, 1 compás | Do mayor, acorde C, Do4 → Sol4, figuras [corchea, negra, blanca], sin silencios, pesos base (intervalo 1, armonía 3, repetición 2, silencio 1). Es la referencia de costo 10. | ¿Una melodía de 3 notas suena a frase o a ejercicio? Densidad percibida, si el salto final se siente como llegada o como corte, interés con tan pocas notas. |
| B | Referencia, 4 compases | Progresión C–Am–F–G, Do4 → Sol4, silencios permitidos, salto máximo 7, pesos base. Es el escenario de costo 25 del benchmark. | Compatibilidad armónica compás a compás (¿las notas «encajan» con cada acorde?), uso de los silencios (¿respiran o interrumpen?), contorno general y sensación de cierre en el último compás. |
| C | Con silencios, 1 compás | Como A, con silencios permitidos. | Si el óptimo usa o no silencios y si eso se nota; comparación directa con A: ¿la versión con silencios disponibles suena más o menos musical? |
| D | Alternativas | Configuración B, propuestas alternativas 1–3 (RF-18), escuchadas sin saber su orden de costo. | Si la de menor costo es también la preferida al oído; qué cambia entre alternativas (densidad, variedad, cierre) y si alguna de mayor costo suena mejor. Es la comprobación directa de que costo ≠ calidad. |
| E1 | Perfil armónico | Como B, peso de armonía 10 (resto base). | Si reforzar la armonía mejora el encaje con la progresión o vuelve la melodía predecible/aburrida. |
| E2 | Perfil melódico suave | Como B, peso de intervalo 5 (resto base). | Si penalizar los saltos da una línea más cantable o más plana; variedad de alturas resultante. |
| E3 | Perfil antirrepetición | Como B, peso de repetición 10 (resto base). | Si evitar repeticiones aumenta el interés o quita un posible motivo reconocible. |
| E4 | Perfil con silencios baratos | Como B, peso de silencio 0 (resto base). | Densidad resultante: ¿más silencios dan fraseo o sensación de vacío? |

Los pesos admitidos van de 0 a 100 en pasos de 0.5; los perfiles E1–E4
cambian un solo peso respecto a la base para poder atribuir lo escuchado
a ese cambio (calibración de un factor cada vez).

## 4. Criterios de valoración

Puntuar cada melodía de 1 a 5 en cada criterio (1 = muy pobre,
3 = aceptable, 5 = muy logrado) y añadir una observación libre. La
puntuación sin observación vale poco: anotar siempre el porqué en una
frase.

- **Densidad:** ¿la cantidad de notas por compás se siente escasa,
  adecuada o saturada para el tempo?
- **Variedad:** ¿hay variedad de alturas y duraciones, o suena monótona /
  errática?
- **Compatibilidad armónica:** ¿las notas encajan con el acorde activo o
  hay choques que se perciben como errores (distinguir tensión buscada de
  nota fuera de lugar)?
- **Interés melódico:** contorno, dirección, si hay un gesto o motivo que
  se recuerde al terminar; ¿invita a escucharla otra vez?
- **Ritmo y fraseo:** uso de silencios y duraciones; ¿respira como una
  frase o suena a rejilla mecánica?
- **Cierre:** ¿la llegada a la nota objetivo se siente como final, como
  corte o como pregunta abierta?
- **Impresión general:** valoración global, independiente de la suma de
  los criterios anteriores.

## 5. Hoja de registro (por completar en la escucha)

- Oyente: Juan · Fecha y hora: ______ · Equipo: ______
- Versión/commit de la aplicación: ______ · Tempo y volumen: ______

| # | Proyecto JSON | Costo (tras puntuar) | Densidad | Variedad | Armonía | Interés | Fraseo | Cierre | General | Observaciones |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| A |  |  |  |  |  |  |  |  |  |  |
| B |  |  |  |  |  |  |  |  |  |  |
| C |  |  |  |  |  |  |  |  |  |  |
| D1 |  |  |  |  |  |  |  |  |  |  |
| D2 |  |  |  |  |  |  |  |  |  |  |
| D3 |  |  |  |  |  |  |  |  |  |  |
| E1 |  |  |  |  |  |  |  |  |  |  |
| E2 |  |  |  |  |  |  |  |  |  |  |
| E3 |  |  |  |  |  |  |  |  |  |  |
| E4 |  |  |  |  |  |  |  |  |  |  |

Observaciones libres y calibración propuesta (qué peso cambiaría, en qué
dirección y por qué; una sola variable cada vez, regenerar y volver a
escuchar antes de dar el cambio por bueno):

- ______
- ______

## 6. Limitaciones

- **Un solo oyente, y es el autor del proyecto:** sesgo de autoría y de
  expectativa; no es una evaluación ciega ni con público. Las
  alternativas se mezclan, pero quien escucha conoce el modelo.
- **Muestra pequeña y homogénea:** 1–4 compases, Do mayor y una
  progresión; lo observado no se generaliza a otras tonalidades, modos o
  longitudes sin escucharlas.
- **Timbre fijo:** piano muestreado (Salamander) sin pedal ni dinámica
  interpretada; parte de la impresión puede venir del timbre y no de la
  melodía.
- **El modelo de costo es una elección, no una verdad musical:** los
  pesos base (1, 3, 2, 1) son valores de partida; calibrarlos con esta
  escucha los ajusta al gusto de un oyente, no los convierte en
  universales.
- **Efectos de orden y fatiga:** escuchar muchas variantes seguidas
  cambia la percepción; si la sesión se alarga, partirla y anotarlo.
- Sin comparación con melodías humanas de referencia, «suena bien» es
  una valoración absoluta del oyente, no relativa a un repertorio.

## 7. Cierre de E4

E4 se considera completada cuando la hoja de la sección 5 esté rellena
con la escucha real de Juan (fecha, equipo, puntuaciones y
observaciones) y, si se propone calibración, quede registrada con su
antes/después. Hasta entonces, el estado correcto en README y en el
reporte de benchmark es «evaluación auditiva pendiente», sin resultados
inventados.
