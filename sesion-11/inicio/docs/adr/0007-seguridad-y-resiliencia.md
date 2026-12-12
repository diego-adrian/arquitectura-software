# ADR-0007 · El servidor decide; un banco lento no tumba la inscripción

- **Estado:** Aceptada
- **Fecha:** 2026-11-04
- **Atributos de calidad afectados:** seguridad, disponibilidad, consistencia, experiencia del estudiante

## Contexto

Las pruebas `Problema · S10` mostraban dos grupos de problemas. **Confianza:** el servidor cobraba el monto que mandaba el navegador, cualquier estudiante veía la inscripción de otro y lo recaudado, y las contraseñas estaban en texto plano. **Resiliencia:** si la pasarela tardaba, la inscripción esperaba sin límite; si caía, el estudiante recibía un 500 genérico y no podía inscribirse. El modelado STRIDE está en [`docs/seguridad/stride.md`](../seguridad/stride.md).

## Opciones consideradas

Para la pasarela caída o lenta:

1. **Rechazar la inscripción** (500 o 503). El estudiante pierde su lugar por culpa del banco.
2. **Reintentar sin límite** hasta que responda. Las peticiones se acumulan y el sistema entero se cae.
3. **Reservar el cupo y dejar el pago pendiente** (202), con timeout, reintento corto, disyuntor y compartimento, y una clave de idempotencia para poder pagar después sin cobrar dos veces.

## Decisión

- **Fronteras de confianza:** el monto lo calcula siempre el servidor; cada inscripción solo la ve su dueño o la Dirección (a los demás, 404); el rol se verifica en el servidor (`RolesGuard`); las contraseñas se guardan con hash scrypt y sal.
- **Resiliencia (opción 3):** timeout de 1 s hacia la pasarela, 1 reintento solo si la falla es reintentable, disyuntor (5 fallas seguidas → 30 s abierto), compartimento de 20 cobros simultáneos y clave de idempotencia = id de la inscripción. Si no se puede cobrar, la inscripción queda `PENDIENTE_PAGO` y responde **202**; el estudiante paga después con `POST /api/inscripciones/:id/pago`. Timeout de 2 s hacia el sistema académico.

## Consecuencias

- **Gana:** nadie paga menos de lo que corresponde ni ve datos ajenos; el día de inscripciones, un banco caído no hace perder cupos ni deja peticiones colgadas.
- **Paga:** un estado más (`PENDIENTE_PAGO`) que el frontend y los reportes tienen que mostrar; más piezas que entender (`PasarelaProtegida`).
- **Riesgos:** reservas que nunca se pagan. Hay que vencerlas (pendiente, ver STRIDE).
- **Pendiente:** límite de intentos de login y auditoría (Módulo 3).
