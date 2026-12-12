# C4 · Nivel 1 · Contexto

Quién usa Cupo y con qué sistemas habla. Es el diagrama para cualquier persona, técnica o no: no muestra tecnología.

```mermaid
C4Context
  title Cupo · Diagrama de contexto (C4 nivel 1)
  Person(estudiante, "Estudiante", "Elige paralelos, paga la matrícula y ve su kardex")
  Person(direccion, "Dirección de Carrera", "Ve la ocupación de los paralelos y lo recaudado")
  System(cupo, "Cupo", "Inscripción de materias de la carrera: cupos, reglamento y pagos")
  System_Ext(movil, "App móvil", "Otro equipo; usa la API v2")
  System_Ext(legado, "Sistema académico", "Legado de la universidad: kardex en CSV. No se puede modificar")
  System_Ext(banco, "Pasarela de pago QR", "Del banco: cobra la matrícula")
  System_Ext(correo, "Correo institucional", "Envía las confirmaciones")
  Rel(estudiante, cupo, "Se inscribe y paga", "navegador")
  Rel(direccion, cupo, "Consulta reportes", "navegador")
  Rel(movil, cupo, "Consulta la oferta", "HTTPS · /api/v2")
  Rel(cupo, legado, "Lee el kardex", "HTTP · CSV")
  Rel(cupo, banco, "Cobra la matrícula", "HTTP · JSON")
  Rel(cupo, correo, "Envía avisos")
```

| Elemento | Qué es | Lo que importa para la arquitectura |
|---|---|---|
| Estudiante | Usuario principal | El día 1 de inscripciones son miles a la vez (Sesión 9) |
| Dirección de Carrera | Usuario con más permisos | Rol verificado en el servidor (Sesión 10) |
| App móvil | Consumidor externo de la API | Contrato guiado por el consumidor (Sesión 8) |
| Sistema académico | Sistema legado | Capa anticorrupción y timeout (sesiones 7 y 10) |
| Pasarela de pago QR | Sistema del banco | Resiliencia e idempotencia (Sesión 10) |
| Correo institucional | Sistema de avisos | Por eventos: si falla, la inscripción no falla (Sesión 8) |

En el proyecto de clase, el correo se simula escribiendo en `datos/correos.log`, y el legado y la pasarela son los simuladores de `simuladores/`.
