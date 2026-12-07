import { Reloj } from '../aplicacion/puertos/reloj';

// Adaptador: el reloj real de la máquina.
export class RelojDelSistema implements Reloj {
  ahora(): Date {
    return new Date();
  }
}
