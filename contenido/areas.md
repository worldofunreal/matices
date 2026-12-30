# Marco clínico

El juego observa 15 áreas agrupadas en cuatro familias, alineadas con instrumentos que el psicólogo ya conoce. Toma sus áreas y formatos; no copia sus preguntas, láminas ni manuales.

## Áreas que observa

| Familia | Área | Id en el contenido | Qué se observa en el juego | Referencia |
| --- | --- | --- | --- | --- |
| Negligencia | Necesidades físicas | `necesidades_fisicas` | En escenas de hambre o de lastimarse: si va con alguien, con quién, o si lo resuelve solo | MNBS-CR; escala de Dubowitz |
| Negligencia | Apoyo emocional | `apoyo_emocional` | Cuando se lastima o algo sale mal: si busca a alguien y a quién | MNBS-CR; escala de Dubowitz |
| Negligencia | Supervisión | `supervision` | Quién está en casa de noche y quién cuida de él | MNBS-CR; escala de Dubowitz |
| Negligencia | Escuela y aprendizaje | `escuela_aprendizaje` | Si hace la tarea, cuándo, y si pide ayuda con ella | MNBS-CR (área cognitiva) |
| SDQ | Síntomas emocionales | `sintomas_emocionales` | Qué piensa el personaje antes de dormir, el nudo en la panza (`D2-parque`), con qué cara sale en la foto (`D6-foto`) y la emoción que lleva cada opción (`emocion`). Pendiente de revisión con los psicólogos | SDQ, CBCL (internalizante); PHQ-A (ánimo) |
| SDQ | Conducta | `conducta` | Qué hace ante un límite de un adulto: acepta, no está de acuerdo, pospone o se retira, y si después hace lo que dijo. Qué hace con lo que dejó pendiente después del recordatorio, y con lo que rompió | SDQ, CBCL (externalizante); EAN (afrontamiento) |
| SDQ | Compañeros | `companeros` | Recreos y kermés: a quién se acerca, si acompaña a quien se traba o se cae, qué hace cuando le gritan y cuando se disculpan | SDQ |
| SDQ | Prosocial | `prosocial` | Si el personaje ayuda, comparte o consuela | SDQ |
| SDQ | Atención durante el juego | `atencion` | Ritmo de juego y pausas. Solo para saber cuánto pesan las demás respuestas. No es un indicador clínico | SDQ (hiperactividad), sin uso diagnóstico |
| Vínculo | Representación de los adultos | `representacion_adultos` | A quién pone en la casa y qué tan cerca, y a quién busca cuando necesita algo | SSAP: seguridad, inseguridad, evitación defensiva, desorganización |
| Vínculo | Pedir ayuda | `pedir_ayuda` | Cuántas veces y a quién busca el niño en las escenas | SSAP; observación en juego terapéutico |
| Vínculo | Cuidar de más | `cuidar_de_mas` | Si se hace cargo de alguien de la familia antes que pedir ayuda para sí mismo | Parentificación (entrevista clínica) |
| Vínculo | Límites | `limites` | Qué hace cuando alguien cruza un límite suyo: lo dice, calla, se retira o pide ayuda | Entrevista clínica; por definir con los psicólogos |
| Maltrato | Abuso emocional | `abuso_emocional` | Cuando el padre critica, humilla o chantajea: si el niño lo nombra, a quién busca o si se cierra | Entrevista clínica; por definir con los psicólogos |
| Vínculo | A quién culpa | `a_quien_culpa` | Cuando algo se rompe: dice que fue él, nombra a otro o calla, y si después se acerca por su cuenta a decirlo | Atribución de culpa (entrevista clínica) |

## Qué trabaja la historia del piloto

El eje es reconocer lo que se siente y hacerse responsable de lo que se hace. Al niño no se le explica: lo vive, y el registro dice cómo. La historia completa está en `docs/diseno.md`.

| Qué trabaja | Dónde | Qué se observa | Base |
| --- | --- | --- | --- |
| Ponerle nombre a lo que siente | El examen (`X01`), el nudo en la panza (`D2-parque`), el ensayo (`D4-ensayo`), cada noche | Qué emoción elige, cuál se repite y cuándo la esquiva | Las emociones se sienten en el cuerpo (Nummenmaa et al., 2014) y nombrarlas baja la reacción (Lieberman et al., 2007, con adultos) |
| Responder por lo que hizo | Ramiro, el vitrolero (de `D1-tienda` a `D6-chuy`), y Nico, a quien le echan la culpa | Si lo dice, a quién, qué día, y si nombra a otro | La culpa lleva a confesar y reparar; la vergüenza, a esconderse (Tangney et al., 2007) |
| Reparar | Ayudarle a don Chuy; los tenis, el sartén y los trastes | Si lo hace por su cuenta, después del recordatorio o nunca | EAN: afrontamiento centrado en el problema |
| Recibir una disculpa | Valeria le grita (`D4-ensayo`) y lo reconoce (`D4-parque`) | Qué hace con el coraje, y si dice que todavía lo trae | SDQ (compañeros) |
| Separar lo que hizo de lo que le hicieron | Las palabras de papá (`E2-02`, `D4-firma-papa`) y las de mamá (`D5-mama`) | Si lo dice, se retira o calla; qué hace con su letrero (`E2-04`); si algo cambia al día siguiente | Entrevista clínica; por definir con los psicólogos |
| Decir lo que nadie dice | El cuento sin final (`D3-cuentera`) y la cena callada (`D3-cena`) | Cómo cree que acaba: alguien lo dice, va por ayuda, se arregla solo o todos callan | Historia incompleta que el niño termina, como en el SSAP |
| Buscar a quien lo apoye | La orientadora (`O01`, `D5-orientadora`), Leo y Sam | A quién va sin que nadie lo mande, y a qué adulto nombra como seguro | SSAP; observación en juego terapéutico |
| Tomar un riesgo | Los globos (`D5-lucia`) | Cuánto sopla, y si cambia después de que uno truena | BART y BART-Y (Lejuez et al., 2002 y 2007) |
| Cuidarse sin cargar de más | Uno o dos platos (`D2-desayuno`, `D3-desayuno`), el regreso con mamá (`D6-camino`) | Si come, y si atiende a mamá antes que a sí mismo | MNBS-CR; parentificación |

Fuentes: [Lejuez et al., 2002](https://researchconnect.stonybrook.edu/en/publications/evaluation-of-a-behavioral-measure-of-risk-taking-the-balloon-ana/) · [Lejuez et al., 2007](https://researchconnect.stonybrook.edu/en/publications/reliability-and-validity-of-the-youth-version-of-the-balloon-anal/) · [Lieberman et al., 2007](https://pubmed.ncbi.nlm.nih.gov/17576282/) · [Nummenmaa et al., 2014](https://pubmed.ncbi.nlm.nih.gov/24379370/) · [Tangney et al., 2007](https://pmc.ncbi.nlm.nih.gov/articles/PMC3083636/) · [Hillman et al., 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7096589/)

## De dónde sale cada mecánica

| Mecánica | Herramienta de origen | Qué se toma | Qué no se toma |
| --- | --- | --- | --- |
| Escena de la historia | Observación en juego terapéutico; observación de conducta ante límites | Qué hace el niño en el mundo, qué contesta a un adulto y si después hace lo que dijo | Nada |
| Dibujo libre | Figura humana (Koppitz), familia (Corman), familia kinética | El proceso: orden, borrado, tiempo | La interpretación, que hace el psicólogo |
| Exploración libre | Observación en juego terapéutico | Qué evita, qué repite, cómo trata a figuras de autoridad | Nada |

## Por qué el juego está diseñado como está

| Decisión de diseño | Razón clínica |
| --- | --- |
| Casi nunca se le pregunta | Un niño interrumpido con preguntas contesta para quitárselas de encima, o deja de jugar. Solo pregunta un adulto del mundo cuando el niño repite algo, y espera la respuesta |
| Se registra lo que hace, no solo lo que dice | Lo que dice ("No lo vuelvo a hacer") comparado con lo que hace después dice más que cualquiera de los dos solo |
| Los adultos reaccionan siempre igual | Si el castigo creciera o el juego premiara, el niño aprendería la respuesta "correcta" |
| Ninguna respuesta premiada | Un niño que se siente evaluado contesta lo que cree que el adulto quiere oír |
| El juego no enseña qué hacer con lo que siente | Enseñar que "pedir ayuda" es lo correcto cambia lo que hace después |
| Vecinos que no preguntan "¿estás bien?" | Una pregunta de un personaje amable empuja la respuesta |
| Mismas escenas para todos | Sin contenido común no hay comparación entre reportes |
| Cada área en al menos dos escenas | Una respuesta aislada no significa nada; un patrón sí |
| No pregunta por la vida real | Lo que se observa sale del juego, no de un cuestionario |
| No se pregunta por experiencias adversas en un cuestionario | El ACE-Q, hecho para adultos que recuerdan su infancia, pregunta de frente por violencia, abuso sexual y cárcel en la casa. Es detonante para quien lo vivió, y McLennan et al. (2020) cuestionan su uso. El juego observa la conducta y no hace esas preguntas |
| Ninguna escena muestra violencia | El contenido grave, si aparece, lo trae el niño, y eso es lo que importa |

## Límites que el psicólogo debe conocer

- **Es una adaptación nueva.** Observar al niño en escenas de un videojuego no tiene validación previa para adolescentes de 12 a 18 años. El piloto la debe hacer.
- **Las tareas prestadas cambian al entrar al juego.** Los globos son cinco y sin puntos; la prueba para adolescentes usa treinta y da puntos. Las historias incompletas del SSAP se usan con niños más chicos (4 a 11 años en Hillman et al., 2020). Aquí orientan qué observar; no se comparan con sus resultados.
- **Lo que no reemplaza.** El CBCL se usa con licencia de pago. El SDQ no se puede modificar y su versión electrónica requiere permiso previo. El juego no reproduce ninguno.
- **Jugar como uno mismo.** El niño juega con un personaje que se parece a él. Eso puede aumentar la identificación y también la tendencia a cuidar lo que hace. El piloto lo debe revisar.
- **Un solo informante.** Kuhn et al. (2017) encuentran que combinar el reporte del adolescente con el de sus padres detecta mejor, y que si solo se puede uno, debe ser el de los padres. El juego tiene solo el del niño, así que el reporte de un adulto es **indispensable**. Falta el instrumento que usa la coordinación y cómo se llena (`validacion.md`).
