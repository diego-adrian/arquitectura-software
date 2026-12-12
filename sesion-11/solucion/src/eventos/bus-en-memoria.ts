import { Logger } from '@nestjs/common';
import { BusDeEventos, Evento, Manejador } from './eventos';

// Bus de eventos dentro del mismo proceso. Avisa a los suscriptores uno por uno;
// si uno falla, el error queda registrado y los demás siguen: quien publicó no se entera.
// (En un sistema distribuido esto sería una cola o un broker, con su propia persistencia.)
export class BusEnMemoria implements BusDeEventos {
  private readonly manejadores = new Map<string, Manejador<any>[]>();
  private readonly registro = new Logger('BusDeEventos');

  suscribir<E extends Evento>(tipo: E['tipo'], manejador: Manejador<E>): void {
    this.manejadores.set(tipo, [...(this.manejadores.get(tipo) ?? []), manejador]);
  }

  async publicar(evento: Evento): Promise<void> {
    for (const manejador of this.manejadores.get(evento.tipo) ?? []) {
      try {
        await manejador(evento);
      } catch (error) {
        this.registro.error(`Falló un suscriptor de ${evento.tipo}: ${(error as Error).message}`);
      }
    }
  }
}
