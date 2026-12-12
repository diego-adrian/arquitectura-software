// SESIÓN 9 · Escalabilidad y rendimiento — las soluciones
import request from 'supertest';
import { leerConfiguracion } from '../../src/config/configuracion';
import { CatalogoEnCache } from '../../src/inscripciones/infraestructura/catalogo-en-cache';
import { rafaga } from '../../scripts/rafaga';
import { ANA, CARLA, CLAVE, crearApp, DIRECCION, Entorno, levantar } from '../ayudas/entorno';

const conCupoUno = (oferta: any) => (oferta.paralelos.find((p: any) => p.id === 'ING-101-A').cupo = 1);

describe('Sesión 9 · Escalabilidad', () => {
  let e: Entorno;
  afterEach(async () => {
    delete process.env.ALMACEN;
    await e?.cerrar();
  });

  it.each(['json', 'sqlite'])('Solución · S9 · sin sobrecupo (%s): con un solo cupo y dos inscripciones simultáneas, entra una sola', async (almacen) => {
    process.env.ALMACEN = almacen;
    e = await levantar({ pasarela: { latenciaMs: 100 }, ajustarOferta: conCupoUno });
    const [ana, carla] = await Promise.all([e.entrar(ANA), e.entrar(CARLA)]);
    const enviar = (token: string) => e.http().post('/api/inscripciones').set('authorization', `Bearer ${token}`).send({ paralelos: ['ING-101-A'] });
    const respuestas = await Promise.all([enviar(ana), enviar(carla)]);
    expect(respuestas.map((r) => r.status).sort()).toEqual([201, 409]);
    const director = await e.entrar(DIRECCION);
    const reporte = await e.http().get('/api/reportes/ocupacion').set('authorization', `Bearer ${director}`).expect(200);
    expect(reporte.body.paralelos.find((p: any) => p.id === 'ING-101-A').inscritos).toBe(1);
  });

  it('Solución · S9 · si la pasarela no está disponible, la reserva queda PENDIENTE_PAGO y el cupo no se pierde (desde S10)', async () => {
    e = await levantar({ pasarela: { fallaPorcentaje: 100 }, ajustarOferta: conCupoUno });
    const ana = await e.entrar(ANA);
    await e.http().post('/api/inscripciones').set('authorization', `Bearer ${ana}`).send({ paralelos: ['ING-101-A'] }).expect(202);
    expect(e.leerDatos('inscripciones.json').map((i: any) => i.estado)).toEqual(['PENDIENTE_PAGO']);
    const oferta = await e.http().get('/api/oferta').set('authorization', `Bearer ${ana}`).expect(200);
    expect(oferta.body.materias.find((m: any) => m.sigla === 'ING-101').paralelos[0].disponibles).toBe(0);
  });

  it('Solución · S9 · las sesiones no viven en la memoria: el token de la instancia A sirve en la instancia B', async () => {
    e = await levantar();
    let instanciaB: any;
    await jest.isolateModulesAsync(async () => {
      instanciaB = await crearApp(require);
    });
    const login = await request(e.app.getHttpServer()).post('/api/login').send({ codigo: ANA, password: CLAVE }).expect(201);
    await request(instanciaB.getHttpServer()).get('/api/oferta').set('authorization', `Bearer ${login.body.token}`).expect(200);
    await request(instanciaB.getHttpServer()).get('/api/oferta').set('authorization', 'Bearer token-inventado').expect(401);
    await instanciaB.close();
  });

  it('Solución · S9 · la ráfaga: 60 estudiantes por 10 cupos, cero sobrecupo', async () => {
    const r = await rafaga({ estudiantes: 60, cupo: 10, latenciaPasarelaMs: 20 });
    expect(r).toMatchObject({ aceptadas: 10, rechazadasPorCupo: 50, otras: 0, inscritosFinales: 10, sobrecupo: 0 });
  }, 30_000); // desde S10 cada login verifica un hash scrypt: es lento a propósito

  it('Solución · S9 · el catálogo se lee del disco una vez por minuto, no en cada petición', () => {
    let lecturas = 0;
    let ahora = new Date('2027-01-20T08:00:00Z');
    const original = { leer: () => (lecturas++, { gestion: '2027-1' }), gestionActual: () => '2027-1' };
    const cache = new CatalogoEnCache(original, { ahora: () => ahora });
    for (let i = 0; i < 100; i++) cache.leer();
    expect(lecturas).toBe(1);
    ahora = new Date('2027-01-20T08:01:00Z');
    cache.leer();
    expect(lecturas).toBe(2);
  });

  it('Solución · S9 · el reporte de ocupación se pagina', async () => {
    e = await levantar();
    const director = await e.entrar(DIRECCION);
    const r = await e.http().get('/api/reportes/ocupacion?pagina=2&tamano=5').set('authorization', `Bearer ${director}`).expect(200);
    expect(r.body).toMatchObject({ pagina: 2, tamano: 5, totalParalelos: 16 });
    expect(r.body.paralelos).toHaveLength(5);
  });

  it('Solución · S9 · el secreto de los tokens se valida al arrancar', () => {
    expect(() => leerConfiguracion({ JWT_SECRET: 'corto' })).toThrow('JWT_SECRET debe tener al menos 32 caracteres');
    expect(() => leerConfiguracion({ NODE_ENV: 'production' })).toThrow('en producción JWT_SECRET es obligatorio');
  });
});
