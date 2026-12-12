import { InscripcionConfirmada } from '../inscripciones/dominio/inscripcion-confirmada';

const formatoBs = (monto: number) => `Bs ${monto.toFixed(2)}`;

// Arma el texto del correo que confirma una inscripción, a partir del evento.
export function correoDeConfirmacion(evento: InscripcionConfirmada): { asunto: string; cuerpo: string } {
  const detalle = evento.materias.map((m) => `- ${m.sigla} ${m.nombre} (grupo ${m.grupo})`).join('\n');
  return {
    asunto: `Inscripción confirmada ${evento.gestion}`,
    cuerpo: `Hola ${evento.estudiante.nombre}:\n\nTu inscripción quedó registrada.\n${detalle}\n\nCréditos: ${evento.creditos}\nMonto pagado: ${formatoBs(evento.monto)}\n\nCupo · Inscripciones`,
  };
}
