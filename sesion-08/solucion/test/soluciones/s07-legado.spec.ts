// SESIÓN 7 · Refactorización hacia mejor arquitectura — las soluciones
import { Inject, Injectable } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  codigoParaElLegado,
  estadoDeCupo,
  siglaDeCupo,
  traducirKardex,
} from '../../src/historial/infraestructura/sistema-academico.acl';
import { PagosModule } from '../../src/pagos/pagos.module';
import { PagosService } from '../../src/pagos/pagos.service';
import { PASARELA } from '../../src/pagos/pasarela';
import { archivosTs, fuente } from '../ayudas/entorno';

describe('Sesión 7 · Legado y módulos', () => {
  it('Solución · S7 · la capa anticorrupción traduce el modelo del legado al lenguaje de Cupo', () => {
    expect(codigoParaElLegado('2025-1004')).toBe('20251004');
    expect(siglaDeCupo('SIS111')).toBe('SIS-111');
    expect(['APROB', 'REPROB', 'ABAND', 'CONV'].map(estadoDeCupo)).toEqual(['APROBADA', 'REPROBADA', 'ABANDONADA', 'CONVALIDADA']);

    const kardex = traducirKardex('COD_EST;SIGLA;NOTA;ESTADO;GESTION\n20251004;SIS111;0;CONV;2025-2\n20251004;MAT101;38;REPROB;2026-1\n');
    expect(kardex.materias[0]).toEqual({ sigla: 'SIS-111', nota: 0, estado: 'CONVALIDADA', gestion: '2025-2' });
    expect(kardex.siglasAprobadas()).toEqual(['SIS-111']); // convalidada cuenta como aprobada
  });

  it('Solución · S7 · si el legado manda algo que no conocemos, la capa anticorrupción falla con un mensaje claro', () => {
    expect(() => estadoDeCupo('EQUIV')).toThrow('Estado del sistema académico no reconocido: "EQUIV"');
    expect(() => siglaDeCupo('sis-111')).toThrow('Sigla del sistema académico no reconocida: "sis-111"');
  });

  it('Solución · S7 · el modelo del legado vive en un solo archivo: la capa anticorrupción', () => {
    const conModeloDelLegado = archivosTs('src').filter((f) => /\b(APROB|REPROB|ABAND|CONV)\b/.test(fuente(f)));
    expect(conModeloDelLegado).toEqual(['src/historial/infraestructura/sistema-academico.acl.ts']);
    const traducenSiglas = archivosTs('src').filter((f) => /\.slice\(0, 3\)|replace\('-', ''\)/.test(fuente(f)));
    expect(traducenSiglas).toEqual([]);
  });

  it('Solución · S7 · cada contexto es un módulo de Nest; AppModule solo los reúne', () => {
    const modulos = archivosTs('src').filter((f) => f.endsWith('.module.ts') && f !== 'src/app.module.ts');
    expect(modulos.sort()).toEqual([
      'src/auth/identidad.module.ts',
      'src/config/configuracion.module.ts',
      'src/eventos/eventos.module.ts',
      'src/historial/historial.module.ts',
      'src/inscripciones/inscripciones.module.ts',
      'src/notificaciones/notificaciones.module.ts',
      'src/oferta/oferta.module.ts',
      'src/pagos/pagos.module.ts',
      'src/reportes/reportes.module.ts',
    ]);
    expect(fuente('src/app.module.ts')).not.toMatch(/providers:|controllers:/);
  });

  it('Solución · S7 · un módulo solo deja usar lo que exporta: la pasarela es privada de Pagos', async () => {
    @Injectable()
    class UsaPagos {
      constructor(readonly pagos: PagosService) {}
    }
    @Injectable()
    class Intruso {
      constructor(@Inject(PASARELA) readonly pasarela: unknown) {}
    }
    const permitido = await Test.createTestingModule({ imports: [PagosModule], providers: [UsaPagos] }).compile();
    expect(permitido.get(UsaPagos).pagos).toBeInstanceOf(PagosService);
    await expect(Test.createTestingModule({ imports: [PagosModule], providers: [Intruso] }).compile()).rejects.toThrow(
      /can't resolve dependencies of the Intruso/,
    );
  });
});
