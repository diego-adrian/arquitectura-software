import { BadRequestException, Controller, Get, Query, UseGuards } from '@nestjs/common';
import { SesionGuard } from '../../auth/sesion.guard';
import { OfertaService } from '../aplicacion/oferta.service';

// Versión 2 de la oferta, para la app móvil: lista plana de paralelos, paginada.
// La versión 1 (GET /api/oferta) no cambia: sus clientes siguen funcionando.
@Controller('api/v2')
@UseGuards(SesionGuard)
export class OfertaV2Controller {
  constructor(private readonly servicio: OfertaService) {}

  @Get('oferta')
  oferta(@Query('pagina') pagina = '1', @Query('tamano') tamano = '10') {
    const [p, t] = [Number(pagina), Number(tamano)];
    if (!Number.isInteger(p) || p < 1 || !Number.isInteger(t) || t < 1 || t > 50) {
      throw new BadRequestException('pagina debe ser un entero ≥ 1 y tamano un entero entre 1 y 50');
    }
    return this.servicio.paralelosPaginados(p, t);
  }
}
