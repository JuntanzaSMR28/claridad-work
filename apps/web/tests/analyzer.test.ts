import { describe, expect, it } from 'vitest';
import { analyzeVacancyLocally } from '../src/domain/analyzer';
import type { CandidateProfile } from '../src/domain/types';

const baseProfile: CandidateProfile = {
  id: 'default',
  name: 'Laura Gómez',
  city: 'Medellín',
  countryCode: 'CO',
  minSalaryCOP: 1_500_000,
  experienceYears: 2,
  openToRotatingShifts: false,
  skills: ['Excel', 'Facturación', 'Servicio al cliente'],
};

describe('analyzeVacancyLocally', () => {
  it('detecta cobro ilegal de exámenes médicos y correo gratuito', () => {
    const offer = `
      Cargo: Auxiliar Administrativo
      Empresa: Importante empresa del sector
      Ciudad: Medellín
      Salario: $1.600.000
      Interesados enviar hoja de vida a seleccion.rapida2026@gmail.com.
      Nota: El postulante debe pagar exámenes médicos de ingreso ($80.000) antes de la firma.
    `;

    const result = analyzeVacancyLocally(offer, baseProfile, 'https://bit.ly/oferta-x');
    const flagIds = result.redFlags.map((f) => f.id);

    expect(flagIds).toContain('cobro-ilegal');
    expect(flagIds).toContain('correo-gratuito');
    expect(flagIds).toContain('url-sospechosa');
    expect(flagIds).toContain('empresa-oculta');
    expect(result.extracted.salaryMonthlyCOP).toBe(1_600_000);
    expect(result.fitScore).toBeLessThan(70);
  });

  it('evalúa positivamente una vacante clara y alineada con el perfil', () => {
    const offer = `
      Cargo: Auxiliar de Facturación
      Empresa: Logística Andina S.A.S.
      Ciudad: Medellín
      Salario: $1.800.000 + prestaciones
      Requisitos: Manejo de Excel y facturación electrónica. Horario de oficina lunes a viernes.
      Contacto: talento@logisticaandina.com.co
    `;

    const result = analyzeVacancyLocally(
      offer,
      baseProfile,
      'https://co.computrabajo.com/ofertas-de-trabajo/auxiliar-facturacion',
    );

    expect(result.redFlags).toHaveLength(0);
    expect(result.fitScore).toBeGreaterThanOrEqual(85);
    expect(result.extracted.company).toBe('Logística Andina S.A.S.');
  });

  it('penaliza turnos rotativos si el candidato no tiene disponibilidad', () => {
    const offer = `
      Cargo: Operario de Bodega
      Empresa: Distribuciones del Norte
      Ciudad: Medellín
      Salario: $1.400.000
      Horario: Turnos rotativos domingo a domingo.
    `;

    const result = analyzeVacancyLocally(offer, baseProfile);
    expect(result.extracted.requiresRotatingShifts).toBe(true);
    expect(result.missingItems.some((m) => m.includes('turnos rotativos'))).toBe(true);
    expect(result.missingItems.some((m) => m.includes('debajo de tu mínimo'))).toBe(true);
  });
});
