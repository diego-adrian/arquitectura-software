# Cupo · Resumen para la Dirección de Carrera

Una página, sin tecnicismos: qué cambió en el sistema de inscripciones, qué riesgos se redujeron y qué queda pendiente.

## Lo que la Dirección puede esperar el día de inscripciones

| Antes | Ahora |
|---|---|
| Con 100 estudiantes pidiendo 30 cupos a la vez, **entraban los 100** | Entran **exactamente 30**; los demás reciben "ya no hay cupo" al instante |
| Si el banco tardaba, la inscripción se quedaba esperando sin límite | Si el banco no contesta en 1 segundo, el cupo **queda reservado** y el estudiante paga después |
| Un estudiante podía pagar menos de lo que corresponde | El monto lo calcula siempre el sistema |
| Cualquier estudiante podía ver lo recaudado | Solo la Dirección ve los reportes |
| Los estudiantes de traspaso no podían inscribirse a materias con convalidaciones | Las materias convalidadas cuentan como aprobadas |
| Si el correo fallaba, el estudiante veía un error aunque ya había pagado | El correo puede fallar sin afectar la inscripción |

## Cómo sabemos que es así

Cada punto de la tabla tiene una prueba automática que corre cada vez que alguien cambia el código: hoy son más de 120. La más importante simula el primer día de inscripciones en miniatura y exige cero sobrecupo.

## Riesgos que quedan (y su plan)

| Riesgo | Qué pasaría | Plan |
|---|---|---|
| Reservas que nunca se pagan | Un cupo ocupado por alguien que no paga | Vencer las reservas a las 24 horas |
| Un solo servidor de base de datos | Si esa máquina cae, el sistema no atiende | Base de datos en red con respaldo (fase de Maestría) |
| Sin registro de quién hizo qué | Difícil resolver reclamos | Agregar auditoría |

## Lo que cuesta mantenerlo

El equipo de tres personas puede cambiar una regla del reglamento (créditos, aranceles) en un solo lugar del código. Las decisiones importantes están escritas en `docs/adr/` (siete documentos de una página) para que cualquier persona nueva entienda por qué el sistema es como es.
