// Quién hizo la petición. Desde la Sesión 9 viaja dentro del token (JWT) y el servidor no guarda nada.
export interface Sesion {
  id: string;
  rol: string;
}
