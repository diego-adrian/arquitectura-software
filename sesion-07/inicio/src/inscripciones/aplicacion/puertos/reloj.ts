// Puerto: la hora actual. En producción es el reloj del sistema; en una prueba, el que quieras.
export const RELOJ = 'RELOJ';

export interface Reloj {
  ahora(): Date;
}
