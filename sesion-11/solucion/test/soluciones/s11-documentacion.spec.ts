// SESIÓN 11 · Documentar y evaluar arquitecturas — las soluciones
import * as fs from 'node:fs';
import * as path from 'node:path';
import { RAIZ } from '../ayudas/entorno';

const leer = (ruta: string) => fs.readFileSync(path.join(RAIZ, ruta), 'utf8');

describe('Sesión 11 · Documentación', () => {
  it.each([
    ['docs/c4/01-contexto.md', 'C4Context'],
    ['docs/c4/02-contenedores.md', 'C4Container'],
    ['docs/c4/03-componentes.md', 'C4Component'],
  ])('Solución · S11 · %s es un diagrama C4 escrito como código (Mermaid)', (archivo, tipo) => {
    expect(leer(archivo)).toContain('```mermaid\n' + tipo);
  });

  it('Solución · S11 · las vistas 4+1 nombran sus cinco vistas', () => {
    const vistas = leer('docs/arquitectura/vistas-4+1.md');
    for (const vista of ['**Lógica**', '**Desarrollo**', '**Proceso**', '**Física**', '**+1 · Escenarios**']) {
      expect(vista && vistas).toContain(vista);
    }
  });

  it('Solución · S11 · hay al menos 2 fitness functions y corren con pnpm fitness', () => {
    const fitness = leer('test/arquitectura/fitness.spec.ts');
    expect((fitness.match(/it\('Fitness · /g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(JSON.parse(leer('package.json')).scripts.fitness).toBe('jest --selectProjects arquitectura');
  });

  it('Solución · S11 · el dossier enlaza archivos que existen', () => {
    const indice = leer('docs/README.md');
    const enlaces = [...indice.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]);
    expect(enlaces.filter((e) => !fs.existsSync(path.join(RAIZ, 'docs', e)))).toEqual([]);
  });
});
