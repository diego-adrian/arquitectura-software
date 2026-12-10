// SESIÓN 8 · Comunicación entre componentes — las soluciones
import * as fs from 'node:fs';
import * as path from 'node:path';
import { BusEnMemoria } from '../../src/eventos/bus-en-memoria';
import { ANA, archivosTs, Entorno, fuente, levantar } from '../ayudas/entorno';

describe('Sesión 8 · Comunicación', () => {
  describe('con el sistema corriendo', () => {
    let e: Entorno;
    beforeEach(async () => (e = await levantar()));
    afterEach(async () => {
      delete process.env.CORREO_FALLA;
      await e.cerrar();
    });

    it('Solución · S8 · si el correo falla, la inscripción igual se confirma: el aviso no es parte de la transacción', async () => {
      process.env.CORREO_FALLA = 'true';
      const token = await e.entrar(ANA);
      await e.http().post('/api/inscripciones').set('authorization', `Bearer ${token}`).send({ paralelos: ['ING-101-A'] }).expect(201);
      const mia = await e.http().get('/api/inscripciones/mia').set('authorization', `Bearer ${token}`).expect(200);
      expect(mia.body.estado).toBe('PAGADA');
      expect(fs.existsSync(path.join(e.datos, 'correos.log'))).toBe(false);
    });

    it('Solución · S8 · la v2 de la oferta pagina, y la v1 sigue igual para sus clientes', async () => {
      const token = await e.entrar(ANA);
      const v2 = await e.http().get('/api/v2/oferta?pagina=2&tamano=5').set('authorization', `Bearer ${token}`).expect(200);
      expect(v2.body).toMatchObject({ gestion: '2027-1', total: 16, pagina: 2, tamano: 5 });
      expect(v2.body.paralelos.map((p: any) => p.id)).toEqual(['SIS-112-A', 'SIS-112-B', 'MAT-102-A', 'ING-101-A', 'SIS-211-A']);
      const v1 = await e.http().get('/api/oferta').set('authorization', `Bearer ${token}`).expect(200);
      expect(v1.body.materias).toHaveLength(13);
    });
  });

  it('Solución · S8 · el bus avisa a todos los suscriptores aunque uno falle', async () => {
    const bus = new BusEnMemoria();
    const recibidos: string[] = [];
    bus.suscribir('Prueba', () => {
      throw new Error('este suscriptor falla');
    });
    bus.suscribir('Prueba', () => {
      recibidos.push('segundo');
    });
    await expect(bus.publicar({ tipo: 'Prueba' })).resolves.toBeUndefined();
    expect(recibidos).toEqual(['segundo']);
  });

  it('Solución · S8 · Inscripción no conoce a Notificaciones: publica un evento y Notificaciones reacciona', () => {
    const inscripcionesImportaNotificaciones = archivosTs('src/inscripciones').filter((f) => /from '[./]+\/notificaciones\//.test(fuente(f)));
    expect(inscripcionesImportaNotificaciones).toEqual([]);
    expect(fuente('src/inscripciones/aplicacion/inscripciones.service.ts')).toContain("tipo: 'InscripcionConfirmada'");
    expect(fuente('src/notificaciones/aviso-de-inscripcion.ts')).toContain("suscribir<InscripcionConfirmada>('InscripcionConfirmada'");
  });

  it('Solución · S8 · Inscripción exporta solo una consulta de lectura; nadie de afuera puede escribir inscripciones', () => {
    expect(fuente('src/inscripciones/inscripciones.module.ts')).toContain('exports: [CONSULTA_INSCRIPCIONES]');
    expect(fuente('src/reportes/reportes.service.ts')).toContain('@Inject(CONSULTA_INSCRIPCIONES)');
    const deAfueraConRepo = archivosTs('src').filter((f) => !f.startsWith('src/inscripciones/') && fuente(f).includes('REPO_INSCRIPCIONES'));
    expect(deAfueraConRepo).toEqual([]);
  });
});
