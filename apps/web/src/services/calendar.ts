import type { JobApplication } from '../domain/types';

function formatIcsDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
}

function escapeIcsText(value: unknown): string {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function sanitizeFileSlug(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'vacante'
  );
}

export function downloadFollowUpReminder(app: JobApplication, daysFromNow = 3): void {
  const start = new Date();
  start.setDate(start.getDate() + daysFromNow);
  start.setHours(9, 0, 0, 0);

  const end = new Date(start.getTime() + 30 * 60 * 1000);
  const safeId = String(app.id ?? Date.now()).replace(/[^a-zA-Z0-9_-]/g, '');
  const summary = escapeIcsText(`Seguimiento vacante: ${app.role} (${app.company || 'Empresa'})`);
  const description = escapeIcsText(
    `Revisar estado del proceso en ClaridadWork. Canal: ${app.channel}. Etapa actual: ${app.stage}.`,
  );

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ClaridadWork//PWA//ES',
    'BEGIN:VEVENT',
    `UID:claridadwork-${safeId || Date.now()}@local`,
    `DTSTAMP:${formatIcsDate(new Date())}`,
    `DTSTART:${formatIcsDate(start)}`,
    `DTEND:${formatIcsDate(end)}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `seguimiento-${sanitizeFileSlug(app.company || 'vacante')}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
