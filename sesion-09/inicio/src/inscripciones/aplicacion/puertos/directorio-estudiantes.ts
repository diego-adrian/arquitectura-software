// Puerto: lo que la inscripción necesita saber de un usuario (contexto Identidad).
export const DIRECTORIO = 'DIRECTORIO';

export interface DirectorioEstudiantes {
  buscarPorId(id: string): any;
}
