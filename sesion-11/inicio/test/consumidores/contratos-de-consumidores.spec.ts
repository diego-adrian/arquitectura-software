// CONTRATOS GUIADOS POR EL CONSUMIDOR (consumer-driven contracts)
// Cada archivo de contratos/ lo escribe un equipo que USA la API de Cupo y dice qué necesita.
// Esta prueba recorre sus interacciones contra Cupo: si Cupo cambia algo que ese consumidor usa, falla.
//
// Cómo se lee el cuerpo esperado:
//   "texto" / "número"  -> el campo existe y es de ese tipo
//   cualquier otro valor -> tiene que ser exactamente ese valor
//   [ ]                 -> una lista vacía
//   [ modelo ]          -> una lista NO vacía donde cada elemento cumple el modelo
//   { … }               -> esos campos (puede haber más)
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Entorno, levantar, RAIZ } from '../ayudas/entorno';

function diferencias(real: unknown, esperado: unknown, ruta = 'cuerpo'): string[] {
  if (esperado === 'texto') return typeof real === 'string' ? [] : [`${ruta}: se esperaba texto y llegó ${JSON.stringify(real)}`];
  if (esperado === 'número') return typeof real === 'number' ? [] : [`${ruta}: se esperaba un número y llegó ${JSON.stringify(real)}`];
  if (Array.isArray(esperado)) {
    if (!Array.isArray(real)) return [`${ruta}: se esperaba una lista`];
    if (esperado.length === 0) return real.length === 0 ? [] : [`${ruta}: se esperaba una lista vacía`];
    if (real.length === 0) return [`${ruta}: se esperaba una lista con elementos`];
    return real.flatMap((elemento, i) => diferencias(elemento, esperado[0], `${ruta}[${i}]`));
  }
  if (esperado && typeof esperado === 'object') {
    if (!real || typeof real !== 'object') return [`${ruta}: se esperaba un objeto`];
    return Object.entries(esperado).flatMap(([clave, valor]) => diferencias((real as any)[clave], valor, `${ruta}.${clave}`));
  }
  return real === esperado ? [] : [`${ruta}: se esperaba ${JSON.stringify(esperado)} y llegó ${JSON.stringify(real)}`];
}

const contratos = fs
  .readdirSync(path.join(RAIZ, 'contratos'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(fs.readFileSync(path.join(RAIZ, 'contratos', f), 'utf8')));

describe.each(contratos)('Contrato de $consumidor con Cupo', (contrato) => {
  let e: Entorno;
  beforeEach(async () => (e = await levantar()));
  afterEach(() => e.cerrar());

  it.each<any>(contrato.interacciones)('Consumidor · $descripcion', async (interaccion) => {
    const token = await e.entrar(interaccion.estudiante);
    const metodo = interaccion.peticion.metodo.toLowerCase() as 'get';
    const r = await e.http()[metodo](interaccion.peticion.ruta).set('authorization', `Bearer ${token}`);
    expect({ estado: r.status, diferencias: diferencias(r.body, interaccion.respuesta.cuerpo) }).toEqual({
      estado: interaccion.respuesta.estado,
      diferencias: [],
    });
  });
});
