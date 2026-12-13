import type { ApplicationStage, ContactChannel, EmployerType } from '../domain/types';

export interface StageDefinition {
  id: ApplicationStage;
  label: string;
  shortLabel: string;
  tips: string[];
}

export const STAGES: StageDefinition[] = [
  {
    id: 'postulado',
    label: 'Postulado',
    shortLabel: 'Postulado',
    tips: [
      'Guarda el texto o pantallazo de la oferta: muchas empresas borran el salario publicado antes de llamar.',
      'Si aplicaste por portal, revisa si el anuncio pide algún requisito duro (horarios, experiencia o ubicación).',
      'Evita aplicar a 20 ofertas iguales sin registro: prioriza las que tienen empresa identificada y salario claro.',
    ],
  },
  {
    id: 'contacto',
    label: 'Contacto (WhatsApp / Llamada)',
    shortLabel: 'Contacto',
    tips: [
      'Confirma el nombre real de la empresa contratante (no solo la temporal) y la dirección exacta antes de desplazarte.',
      'Pregunta el rango salarial base y si hay comisiones o auxilios extralegales.',
      'Nunca envíes dinero ni pagues exámenes o cursos por adelantado para avanzar.',
    ],
  },
  {
    id: 'psicotecnicas',
    label: 'Pruebas psicotécnicas',
    shortLabel: 'Pruebas',
    tips: [
      'Hazlas desde un lugar tranquilo y con buena conexión; muchas plataformas cronometran cada bloque.',
      'Responde con coherencia: varias pruebas repiten la misma pregunta con otras palabras para medir consistencia.',
      'Al terminar, escribe un mensaje corto al reclutador confirmando que ya completaste la prueba.',
    ],
  },
  {
    id: 'entrevista',
    label: 'Entrevista (grupal o individual)',
    shortLabel: 'Entrevista',
    tips: [
      'Prepara una respuesta de 60 segundos sobre tu experiencia más relevante y qué herramientas manejas (Excel, caja, CRM, bodega).',
      'En entrevista grupal, escucha antes de hablar y aporta soluciones concretas sin interrumpir.',
      'Al final pregunta: tipo de contrato (obra o labor, fijo, indefinido), horario exacto y cuándo estiman dar respuesta.',
    ],
  },
  {
    id: 'examenes',
    label: 'Exámenes médicos / Documentos',
    shortLabel: 'Exámenes',
    tips: [
      'En Colombia, el costo de los exámenes médicos de ingreso lo asume el empleador, nunca el postulante.',
      'Verifica la orden médica y la IPS asignada antes de asistir.',
      'No renuncies a tu trabajo actual hasta tener carta de oferta o contrato firmado.',
    ],
  },
  {
    id: 'contratado',
    label: 'Contratado',
    shortLabel: 'Contratado',
    tips: [
      'Lee con calma tu contrato antes de firmar: salario base, fecha de inicio, periodo de prueba y afiliaciones (EPS, ARL, pensión).',
      'Guarda una copia firmada del contrato y el desprendible de afiliación a seguridad social.',
    ],
  },
  {
    id: 'descartado',
    label: 'Cerrado / Sin respuesta',
    shortLabel: 'Cerrado',
    tips: [
      'Si no te respondieron tras el seguimiento, archiva la vacante y mueve tu energía a procesos activos.',
      'Anota qué preguntaron en este proceso para llegar más preparado al siguiente.',
    ],
  },
];

export interface EmployerTimelineRule {
  label: string;
  normalMaxDays: number;
  followUpMaxDays: number;
  description: string;
}

export const EMPLOYER_TIMELINES: Record<EmployerType, EmployerTimelineRule> = {
  temporal: {
    label: 'Temporal / EST',
    normalMaxDays: 3,
    followUpMaxDays: 7,
    description: 'Suelen responder rápido (2–4 días hábiles) por rotación alta.',
  },
  bpo: {
    label: 'BPO / Call Center',
    normalMaxDays: 3,
    followUpMaxDays: 7,
    description: 'Procesos masivos rápidos (1–4 días hábiles) casi siempre por WhatsApp.',
  },
  pyme: {
    label: 'PYME / Empresa local',
    normalMaxDays: 5,
    followUpMaxDays: 10,
    description: 'Suelen tardar entre 5 y 10 días hábiles mientras revisan hojas de vida.',
  },
  corporativo: {
    label: 'Empresa grande / Corporativo',
    normalMaxDays: 10,
    followUpMaxDays: 20,
    description: 'Múltiples filtros internos; es normal esperar entre 2 y 4 semanas.',
  },
};

export const CHANNELS: { id: ContactChannel; label: string }[] = [
  { id: 'computrabajo', label: 'Computrabajo' },
  { id: 'magneto', label: 'Magneto' },
  { id: 'elempleo', label: 'Elempleo' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'correo', label: 'Correo' },
  { id: 'otro', label: 'Otro' },
];

export const TRUSTED_JOB_DOMAINS = [
  'computrabajo.com',
  'computrabajo.com.co',
  'magneto365.com',
  'elempleo.com',
  'linkedin.com',
  'comfama.com',
  'serviciodeempleo.gov.co',
  'indeed.com',
  'co.indeed.com',
  'torre.ai',
  'bumeran.com',
  'trabajando.com',
];

export const SUSPICIOUS_DOMAINS = [
  'bit.ly',
  'tinyurl.com',
  't.co',
  'rb.gy',
  'cutt.ly',
  'forms.gle',
  'docs.google.com',
];

export const FREE_EMAIL_DOMAINS = [
  'gmail.com',
  'hotmail.com',
  'outlook.com',
  'yahoo.com',
  'live.com',
  'icloud.com',
];

export function buildFollowUpMessage(params: {
  channel: 'whatsapp' | 'correo';
  tone: 'seguimiento' | 'cierre';
  role: string;
  company: string;
  candidateName: string;
}): string {
  const name = params.candidateName.trim() || 'Tu nombre';
  const role = params.role.trim() || 'la vacante';
  const company = params.company.trim() || 'la empresa';

  if (params.tone === 'seguimiento') {
    if (params.channel === 'whatsapp') {
      return `Hola, buen día. Soy ${name}, me postulé recientemente al cargo de ${role} en ${company}. Quería confirmar si el proceso sigue abierto y si requieren algún dato adicional de mi parte. ¡Muchas gracias!`;
    }
    return `Asunto: Seguimiento postulación - ${role} (${name})\n\nHola, equipo de selección de ${company}:\n\nEspero que estén muy bien. Me postulé al cargo de ${role} y quería confirmar el estado actual del proceso o si requieren información adicional de mi parte.\n\nQuedo atento(a). Muchas gracias por su tiempo.\n\nSaludos,\n${name}`;
  }

  if (params.channel === 'whatsapp') {
    return `Hola, buen día. Soy ${name}, participé en el proceso para ${role} en ${company}. Como han pasado varios días, quería saber si la vacante ya se cerró para actualizar mi agenda. Agradezco mucho tu confirmación.`;
  }
  return `Asunto: Consulta estado de vacante - ${role} (${name})\n\nHola, equipo de ${company}:\n\nLes escribo brevemente para saber si el proceso de selección para ${role} ya finalizó. Agradezco mucho cualquier confirmación para organizar mis postulaciones.\n\nUn saludo,\n${name}`;
}
