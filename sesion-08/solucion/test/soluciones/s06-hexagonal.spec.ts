// SESIÓN 6 · Arquitectura hexagonal — las soluciones
import { Test } from '@nestjs/testing';
import * as fs from 'node:fs';
import * as path from 'node:path';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { leerConfiguracion } from '../../src/config/configuracion';
import { RELOJ } from '../../src/inscripciones/aplicacion/puertos/reloj';
import { RepoInscripciones } from '../../src/inscripciones/aplicacion/puertos/repo-inscripciones';
import { InscripcionesJsonRepositorio } from '../../src/inscripciones/infraestructura/inscripciones-json.repositorio';
import { InscripcionesSqliteRepositorio } from '../../src/inscripciones/infraestructura/inscripciones-sqlite.repositorio';
import { ANA, archivosTs, CLAVE, Entorno, fuente, levantar, prepararDatos } from '../ayudas/entorno';

const inscripcion = (id: string, estudianteId: string, paralelos: string[]) => ({
  id, estudianteId, codigo: 'x', gestion: '2027-1', paralelos, creditos: 3, monto: 970, pagoId: 'QR-1', estado: 'PAGADA' as const, fecha: 'x',
});

describe('Sesión 6 · Hexagonal', () => {
  // La MISMA prueba para los dos adaptadores: así se demuestra que cumplen el mismo puerto (LSP).
  it.each([
    ['JSON', (): RepoInscripciones => new InscripcionesJsonRepositorio()],
    ['SQLite', (): RepoInscripciones => new InscripcionesSqliteRepositorio(path.join(process.env.CUPO_DATOS!, 'cupo.db'))],
  ])('Solución · S6 · el adaptador %s cumple el puerto RepoInscripciones', (_nombre, crear) => {
    prepararDatos();
    const repo = crear();
    repo.agregar(inscripcion('INS-1', 'E-1', ['ING-101-A', 'EST-201-A']));
    repo.agregar(inscripcion('INS-2', 'E-2', ['ING-101-A']));

    expect(repo.buscar('INS-1')).toMatchObject({ estudianteId: 'E-1' });
    expect(repo.buscar('NO-EXISTE')).toBeUndefined();
    expect(repo.deEstudiante('E-2', '2027-1')?.id).toBe('INS-2');
    expect(repo.deEstudiante('E-2', '2026-2')).toBeUndefined();
    expect(repo.deLaGestion('2027-1').map((i) => i.id)).toEqual(['INS-1', 'INS-2']);
    expect(Object.fromEntries(repo.inscritosPorParalelo('2027-1'))).toEqual({ 'ING-101-A': 2, 'EST-201-A': 1 });

    repo.actualizar({ ...inscripcion('INS-1', 'E-1', ['EST-201-A']), creditos: 4 });
    expect(repo.buscar('INS-1')).toMatchObject({ paralelos: ['EST-201-A'], creditos: 4 });
    expect(Object.fromEntries(repo.inscritosPorParalelo('2027-1'))).toEqual({ 'ING-101-A': 1, 'EST-201-A': 1 });
  });

  describe('con ALMACEN=sqlite', () => {
    let e: Entorno;
    beforeEach(async () => {
      process.env.ALMACEN = 'sqlite';
      e = await levantar();
    });
    afterEach(async () => {
      delete process.env.ALMACEN;
      await e.cerrar();
    });

    it('Solución · S6 · Cupo inscribe, muestra y retira igual que con JSON: solo cambió el adaptador', async () => {
      const token = await e.entrar(ANA);
      const auth = { authorization: `Bearer ${token}` };
      const creada = await e.http().post('/api/inscripciones').set(auth).send({ paralelos: ['ING-101-A', 'EST-201-A'] }).expect(201);
      await e.http().get('/api/inscripciones/mia').set(auth).expect(200);
      await e.http().delete(`/api/inscripciones/${creada.body.id}/paralelos/ING-101-A`).set(auth).expect(200);

      expect(fs.existsSync(path.join(e.datos, 'cupo.db'))).toBe(true);
      expect(e.leerDatos('inscripciones.json')).toEqual([]); // el archivo JSON ni se tocó
    });
  });

  it('Solución · S6 · el reloj es un puerto: "fuera de periodo" se prueba sin tocar oferta.json', async () => {
    prepararDatos();
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(RELOJ)
      .useValue({ ahora: () => new Date('2031-03-01T12:00:00Z') })
      .compile();
    const app = modulo.createNestApplication({ logger: false });
    await app.init();
    const login = await request(app.getHttpServer()).post('/api/login').send({ codigo: ANA, password: CLAVE }).expect(201);
    const r = await request(app.getHttpServer())
      .post('/api/inscripciones')
      .set('authorization', `Bearer ${login.body.token}`)
      .send({ paralelos: ['ING-101-A'] })
      .expect(400);
    expect(r.body.message).toBe('Fuera del periodo de inscripción');
    await app.close();
  });

  it('Solución · S6 · las dependencias apuntan hacia adentro: dominio ← aplicación ← infraestructura y http', () => {
    const imports = (f: string) => [...fuente(f).matchAll(/from '([^']+)'/g)].map((m) => m[1]);
    const violaciones = [
      ...archivosTs('src/inscripciones/dominio').flatMap((f) => imports(f).filter((i) => !i.startsWith('./')).map((i) => `${f} → ${i}`)),
      ...archivosTs('src/inscripciones/aplicacion').flatMap((f) => imports(f).filter((i) => /infraestructura|\/http\//.test(i)).map((i) => `${f} → ${i}`)),
      ...archivosTs('src/inscripciones/http').flatMap((f) => imports(f).filter((i) => /infraestructura/.test(i)).map((i) => `${f} → ${i}`)),
    ];
    expect(violaciones).toEqual([]);
  });

  it('Solución · S6 · el caso de uso no conoce clases de otros contextos: solo puertos', () => {
    const codigo = fuente('src/inscripciones/aplicacion/inscripciones.service.ts');
    expect(codigo).not.toMatch(/from '\.\.\/\.\.\/(pagos|oferta|usuarios)\//);
    expect(codigo).not.toContain('new Date()');
  });

  it('Solución · S6 · la configuración se valida en un solo lugar, al arrancar', () => {
    expect(leerConfiguracion({})).toMatchObject({ puerto: 3000, almacen: 'json' });
    expect(() => leerConfiguracion({ ALMACEN: 'mongo' })).toThrow('ALMACEN debe ser "json" o "sqlite"');
    expect(() => leerConfiguracion({ PUERTO: 'abc' })).toThrow('PUERTO debe ser un número entero positivo');
  });
});
