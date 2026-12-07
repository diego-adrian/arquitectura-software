// Evento de dominio: una inscripción quedó pagada y guardada.
// Lleva los datos que necesitan quienes reaccionan, para que no tengan que volver a preguntarle a Inscripción.
export interface InscripcionConfirmada {
  tipo: 'InscripcionConfirmada';
  inscripcionId: string;
  estudianteId: string;
  gestion: string;
  estudiante: { nombre: string; correo: string };
  materias: { sigla: string; nombre: string; grupo: string }[];
  creditos: number;
  monto: number;
  fecha: string;
}
