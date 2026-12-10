import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

// Las contraseñas NUNCA se guardan. Se guarda un hash con sal hecho con scrypt (viene en Node):
//   scrypt$<sal>$<hash>
// La sal hace que dos usuarios con la misma contraseña tengan hashes distintos.
// scrypt es lento a propósito: probar millones de contraseñas cuesta caro.

export function hashDeContrasena(clave: string, sal = randomBytes(8).toString('hex')): string {
  return `scrypt$${sal}$${scryptSync(clave, sal, 32).toString('hex')}`;
}

export function contrasenaCorrecta(clave: string, guardada: string | undefined): boolean {
  const [algoritmo, sal, hash] = (guardada ?? '').split('$');
  if (algoritmo !== 'scrypt' || !sal || !hash) {
    return false;
  }
  const calculado = scryptSync(clave, sal, 32);
  const esperado = Buffer.from(hash, 'hex');
  // timingSafeEqual tarda lo mismo acierte o no: no deja adivinar el hash midiendo tiempos
  return esperado.length === calculado.length && timingSafeEqual(calculado, esperado);
}
