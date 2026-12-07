# ADR-0005 · Una capa anticorrupción entre Cupo y el sistema académico

- **Estado:** Aceptada (completa la parte pendiente del ADR-0004)
- **Fecha:** 2026-11-04
- **Atributos de calidad afectados:** interoperabilidad, mantenibilidad, corrección

## Contexto

El ADR-0004 decidió consultar al legado en cada operación y dejó pendiente proteger a Cupo de su modelo. Al empezar la Sesión 7, ese modelo se filtraba: el kardex mostraba `CONV` y `ABAND` crudos, las siglas se traducían en dos archivos de dos formas (`slice(0, 3) + '-'` y `replace('-', '')`), dos clientes hablaban con el legado por su cuenta y Diego, estudiante de traspaso, no podía inscribirse a SIS-112 porque nadie entendía `CONV`.

## Opciones consideradas

1. **Seguir conformistas** y corregir cada traducción donde aparezca. Barato hoy; el modelo ajeno sigue entrando.
2. **Copiar el kardex** a una base propia cada noche. Resuelve la traducción, pero los datos se desactualizan el día de inscripciones.
3. **Una capa anticorrupción** en un contexto propio (Historial académico): el único lugar que conoce el modelo del legado.

## Decisión

Usamos una **capa anticorrupción** (`src/historial/infraestructura/sistema-academico.acl.ts`) detrás del puerto `HistorialAcademico`. Los consumidores se pasaron uno por uno (Strangler Fig): primero `GET /api/kardex`, después los prerrequisitos; al final se borró el cliente viejo. Una materia `CONVALIDADA` cuenta como aprobada (regla de `Kardex.siglasAprobadas()`).

## Consecuencias

- **Gana:** una sola puerta al legado; Diego se inscribe; si el legado manda un estado desconocido, falla con un mensaje claro en un solo lugar.
- **Paga:** un contexto, un puerto y un módulo de Nest más.
- **Riesgos:** que alguien vuelva a llamar al legado sin pasar por la ACL. Lo impiden el módulo (el cliente no se exporta) y la prueba `Solución · S7 · el modelo del legado vive en un solo archivo`.
- **Pendiente:** timeout y caché cuando el legado no responde (Sesión 10).
