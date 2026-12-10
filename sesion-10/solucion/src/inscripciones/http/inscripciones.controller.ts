import { Body, Controller, Delete, Get, Param, Post, Query, Res, UseGuards } from '@nestjs/common';
import { SesionActual } from '../../auth/sesion-actual.decorator';
import { SesionGuard } from '../../auth/sesion.guard';
import { Sesion } from '../../auth/sesiones';
import { InscripcionesService } from '../aplicacion/inscripciones.service';

@Controller('api/inscripciones')
@UseGuards(SesionGuard)
export class InscripcionesController {
  constructor(private readonly servicio: InscripcionesService) {}

  // 201 si quedó pagada; 202 si el cupo quedó reservado pero la pasarela no respondió (pago pendiente)
  @Post()
  async inscribir(@SesionActual() sesion: Sesion, @Body() body: any, @Res({ passthrough: true }) respuesta: any) {
    const inscripcion = await this.servicio.inscribir(sesion.id, body);
    if (inscripcion.estado === 'PENDIENTE_PAGO') {
      respuesta.status(202);
    }
    return inscripcion;
  }

  @Get('mia')
  mia(@SesionActual() sesion: Sesion) {
    return this.servicio.deLaGestion(sesion.id);
  }

  // GET /api/inscripciones/cotizacion?paralelos=SIS-211-B,ING-101-A
  @Get('cotizacion')
  cotizar(@SesionActual() sesion: Sesion, @Query('paralelos') paralelos = '') {
    return this.servicio.cotizar(sesion.id, paralelos.split(',').filter(Boolean));
  }

  @Get(':id')
  ver(@SesionActual() sesion: Sesion, @Param('id') id: string) {
    return this.servicio.buscar(id, sesion);
  }

  @Post(':id/pago')
  pagar(@SesionActual() sesion: Sesion, @Param('id') id: string) {
    return this.servicio.pagar(sesion.id, id);
  }

  @Delete(':id/paralelos/:paraleloId')
  retirar(@SesionActual() sesion: Sesion, @Param('id') id: string, @Param('paraleloId') paraleloId: string) {
    return this.servicio.retirar(sesion.id, id, paraleloId);
  }
}
