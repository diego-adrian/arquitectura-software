import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { SesionGuard } from '../auth/sesion.guard';
import { ReportesService } from './reportes.service';

// Reporte para la Dirección de Carrera (el frontend solo muestra el botón al director).
@Controller('api/reportes')
@UseGuards(SesionGuard)
export class ReportesController {
  constructor(private readonly servicio: ReportesService) {}

  @Get('ocupacion')
  ocupacion(@Query('pagina') pagina = '1', @Query('tamano') tamano = '50') {
    return this.servicio.ocupacion(Math.max(Number(pagina) || 1, 1), Math.min(Math.max(Number(tamano) || 50, 1), 100));
  }
}
