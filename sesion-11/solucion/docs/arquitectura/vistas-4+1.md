# Vistas 4+1 de Cupo (Kruchten)

Cuatro vistas, cada una para un público distinto, más los escenarios que las unen.

| Vista | Pregunta | Para quién | En Cupo |
|---|---|---|---|
| **Lógica** | ¿Qué conceptos y reglas hay? | Analistas, Dirección | `docs/dominio/` · agregado `InscripcionDeGestion`, entidad `Paralelo`, `Kardex` |
| **Desarrollo** | ¿Cómo está organizado el código? | Desarrolladores | `docs/c4/03-componentes.md` · un módulo por contexto; en el núcleo, `dominio/ aplicacion/ infraestructura/ http/` |
| **Proceso** | ¿Qué pasa al mismo tiempo? | Quien opera y escala | Reserva atómica del cupo (ADR-0003); evento `InscripcionConfirmada` (ADR-0006); compartimento de 20 cobros (ADR-0007) |
| **Física** | ¿Dónde corre cada cosa? | Infraestructura | `docs/c4/02-contenedores.md` · una API sin estado, datos en SQLite o JSON, tres sistemas externos |
| **+1 · Escenarios** | ¿Funciona para lo que importa? | Todos | `docs/atam-ligero.md` · el árbol de utilidad, verificado por `test/arquitectura` |

## Los escenarios que unen las vistas

1. **El día 1 de inscripciones** (proceso + física): 100 estudiantes por 30 cupos, cero sobrecupo. Lo mide la ráfaga (`pnpm rafaga`) y lo exige una fitness function.
2. **El reglamento cambia** (lógica + desarrollo): un cambio de créditos o aranceles toca un solo archivo del dominio.
3. **El banco no contesta** (proceso + física): la inscripción responde 202 y el cupo queda reservado.
4. **El legado manda un estado nuevo** (lógica + desarrollo): la capa anticorrupción falla con un mensaje claro, en un solo lugar.
