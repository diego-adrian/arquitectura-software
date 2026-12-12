import * as path from 'node:path';

// La configuración de Cupo, leída y validada en UN solo lugar al arrancar.
export const CONFIGURACION = 'CONFIGURACION';

// Solo para desarrollo y pruebas. En producción (NODE_ENV=production) JWT_SECRET es obligatorio.
const SECRETO_DE_DESARROLLO = 'cupo-secreto-solo-para-desarrollo-no-usar-en-produccion';

export interface Configuracion {
  puerto: number;
  carpetaDatos: string;
  almacen: 'json' | 'sqlite';
  jwtSecreto: string;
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
  if (!env.JWT_SECRET && env.NODE_ENV === 'production') {
    throw new Error('Configuración inválida: en producción JWT_SECRET es obligatorio');
  }
  const jwtSecreto = env.JWT_SECRET ?? SECRETO_DE_DESARROLLO;
  if (jwtSecreto.length < 32) {
    throw new Error('Configuración inválida: JWT_SECRET debe tener al menos 32 caracteres');
  }
  return { puerto, almacen, jwtSecreto, carpetaDatos: env.CUPO_DATOS ?? path.join(process.cwd(), 'datos') };
}
