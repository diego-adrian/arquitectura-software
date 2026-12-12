import { CatalogoOferta } from '../aplicacion/puertos/catalogo-oferta';
import { Reloj } from '../aplicacion/puertos/reloj';

// DECORADOR: implementa el mismo puerto CatalogoOferta y pone una caché delante del original.
// La oferta casi no cambia durante la gestión: leerla del disco en cada petición es trabajo repetido.
// Cumple el puerto igual que el original (LSP), así que nadie que lo use nota la diferencia.
export class CatalogoEnCache implements CatalogoOferta {
  private guardado: { oferta: any; vence: number } | null = null;

  constructor(
    private readonly original: CatalogoOferta,
    private readonly reloj: Reloj,
    private readonly duracionMs = 60_000,
  ) {}

  leer(): any {
    const ahora = this.reloj.ahora().getTime();
    if (!this.guardado || ahora >= this.guardado.vence) {
      this.guardado = { oferta: this.original.leer(), vence: ahora + this.duracionMs };
    }
    return this.guardado.oferta;
  }

  gestionActual(): string {
    return this.leer().gestion;
  }
}
