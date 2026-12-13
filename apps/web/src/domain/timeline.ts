import { EMPLOYER_TIMELINES } from '../data/catalogs';
import type { JobApplication, TimelineStatus } from './types';

export function countBusinessDays(fromIso: string, now: Date = new Date()): number {
  const start = new Date(fromIso);
  if (Number.isNaN(start.getTime())) return 0;

  const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const endDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (endDay <= startDay) return 0;

  let count = 0;
  const cursor = new Date(startDay);
  while (cursor < endDay) {
    cursor.setDate(cursor.getDate() + 1);
    const day = cursor.getDay();
    if (day !== 0 && day !== 6) {
      count += 1;
    }
  }
  return count;
}

export function evaluateApplicationStatus(
  app: JobApplication,
  now: Date = new Date(),
): TimelineStatus {
  const businessDays = countBusinessDays(app.stageUpdatedAt, now);

  if (app.stage === 'contratado') {
    return {
      businessDays,
      level: 'cerrado',
      headline: 'Proceso ganado',
      actionHint: 'Revisa los consejos de firma de contrato y seguridad social.',
    };
  }

  if (app.stage === 'descartado') {
    return {
      businessDays,
      level: 'cerrado',
      headline: 'Proceso cerrado',
      actionHint: 'Archivado para mantener foco en vacantes activas.',
    };
  }

  const rule = EMPLOYER_TIMELINES[app.employerType];

  if (businessDays <= rule.normalMaxDays) {
    return {
      businessDays,
      level: 'verde',
      headline: `En tiempo normal (${businessDays} día${businessDays === 1 ? '' : 's'} hábil${businessDays === 1 ? '' : 'es'})`,
      actionHint: `Para ${rule.label.toLowerCase()}, suele ser normal esperar hasta ${rule.normalMaxDays} días hábiles.`,
    };
  }

  if (businessDays <= rule.followUpMaxDays) {
    return {
      businessDays,
      level: 'amarillo',
      headline: `Momento de hacer seguimiento (${businessDays} días hábiles)`,
      actionHint: 'Envía un mensaje corto por WhatsApp o correo para confirmar si el proceso sigue activo.',
    };
  }

  return {
    businessDays,
    level: 'rojo',
    headline: `Probable silencio administrativo (${businessDays} días hábiles)`,
    actionHint: 'Envía un último mensaje de cierre elegante o marca el proceso como cerrado para no perder foco.',
  };
}
