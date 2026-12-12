# C4 · Nivel 2 · Contenedores

Las piezas que se ejecutan o guardan datos, y cómo se hablan. Un "contenedor" en C4 es una aplicación o un almacén de datos (no un contenedor de Docker).

```mermaid
C4Container
  title Cupo · Contenedores (C4 nivel 2)
  Person(estudiante, "Estudiante")
  Person(direccion, "Dirección de Carrera")
  System_Ext(movil, "App móvil", "Usa /api/v2")
  System_Boundary(cupo, "Cupo") {
    Container(web, "Frontend web", "HTML + JavaScript", "public/ · lo sirve la misma API")
    Container(api, "API de Cupo", "NestJS 11 · TypeScript", "Monolito modular: un módulo por contexto")
    ContainerDb(datos, "Datos", "SQLite (cupo.db) o archivos JSON", "Inscripciones, pagos, oferta y usuarios")
  }
  System_Ext(legado, "Sistema académico", "Legado · CSV")
  System_Ext(banco, "Pasarela de pago QR", "Banco")
  System_Ext(correo, "Correo institucional")
  Rel(estudiante, web, "Usa", "navegador")
  Rel(direccion, web, "Usa", "navegador")
  Rel(web, api, "Llama", "JSON · JWT")
  Rel(movil, api, "Llama", "JSON · JWT · /api/v2")
  Rel(api, datos, "Lee y escribe", "ALMACEN=sqlite | json")
  Rel(api, legado, "Lee el kardex", "HTTP · timeout 2 s")
  Rel(api, banco, "Cobra", "HTTP · timeout 1 s · idempotencia")
  Rel(api, correo, "Avisa")
```

| Contenedor | Tecnología | Decisiones que lo explican |
|---|---|---|
| Frontend web | HTML + JavaScript, servido por la API | ADR-0001 (un solo despliegue) |
| API de Cupo | NestJS 11, monolito modular | ADR-0001, ADR-0005, ADR-0006 |
| Datos | SQLite o archivos JSON, detrás de un puerto | ADR-0002, ADR-0003 |

**Despliegue:** la API no guarda estado (JWT, Sesión 9). Con `ALMACEN=sqlite` pueden correr varias instancias sobre el mismo archivo de base de datos en una máquina; para varias máquinas haría falta una base de datos en red (infraestructura de la Maestría).
