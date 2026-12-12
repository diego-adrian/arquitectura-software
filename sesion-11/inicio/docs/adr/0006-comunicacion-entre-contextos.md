# ADR-0006 · Eventos para avisar, consultas de solo lectura para preguntar

- **Estado:** Aceptada
- **Fecha:** 2026-11-04
- **Atributos de calidad afectados:** disponibilidad, acoplamiento, evolución de la API

## Contexto

Al confirmar una inscripción, `InscripcionesService` llamaba directamente al notificador. Si el correo fallaba, el estudiante recibía un 500 **aunque ya se le había cobrado y quedó inscrito** (`Problema · S8`). Además, Reportes usaba el repositorio de escritura de Inscripción, y la app móvil necesitaba la oferta en otra forma (plana y paginada) sin romper el frontend web.

## Opciones consideradas

1. **Llamada directa** (lo que había): simple, pero la falla de un aviso tumba la inscripción y Inscripción conoce a Notificaciones.
2. **Evento en el mismo proceso**: Inscripción publica `InscripcionConfirmada`; Notificaciones se suscribe. Los errores del suscriptor no llegan a quien publica.
3. **Cola externa** (RabbitMQ, Redis): entrega garantizada y reintentos, pero es infraestructura nueva que operar (Maestría).

Para la API: cambiar `GET /api/oferta` (rompe el frontend), agregar parámetros opcionales, o **publicar una versión 2** en otra ruta.

## Decisión

- Usamos **eventos en el mismo proceso** (opción 2) con un bus propio detrás del puerto `EVENTOS`.
- Inscripción exporta a otros contextos **solo una consulta de lectura** (`CONSULTA_INSCRIPCIONES`).
- La app móvil usa **`/api/v2/oferta`**; `/api/oferta` (v1) no cambia.
- Cada consumidor externo escribe su **contrato** en `contratos/` y Cupo lo verifica en cada build.

## Consecuencias

- **Gana:** una falla del correo ya no tumba la inscripción; Inscripción no conoce a Notificaciones; la v1 sigue funcionando mientras la app móvil evoluciona.
- **Paga:** si el proceso se cae entre guardar y avisar, el correo se pierde (no hay entrega garantizada); hay dos versiones de la oferta que mantener.
- **Riesgos:** perder avisos. Se mitigaría con una "bandeja de salida" (outbox) o una cola externa.
- **Pendiente:** retirar la v1 cuando ningún cliente la use; decidir si los avisos necesitan entrega garantizada.
