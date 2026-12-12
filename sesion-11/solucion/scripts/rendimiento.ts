// Mide cuánto tarda GET /api/oferta con varias peticiones a la vez (en esta máquina, en memoria).
// Lo usa una fitness function como presupuesto de rendimiento.
//
// Uso: pnpm rendimiento            (200 peticiones, 20 a la vez)
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as fs from 'node:fs';
import { AddressInfo } from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';

export interface ResultadoRendimiento {
  peticiones: number;
  concurrencia: number;
  p50Ms: number;
  p95Ms: number;
  maxMs: number;
}

export async function medirOferta({ peticiones = 200, concurrencia = 20 } = {}): Promise<ResultadoRendimiento> {
  const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'cupo-rendimiento-'));
  fs.cpSync(path.join(__dirname, '..', 'datos-semilla'), datos, { recursive: true });
  process.env.CUPO_DATOS = datos;
  const { AppModule } = require('../src/app.module');
  const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app: INestApplication = modulo.createNestApplication({ logger: false });
  await app.listen(0);
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}/api`;
  try {
    const login = await fetch(`${base}/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ codigo: '2023-1001', password: 'demo1234' }),
    });
    const { token } = await login.json();
    const tiempos: number[] = [];
    let pendientes = peticiones;
    // `concurrencia` trabajadores que piden la oferta uno detrás de otro hasta completar `peticiones`
    await Promise.all(
      Array.from({ length: concurrencia }, async () => {
        while (pendientes-- > 0) {
          const t0 = performance.now();
          const r = await fetch(`${base}/oferta`, { headers: { authorization: `Bearer ${token}` } });
          await r.json();
          tiempos.push(performance.now() - t0);
        }
      }),
    );
    tiempos.sort((a, b) => a - b);
    const p = (q: number) => Math.round(tiempos[Math.floor(q * (tiempos.length - 1))]);
    return { peticiones, concurrencia, p50Ms: p(0.5), p95Ms: p(0.95), maxMs: Math.round(tiempos[tiempos.length - 1]) };
  } finally {
    await app.close();
    fs.rmSync(datos, { recursive: true, force: true });
  }
}

if (require.main === module) {
  medirOferta().then((r) => {
    console.log(`GET /api/oferta · ${r.peticiones} peticiones, ${r.concurrencia} a la vez`);
    console.log(`  p50: ${r.p50Ms} ms · p95: ${r.p95Ms} ms · máximo: ${r.maxMs} ms`);
  });
}
