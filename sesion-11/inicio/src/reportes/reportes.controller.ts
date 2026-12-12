import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { Roles, RolesGuard } from '../auth/roles';
import { SesionGuard } from '../auth/sesion.guard';
import { ReportesService } from './reportes.service';

// Reporte para la Dirección de Carrera. El rol se verifica aquí, en el servidor.
@Controller('api/reportes')
@UseGuards(SesionGuard)
export class ReportesController {
  constructor(private readonly servicio: ReportesService) {}

  @Get('ocupacion')
  @Roles('director')
  @UseGuards(RolesGuard) // corre después de SesionGuard (el de la clase)
  ocupacion(@Query('pagina') pagina = '1', @Query('tamano') tamano = '50') {
    return this.servicio.ocupacion(Math.max(Number(pagina) || 1, 1), Math.min(Math.max(Number(tamano) || 50, 1), 100));
  }
}
