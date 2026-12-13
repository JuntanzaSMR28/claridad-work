import type { JobApplication } from '../domain/types';

function formatIcsDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
}

export function downloadFollowUpReminder(app: JobApplication, daysFromNow = 3): void {
  const start = new Date();
  start.setDate(start.getDate() + daysFromNow);
  start.setHours(9, 0, 0, 0);

  const end = new Date(start.getTime() + 30 * 60 * 1000);
  const summary = `Seguimiento vacante: ${app.role} (${app.company || 'Empresa'})`;
  const description = `Revisar estado del proceso en ClaridadWork. Canal: ${app.channel}. Etapa actual: ${app.stage}.`;

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ClaridadWork//PWA//ES',
    'BEGIN:VEVENT',
    `UID:claridadwork-${app.id ?? Date.now()}@local`,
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
  a.download = `seguimiento-${(app.company || 'vacante').toLowerCase().replace(/\s+/g, '-')}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
