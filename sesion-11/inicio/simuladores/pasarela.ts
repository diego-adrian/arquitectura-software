// Simulador de la PASARELA DE PAGO QR de un banco (ficticia).
// Tampoco la controlamos: tarda y a veces falla.
//
//   POST /cobros {"monto": 2870, "glosa": "...", "idempotencia": "INS-…"}
//        -> 201 {"id": "QR-...", "estado": "APROBADO", "monto": 2870}
//        Si llega otra vez la misma clave de idempotencia, devuelve EL MISMO cobro (200): nunca cobra dos veces.
//   GET  /cobros                                  -> lista de cobros recibidos (para revisar en clase)
//   POST /_config {"latenciaMs": 5000, "fallaPorcentaje": 100}  -> cambia el comportamiento en vivo
import { randomUUID } from 'node:crypto';
import * as http from 'node:http';

export interface OpcionesPasarela {
  latenciaMs?: number;
  fallaPorcentaje?: number;
}

interface CobroGuardado {
  id: string;
  monto: number;
  glosa: string;
  fecha: string;
}

export function crearPasarela(opciones: OpcionesPasarela = {}): http.Server {
  const config = {
    latenciaMs: opciones.latenciaMs ?? Number(process.env.PASARELA_LATENCIA_MS ?? 200),
    fallaPorcentaje: opciones.fallaPorcentaje ?? Number(process.env.PASARELA_FALLA_PCT ?? 0),
  };
  const cobros: CobroGuardado[] = [];
  const porClave = new Map<string, Promise<CobroGuardado | null>>();

  const responder = (res: http.ServerResponse, estado: number, cuerpo: unknown) => {
    if (res.writableEnded || res.destroyed) return; // el cliente ya se fue (por ejemplo, por timeout)
    res.writeHead(estado, { 'content-type': 'application/json' });
    res.end(JSON.stringify(cuerpo));
  };

  // Procesa un cobro nuevo: espera la latencia y lo aprueba (o falla según la configuración)
  const procesar = (monto: number, glosa: string) =>
    new Promise<CobroGuardado | null>((listo) =>
      setTimeout(() => {
        if (Math.random() * 100 < config.fallaPorcentaje) return listo(null);
        const cobro = { id: `QR-${randomUUID().slice(0, 8)}`, monto, glosa, fecha: new Date().toISOString() };
        cobros.push(cobro);
        listo(cobro);
      }, config.latenciaMs),
    );

  return http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://pasarela');
    let cuerpo = '';
    req.on('data', (parte) => (cuerpo += parte));
    req.on('end', async () => {
      const datos = cuerpo ? JSON.parse(cuerpo) : {};

      if (req.method === 'POST' && url.pathname === '/_config') {
        Object.assign(config, datos);
        return responder(res, 200, config);
      }
      if (req.method === 'GET' && url.pathname === '/cobros') {
        return responder(res, 200, cobros);
      }
      if (req.method !== 'POST' || url.pathname !== '/cobros') {
        return responder(res, 404, { error: 'no existe' });
      }
      if (!(typeof datos.monto === 'number' && datos.monto > 0)) {
        return responder(res, 400, { error: 'monto inválido' });
      }

      const clave: string | undefined = datos.idempotencia;
      const repetido = clave !== undefined && porClave.has(clave);
      const enCurso = repetido ? porClave.get(clave!)! : procesar(datos.monto, String(datos.glosa ?? ''));
      if (clave !== undefined && !repetido) porClave.set(clave, enCurso);

      const cobro = await enCurso;
      if (!cobro) {
        if (clave !== undefined) porClave.delete(clave); // falló: un reintento con la misma clave vuelve a intentar
        return responder(res, 503, { error: 'servicio no disponible' });
      }
      responder(res, repetido ? 200 : 201, { id: cobro.id, estado: 'APROBADO', monto: cobro.monto });
    });
  });
}
