// FITNESS FUNCTIONS de Cupo (Ford, Parsons y Kua · Building Evolutionary Architectures)
// Cada una convierte un objetivo de arquitectura en una prueba que corre en cada build.
// Si alguien rompe un objetivo (sin querer o "solo por esta vez"), el build lo dice.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { analizar } from '../../scripts/metricas';
import { rafaga } from '../../scripts/rafaga';
import { medirOferta } from '../../scripts/rendimiento';
import { archivosTs, fuente, RAIZ } from '../ayudas/entorno';

const imports = (f: string) => [...fuente(f).matchAll(/from '([^']+)'/g)].map((m) => m[1]);

describe('Fitness functions de Cupo', () => {
  it('Fitness · estructura · no hay ciclos de dependencias, ni entre archivos ni entre módulos', () => {
    const { ciclos, ciclosDeModulos } = analizar();
    expect({ ciclos, ciclosDeModulos }).toEqual({ ciclos: [], ciclosDeModulos: [] });
  });

  it('Fitness · límites · en el núcleo, las dependencias apuntan hacia adentro', () => {
    const violaciones = [
      ...archivosTs('src/inscripciones/dominio').flatMap((f) => imports(f).filter((i) => !i.startsWith('./')).map((i) => `${f} → ${i}`)),
      ...archivosTs('src/inscripciones/aplicacion').flatMap((f) => imports(f).filter((i) => /infraestructura|\/http\//.test(i)).map((i) => `${f} → ${i}`)),
    ];
    expect(violaciones).toEqual([]);
  });

  it('Fitness · límites · el modelo del sistema legado vive solo en la capa anticorrupción', () => {
    const conModeloDelLegado = archivosTs('src').filter((f) => /\b(APROB|REPROB|ABAND|CONV)\b/.test(fuente(f)));
    expect(conModeloDelLegado).toEqual(['src/historial/infraestructura/sistema-academico.acl.ts']);
  });

  it('Fitness · consistencia · bajo una ráfaga de 60 estudiantes por 10 cupos, el sobrecupo es 0', async () => {
    const r = await rafaga({ estudiantes: 60, cupo: 10, latenciaPasarelaMs: 20 });
    expect({ sobrecupo: r.sobrecupo, aceptadas: r.aceptadas }).toEqual({ sobrecupo: 0, aceptadas: 10 });
  }, 30_000);

  it('Fitness · rendimiento · el p95 de GET /api/oferta con 20 peticiones a la vez es menor a 250 ms', async () => {
    const r = await medirOferta({ peticiones: 200, concurrencia: 20 });
    expect(r.p95Ms).toBeLessThan(250);
  }, 30_000);

  it('Fitness · documentación · cada módulo de Nest aparece en el diagrama de componentes (C4 nivel 3)', () => {
    const diagrama = fs.readFileSync(path.join(RAIZ, 'docs/c4/03-componentes.md'), 'utf8');
    const modulos = archivosTs('src')
      .filter((f) => f.endsWith('.module.ts') && f !== 'src/app.module.ts')
      .map((f) => fuente(f).match(/export class (\w+Module)/)![1]);
    expect(modulos.filter((m) => !diagrama.includes(m))).toEqual([]);
  });
});
