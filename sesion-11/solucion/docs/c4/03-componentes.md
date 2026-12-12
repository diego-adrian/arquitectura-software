# C4 · Nivel 3 · Componentes de la API

Los módulos de Nest dentro de la API (uno por contexto delimitado) y sus dependencias. Una prueba (`test/arquitectura`) verifica que cada módulo del código aparezca en este diagrama.

```mermaid
C4Component
  title API de Cupo · Componentes (C4 nivel 3)
  Container_Boundary(api, "API de Cupo") {
    Component(inscripciones, "InscripcionesModule", "Núcleo · hexagonal", "Cupos, reglamento, inscribir, retirar, pagar")
    Component(oferta, "OfertaModule", "Catálogo", "Materias y paralelos de la gestión")
    Component(pagos, "PagosModule", "Pagos", "Cobros; pasarela protegida (timeout, reintento, disyuntor)")
    Component(historial, "HistorialModule", "Historial · ACL", "Kardex traducido del legado")
    Component(identidad, "IdentidadModule", "Identidad", "Login, JWT, roles")
    Component(notificaciones, "NotificacionesModule", "Notificaciones", "Se suscribe a InscripcionConfirmada")
    Component(reportes, "ReportesModule", "Reportes", "Ocupación y recaudación")
    Component(eventos, "EventosModule", "Bus de eventos", "Publicar y suscribir, en el mismo proceso")
    Component(config, "ConfiguracionModule", "Configuración", "Leída y validada al arrancar")
  }
  Rel(inscripciones, oferta, "CatalogoOferta")
  Rel(inscripciones, pagos, "Cobros")
  Rel(inscripciones, historial, "LectorKardex")
  Rel(inscripciones, identidad, "DirectorioEstudiantes")
  Rel(inscripciones, eventos, "publica InscripcionConfirmada")
  Rel(notificaciones, eventos, "se suscribe")
  Rel(reportes, inscripciones, "ConsultaDeInscripciones (solo lectura)")
  Rel(reportes, pagos, "pagos de la gestión")
```
