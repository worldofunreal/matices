# Validación

Nada de la metodología se da por cierto hasta probarlo. Este documento dice qué se va a probar, cómo y qué cuenta como éxito. Los criterios se fijan **antes** de cada prueba, no después de ver los resultados.

## Hipótesis

| # | Hipótesis | Cómo se prueba |
| --- | --- | --- |
| H1 | Las medidas del juego tienen que ver con lo que mide su tamizaje | Se comparan con los resultados del cuestionario de los mismos alumnos |
| H2 | Algunos alumnos que salieron bien en el cuestionario muestran señales en el juego, y un especialista confirma que necesitaban atención más seguido de lo que daría el azar | El especialista entrevista, sin saber qué mostró el juego, a alumnos con y sin señales |
| H3 | Las señales se repiten si el mismo alumno vuelve a jugar | Una parte juega otra vez semanas después |
| H4 | Saber o no saber jugar no cambia las medidas, una vez descontada la habilidad | Se compara a quien juega mucho con quien no juega nunca |
| H5 | Jugar en broma o para el público baja con el tiempo y se detecta | Se mira cómo cambian los indicadores de validez a lo largo de la sesión |
| H6 | Ningún alumno adivina qué se mide | Al final se les pregunta de qué creen que trataba el juego |

## Fases

| Fase | Qué se hace | Para pasar a la siguiente |
| --- | --- | --- |
| 0. Revisión de expertos | CESMA y Psicopedagogía revisan que cada conducta tenga sentido para lo que se supone que mide | Que cada medida tenga al menos tres indicadores aprobados |
| 1. Prueba de la experiencia | Pocos alumnos juegan una sesión de una hora: la historia de seis días (de 46 a 67 minutos según cómo juegue cada quien, estimado con `npm run tiempo`) y, si queda tiempo, los días libres (`diseno.md`). La partida se guarda: quien no termine la sigue en la misma computadora. Se mide si lo entienden sin ayuda, si se quedan y dónde se atoran. Después de la sesión, la IA escribe el reporte de cada niño con las reglas de `metodologia.md`, y se revisa con los especialistas | Una vuelta sin nada importante que corregir |
| 2. Piloto contra el tamizaje | Un grupo de secundaria juega; se compara con su cuestionario (H1, H2, H4, H5, H6) | Criterio de éxito fijado antes de empezar |
| 3. Repetición | Parte del grupo vuelve a jugar (H3) | Que las señales se mantengan |

## Qué se necesita de ellos

- El instrumento del tamizaje y qué mide cada parte.
- Que los resultados del cuestionario de los alumnos del piloto se puedan comparar con el juego por código, sin nombres. El enlace entre código y alumno lo guarda la institución, no el juego: el código de cada alumno aparece en Opciones → Mi código, y el docente lo anota junto a su nombre. Empezar de nuevo crea otro código, que también se anota. El servidor guarda cada evento cifrado y no registra direcciones IP; en el tablero, el perfil de cada código tiene "Borrar sus datos" para cuando la familia lo pide a la escuela o termina el convenio.
- Un especialista para las entrevistas de H2.
- Un reporte de un adulto por alumno, con el instrumento que usa la coordinación y cómo se llena. Es indispensable, porque el juego solo tiene el reporte del niño (`metodologia.md`).

## Lo que se reporta

Todo, salga bien o mal. Una medida que no aporta se quita o se rediseña; la que funciona se amplía. Así la metodología mejora con cada prueba.
