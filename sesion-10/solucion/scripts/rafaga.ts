// RÁFAGA: el primer día de inscripciones, en miniatura.
// Crea N estudiantes ficticios, deja SIS-111-A con un cupo chico y manda las N inscripciones A LA VEZ.
// Después cuenta cuántas entraron, cuántas se rechazaron por cupo y si hubo sobrecupo.
//
// Uso: pnpm rafaga                       (100 estudiantes, cupo 30)
//      RAFAGA_ESTUDIANTES=200 RAFAGA_CUPO=40 pnpm rafaga
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as fs from 'node:fs';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';
import { crearLegado } from '../simuladores/legado';
import { crearPasarela } from '../simuladores/pasarela';
import { hashDeContrasena } from '../src/auth/contrasenas';

export interface ResultadoRafaga {
  estudiantes: number;
  cupo: number;
  aceptadas: number;
  rechazadasPorCupo: number;
  otras: number;
  inscritosFinales: number;
  sobrecupo: number;
  p50Ms: number;
  p95Ms: number;
  totalMs: number;
}

const escuchar = (s: Server) => new Promise<string>((ok) => s.listen(0, () => ok(`http://127.0.0.1:${(s.address() as AddressInfo).port}`)));
const percentil = (ordenados: number[], p: number) => ordenados[Math.floor(p * (ordenados.length - 1))];

export async function rafaga({ estudiantes = 100, cupo = 30, latenciaPasarelaMs = 50 } = {}): Promise<ResultadoRafaga> {
  // 1. Datos temporales: la semilla + N estudiantes, y SIS-111-A con el cupo pedido
  const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'cupo-rafaga-'));
  fs.cpSync(path.join(__dirname, '..', 'datos-semilla'), datos, { recursive: true });
  const usuarios = JSON.parse(fs.readFileSync(path.join(datos, 'usuarios.json'), 'utf8'));
  const hashContrasena = hashDeContrasena('demo1234'); // uno para todos: scrypt es lento a propósito
  for (let i = 1; i <= estudiantes; i++) {
    usuarios.push({ id: `R-${i}`, codigo: `2026-${5000 + i}`, nombre: `Estudiante ${i}`, correo: `r${i}@estudiantes.cupo.test`, rol: 'estudiante', tipo: 'regular', hashContrasena });
  }
  fs.writeFileSync(path.join(datos, 'usuarios.json'), JSON.stringify(usuarios));
  const oferta = JSON.parse(fs.readFileSync(path.join(datos, 'oferta.json'), 'utf8'));
  oferta.paralelos.find((p: any) => p.id === 'SIS-111-A').cupo = cupo;
  fs.writeFileSync(path.join(datos, 'oferta.json'), JSON.stringify(oferta));
  process.env.CUPO_DATOS = datos;

  // 2. Los sistemas externos y Cupo, en este mismo proceso
  const legado = crearLegado({ latenciaMs: 0 });
  const pasarela = crearPasarela({ latenciaMs: latenciaPasarelaMs, fallaPorcentaje: 0 });
  process.env.LEGADO_URL = await escuchar(legado);
  process.env.PASARELA_URL = await escuchar(pasarela);
  const { AppModule } = require('../src/app.module');
  const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app: INestApplication = modulo.createNestApplication({ logger: false });
  await app.listen(0);
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}/api`;
  const json = { 'content-type': 'application/json' };
  const entrar = async (codigo: string) =>
    (await (await fetch(`${base}/login`, { method: 'POST', headers: json, body: JSON.stringify({ codigo, password: 'demo1234' }) })).json()).token;

  try {
    const tokens = await Promise.all(usuarios.filter((u: any) => u.id.startsWith('R-')).map((u: any) => entrar(u.codigo)));

    // 3. ¡La ráfaga! Todas las inscripciones al mismo tiempo
    const inicio = Date.now();
    const respuestas = await Promise.all(
      tokens.map(async (token) => {
        const t0 = Date.now();
        const r = await fetch(`${base}/inscripciones`, {
          method: 'POST',
          headers: { ...json, authorization: `Bearer ${token}` },
          body: JSON.stringify({ paralelos: ['SIS-111-A'] }),
        });
        return { estado: r.status, ms: Date.now() - t0 };
      }),
    );
    const totalMs = Date.now() - inicio;

    // 4. ¿Cuántos quedaron inscritos? (lo pregunta la Dirección)
    const reporte = await (await fetch(`${base}/reportes/ocupacion`, { headers: { authorization: `Bearer ${await entrar('DIR-SIS')}` } })).json();
    const inscritosFinales = reporte.paralelos.find((p: any) => p.id === 'SIS-111-A').inscritos;
    const tiempos = respuestas.map((r) => r.ms).sort((a, b) => a - b);
    return {
      estudiantes,
      cupo,
      aceptadas: respuestas.filter((r) => r.estado === 201).length,
      rechazadasPorCupo: respuestas.filter((r) => r.estado === 409).length,
      otras: respuestas.filter((r) => r.estado !== 201 && r.estado !== 409).length,
      inscritosFinales,
      sobrecupo: Math.max(inscritosFinales - cupo, 0),
      p50Ms: percentil(tiempos, 0.5),
      p95Ms: percentil(tiempos, 0.95),
      totalMs,
    };
  } finally {
    await app.close();
    for (const s of [legado, pasarela]) {
      s.closeAllConnections();
      await new Promise((ok) => s.close(ok));
    }
    fs.rmSync(datos, { recursive: true, force: true });
  }
}

if (require.main === module) {
  rafaga({ estudiantes: Number(process.env.RAFAGA_ESTUDIANTES ?? 100), cupo: Number(process.env.RAFAGA_CUPO ?? 30) }).then((r) => {
    console.log(`Ráfaga: ${r.estudiantes} estudiantes al mismo tiempo por ${r.cupo} cupos de SIS-111-A`);
    console.log(`  aceptadas (201):            ${r.aceptadas}`);
    console.log(`  rechazadas por cupo (409):  ${r.rechazadasPorCupo}`);
    console.log(`  otras respuestas:           ${r.otras}`);
    console.log(`  inscritos al final:         ${r.inscritosFinales}`);
    console.log(`  SOBRECUPO:                  ${r.sobrecupo}`);
  });
}
