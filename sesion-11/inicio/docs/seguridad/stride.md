# Modelado de amenazas ligero (STRIDE) · Sesión 10

STRIDE es una lista de seis tipos de amenaza para revisar cada **frontera de confianza**: el lugar donde un dato pasa de alguien en quien no confiamos (el navegador, el banco, el legado) a algo que sí controlamos (el servidor de Cupo). El detalle de OWASP y las pruebas de penetración son del Módulo 3: aquí miramos las decisiones de arquitectura.

## Fronteras de confianza de Cupo

| Frontera | De dónde llega el dato | Qué se controla al cruzarla |
|---|---|---|
| Navegador → API | Cualquier persona en internet | Token (JWT) en cada petición, rol en el servidor, montos calculados en el servidor |
| Cupo → Pasarela QR | Un sistema del banco que no controlamos | Timeout, reintento, disyuntor, compartimento, clave de idempotencia |
| Cupo → Sistema académico | Un sistema legado que no controlamos | Timeout, capa anticorrupción (rechaza datos desconocidos) |
| Disco (`datos/`) | El servidor | Contraseñas con hash; nada secreto en texto plano |

## Las seis amenazas

| Amenaza | Qué es | En Cupo, antes de la Sesión 10 | Qué hicimos | Dónde |
|---|---|---|---|---|
| **S**poofing (suplantación) | Hacerse pasar por otro | Contraseñas en texto plano: quien lea `usuarios.json` entra como cualquiera | Hash con sal (scrypt) y comparación de tiempo constante | `auth/contrasenas.ts` |
| **T**ampering (alteración) | Cambiar datos en el camino | El servidor cobraba el `monto` que mandaba el navegador (Bs 1 por 13 créditos) | El monto lo calcula siempre el servidor; el frontend lo pide con `/cotizacion` | `InscripcionesService` |
| **R**epudiation (repudio) | Negar haber hecho algo | Sin registro de quién hizo qué | Pendiente: auditoría de acciones (fuera del alcance de hoy) | — |
| **I**nformation disclosure (fuga) | Ver lo que no corresponde | Carla veía la inscripción de Ana; cualquier estudiante veía lo recaudado | Dueño verificado (404 a los demás) y rol `director` en el servidor | `buscar()`, `RolesGuard` |
| **D**enial of service (negación de servicio) | Dejar el sistema sin responder | Un banco lento dejaba colgadas todas las inscripciones | Timeout, compartimento (máx. 20 cobros a la vez), disyuntor | `PasarelaProtegida` |
| **E**levation of privilege (escalada) | Hacer lo que tu rol no permite | El rol solo se revisaba en el frontend (un botón escondido) | `@Roles('director')` verificado en el servidor | `auth/roles.ts` |

## Lo que queda pendiente (y se dice)

- **Repudio:** registrar quién inscribe, retira y paga, con fecha.
- **Límite de intentos de login:** hoy se puede probar contraseñas sin freno (Módulo 3).
- **Reservas que nunca se pagan:** vencerlas a las 24 horas para liberar el cupo.
