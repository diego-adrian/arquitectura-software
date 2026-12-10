// SESIÓN 10 · Seguridad y resiliencia — las soluciones
import * as fs from 'node:fs';
import * as path from 'node:path';
import { contrasenaCorrecta, hashDeContrasena } from '../../src/auth/contrasenas';
import { PasarelaNoDisponible, PasarelaPago } from '../../src/pagos/pasarela';
import { PasarelaProtegida } from '../../src/pagos/pasarela-protegida';
import { ANA, CARLA, DIEGO, DIRECCION, Entorno, levantar, RAIZ } from '../ayudas/entorno';

describe('Sesión 10 · Seguridad y resiliencia', () => {
  let e: Entorno;
  afterEach(() => e?.cerrar());

  describe('fronteras de confianza', () => {
    beforeEach(async () => (e = await levantar()));

    it('Solución · S10 · el monto lo calcula el servidor: si el cliente manda Bs 1, se ignora', async () => {
      const ana = await e.entrar(ANA);
      const r = await e.http().post('/api/inscripciones').set('authorization', `Bearer ${ana}`)
        .send({ paralelos: ['SIS-211-B', 'SIS-221-A', 'ING-101-A'], monto: 1 }).expect(201);
      expect(r.body).toMatchObject({ creditos: 13, monto: 2870 });
    });

    it('Solución · S10 · el frontend pide la cotización al servidor (incluye el recargo de traspaso que el frontend olvidaba)', async () => {
      const diego = await e.entrar(DIEGO);
      const r = await e.http().get('/api/inscripciones/cotizacion?paralelos=FHC-101-A,ING-101-A').set('authorization', `Bearer ${diego}`).expect(200);
      expect(r.body).toEqual({ creditos: 6, monto: 1790 });
      expect(fs.readFileSync(path.join(RAIZ, 'public/app.js'), 'utf8')).not.toMatch(/PRECIO_CREDITO|calcularMonto/);
    });

    it('Solución · S10 · solo el dueño (o la Dirección) ve una inscripción; a los demás, 404', async () => {
      const [ana, carla, direccion] = [await e.entrar(ANA), await e.entrar(CARLA), await e.entrar(DIRECCION)];
      const creada = await e.http().post('/api/inscripciones').set('authorization', `Bearer ${ana}`).send({ paralelos: ['ING-101-A'] }).expect(201);
      await e.http().get(`/api/inscripciones/${creada.body.id}`).set('authorization', `Bearer ${carla}`).expect(404);
      await e.http().get(`/api/inscripciones/${creada.body.id}`).set('authorization', `Bearer ${direccion}`).expect(200);
    });

    it('Solución · S10 · el reporte de la Dirección se protege en el servidor: un estudiante recibe 403', async () => {
      const ana = await e.entrar(ANA);
      const r = await e.http().get('/api/reportes/ocupacion').set('authorization', `Bearer ${ana}`).expect(403);
      expect(r.body.message).toBe('No tienes permiso para ver esto');
    });

    it('Solución · S10 · las contraseñas se guardan con hash y sal, nunca en texto plano', () => {
      const usuarios = e.leerDatos('usuarios.json');
      expect(usuarios.every((u: any) => u.password === undefined && u.hashContrasena.startsWith('scrypt$'))).toBe(true);
      const hash = hashDeContrasena('demo1234');
      expect(hash).not.toBe(hashDeContrasena('demo1234')); // otra sal, otro hash
      expect(contrasenaCorrecta('demo1234', hash)).toBe(true);
      expect(contrasenaCorrecta('demo1235', hash)).toBe(false);
    });
  });

  describe('resiliencia frente a la pasarela', () => {
    it('Solución · S10 · si la pasarela tarda, Cupo no espera: reserva el cupo, responde 202 y se paga después sin cobrar dos veces', async () => {
      e = await levantar({ pasarela: { latenciaMs: 1500 } });
      const ana = await e.entrar(ANA);
      const inicio = Date.now();
      const r = await e.http().post('/api/inscripciones').set('authorization', `Bearer ${ana}`).send({ paralelos: ['ING-101-A'] }).expect(202);
      expect(Date.now() - inicio).toBeLessThan(1400);
      expect(r.body).toMatchObject({ estado: 'PENDIENTE_PAGO', mensaje: expect.stringContaining('Tu cupo quedó reservado') });

      const pagada = await e.http().post(`/api/inscripciones/${r.body.id}/pago`).set('authorization', `Bearer ${ana}`).expect(201);
      expect(pagada.body.estado).toBe('PAGADA');
      const cobros = await (await fetch(`${e.urlPasarela}/cobros`)).json();
      expect(cobros).toHaveLength(1); // el primer intento sí llegó al banco: la clave de idempotencia evitó el doble cobro
    });

    it('Solución · S10 · si la pasarela cae, el cupo no se pierde: 202 con un mensaje claro', async () => {
      e = await levantar({ pasarela: { fallaPorcentaje: 100 } });
      const ana = await e.entrar(ANA);
      const r = await e.http().post('/api/inscripciones').set('authorization', `Bearer ${ana}`).send({ paralelos: ['ING-101-A'] }).expect(202);
      expect(r.body.mensaje).toContain('La pasarela de pago no respondió');
      await e.http().post(`/api/inscripciones/${r.body.id}/pago`).set('authorization', `Bearer ${ana}`).expect(503);
    });
  });

  it('Solución · S10 · el disyuntor se abre tras 5 fallas seguidas y deja de llamar al banco hasta el enfriamiento', async () => {
    let llamadas = 0;
    let ahora = 0;
    const caida: PasarelaPago = { cobrar: async () => (llamadas++, Promise.reject(new PasarelaNoDisponible('503', true))) };
    const protegida = new PasarelaProtegida(caida, { maxSimultaneos: 5, reintentos: 0, esperaBaseMs: 0, umbralDeFallas: 5, enfriamientoMs: 30_000, ahora: () => ahora });
    for (let i = 0; i < 5; i++) await expect(protegida.cobrar(1, 'x', `k${i}`)).rejects.toThrow('503');
    expect(protegida.estado).toBe('abierto');
    await expect(protegida.cobrar(1, 'x', 'k5')).rejects.toThrow('disyuntor abierto');
    expect(llamadas).toBe(5); // la sexta ni siquiera llegó al banco
    ahora = 30_000;
    expect(protegida.estado).toBe('semiabierto');
  });

  it('Solución · S10 · el compartimento limita los cobros simultáneos', async () => {
    let enCurso = 0;
    let maximo = 0;
    const lenta: PasarelaPago = {
      cobrar: async (monto) => {
        maximo = Math.max(maximo, ++enCurso);
        await new Promise((r) => setTimeout(r, 20));
        enCurso--;
        return { id: 'QR', estado: 'APROBADO', monto };
      },
    };
    const protegida = new PasarelaProtegida(lenta, { maxSimultaneos: 2, reintentos: 0, esperaBaseMs: 0, umbralDeFallas: 5, enfriamientoMs: 1 });
    await Promise.all([1, 2, 3, 4, 5, 6].map((i) => protegida.cobrar(i, 'x', `k${i}`)));
    expect(maximo).toBe(2);
  });

  it('Solución · S10 · el modelo de amenazas STRIDE revisa las seis categorías', () => {
    const stride = fs.readFileSync(path.join(RAIZ, 'docs/seguridad/stride.md'), 'utf8');
    for (const letra of ['**S**poofing', '**T**ampering', '**R**epudiation', '**I**nformation', '**D**enial', '**E**levation']) {
      expect(stride).toContain(letra);
    }
  });
});
