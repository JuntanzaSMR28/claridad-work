import { describe, expect, it } from 'vitest';
import { countBusinessDays, evaluateApplicationStatus } from '../src/domain/timeline';
import type { JobApplication } from '../src/domain/types';

function makeApp(overrides: Partial<JobApplication>): JobApplication {
  return {
    role: 'Auxiliar Administrativo',
    company: 'Empresa Demo',
    city: 'Medellín',
    employerType: 'temporal',
    channel: 'computrabajo',
    stage: 'postulado',
    createdAt: '2026-12-01T10:00:00.000Z',
    stageUpdatedAt: '2026-12-01T10:00:00.000Z',
    notes: '',
    redFlags: [],
    ...overrides,
  };
}

describe('timeline', () => {
  it('cuenta solo días hábiles (lunes a viernes)', () => {
    // Viernes 4 dic 2026 a Martes 8 dic 2026 => lunes 7 y martes 8 = 2 días hábiles
    const days = countBusinessDays('2026-12-04T15:00:00.000Z', new Date('2026-12-08T15:00:00.000Z'));
    expect(days).toBe(2);
  });

  it('marca verde, amarillo y rojo según los días para una temporal', () => {
    const app = makeApp({
      employerType: 'temporal',
      stageUpdatedAt: '2026-12-01T15:00:00.000Z', // Martes
    });

    const green = evaluateApplicationStatus(app, new Date('2026-12-03T15:00:00.000Z')); // 2 días hábiles
    expect(green.level).toBe('verde');

    const yellow = evaluateApplicationStatus(app, new Date('2026-12-08T15:00:00.000Z')); // 5 días hábiles
    expect(yellow.level).toBe('amarillo');

    const red = evaluateApplicationStatus(app, new Date('2026-12-15T15:00:00.000Z')); // 10 días hábiles
    expect(red.level).toBe('rojo');
  });

  it('marca cerrado cuando está contratado o descartado', () => {
    const hired = evaluateApplicationStatus(
      makeApp({ stage: 'contratado' }),
      new Date('2026-12-20T15:00:00.000Z'),
    );
    expect(hired.level).toBe('cerrado');
  });
});
