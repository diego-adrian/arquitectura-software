import * as path from 'node:path';

// La configuración de Cupo, leída y validada en UN solo lugar al arrancar.
export const CONFIGURACION = 'CONFIGURACION';

export interface Configuracion {
  puerto: number;
  carpetaDatos: string;
  almacen: 'json' | 'sqlite';
}

export function leerConfiguracion(env: NodeJS.ProcessEnv = process.env): Configuracion {
  const almacen = env.ALMACEN ?? 'json';
  if (almacen !== 'json' && almacen !== 'sqlite') {
    throw new Error(`Configuración inválida: ALMACEN debe ser "json" o "sqlite" (llegó "${almacen}")`);
  }
  const puerto = Number(env.PUERTO ?? 3000);
  if (!Number.isInteger(puerto) || puerto <= 0) {
    throw new Error(`Configuración inválida: PUERTO debe ser un número entero positivo (llegó "${env.PUERTO}")`);
  }
  return { puerto, almacen, carpetaDatos: env.CUPO_DATOS ?? path.join(process.cwd(), 'datos') };
}
