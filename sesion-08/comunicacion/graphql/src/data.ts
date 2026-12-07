// Datos en memoria (se reinician al reiniciar el servidor)

export interface Usuario { id: string; nombre: string }
export interface Publicacion { id: string; titulo: string; contenido: string; favorita: boolean; autorId: string }
export interface Comentario { id: string; texto: string; autorId: string; publicacionId: string }

export const usuarios: Usuario[] = [
  { id: "1", nombre: "Ana" },
  { id: "2", nombre: "Luis" },
  { id: "3", nombre: "María" },
];

export const publicaciones: Publicacion[] = [
  { id: "10", titulo: "Salteña paceña", contenido: "Receta con jigote jugoso", favorita: false, autorId: "1" },
  { id: "11", titulo: "Sopa de maní", contenido: "Con papas fritas encima", favorita: false, autorId: "1" },
  { id: "12", titulo: "Pique macho", contenido: "Para compartir (o no)", favorita: false, autorId: "2" },
];

export const comentarios: Comentario[] = [
  { id: "100", texto: "¡Se ve buenísima!", autorId: "2", publicacionId: "10" },
  { id: "101", texto: "La probé el domingo", autorId: "3", publicacionId: "10" },
  { id: "102", texto: "¿Cuánto locoto lleva?", autorId: "1", publicacionId: "12" },
];

let siguienteId = 1000;
export const nuevoId = () => String(siguienteId++);
