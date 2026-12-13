import {
  FREE_EMAIL_DOMAINS,
  SUSPICIOUS_DOMAINS,
  TRUSTED_JOB_DOMAINS,
} from '../data/catalogs';
import type {
  CandidateProfile,
  EmployerType,
  ExtractedVacancyInfo,
  LocalAnalysisResult,
  RedFlag,
  VerificationLink,
} from './types';

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function extractEmail(text: string): string | undefined {
  const match = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  return match?.[0];
}

function extractPhone(text: string): string | undefined {
  const match = text.match(/(?:\+?57[\s-]?)?3\d{2}[\s-]?\d{3}[\s-]?\d{4}/);
  return match?.[0];
}

function extractSalary(text: string): { salaryText: string; salaryMonthlyCOP?: number } {
  const normalized = normalizeText(text);
  const copMatch = text.match(/\$\s*([\d.,]{5,12})/);
  if (copMatch) {
    const digits = Number(copMatch[1].replace(/[.,]/g, ''));
    if (Number.isFinite(digits) && digits >= 500000 && digits <= 50000000) {
      return {
        salaryText: `$${digits.toLocaleString('es-CO')} COP`,
        salaryMonthlyCOP: digits,
      };
    }
  }

  const millionMatch = normalized.match(/(\d+(?:[.,]\d+)?)\s*(?:millon|millones|m\b)/);
  if (millionMatch) {
    const val = Number(millionMatch[1].replace(',', '.')) * 1_000_000;
    if (Number.isFinite(val) && val >= 1_000_000 && val <= 30_000_000) {
      return {
        salaryText: `$${Math.round(val).toLocaleString('es-CO')} COP`,
        salaryMonthlyCOP: Math.round(val),
      };
    }
  }

  if (/\bsmmlv\b|\bsmlv\b|\bsalario minimo\b/.test(normalized)) {
    return {
      salaryText: '1 SMMLV + prestaciones',
      salaryMonthlyCOP: 1_423_500,
    };
  }

  return { salaryText: '' };
}

function extractLabeledValue(text: string, labels: string[]): string {
  for (const label of labels) {
    const regex = new RegExp(`(?:^|\\n)\\s*${label}\\s*[:\\-]\\s*([^\\n]{2,80})`, 'i');
    const match = text.match(regex);
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  return '';
}

function inferEmployerType(normalized: string): EmployerType {
  if (/call center|bpo|teleperformance|concentrix|konecta|emtelco|onelink|asesor.*telefon/.test(normalized)) {
    return 'bpo';
  }
  if (/temporal|est\b|obra o labor|adecco|manpower|activos|eficacia|tempo\b|mision/.test(normalized)) {
    return 'temporal';
  }
  if (/bancolombia|sura|epm|nutresa|exito|davivienda|alpina|bavaria|multinacional/.test(normalized)) {
    return 'corporativo';
  }
  return 'pyme';
}

export function extractVacancyInfo(text: string): ExtractedVacancyInfo {
  const normalized = normalizeText(text);
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const role =
    extractLabeledValue(text, ['cargo', 'vacante', 'puesto', 'posicion', 'perfil']) ||
    (lines[0] && lines[0].length <= 75 ? lines[0] : 'Vacante sin título claro');

  const rawCompany = extractLabeledValue(text, [
    'empresa',
    'compania',
    'compañia',
    'empleador',
    'temporal',
  ]);
  const company =
    rawCompany && !/importante empresa|confidencial|reconocida empresa/i.test(normalizeText(rawCompany))
      ? rawCompany
      : /importante empresa|confidencial|reconocida empresa/.test(normalized)
        ? 'Empresa confidencial'
        : '';

  const city =
    extractLabeledValue(text, ['ciudad', 'ubicacion', 'ubicación', 'sede']) ||
    (normalized.includes('medellin')
      ? 'Medellín'
      : normalized.includes('bogota')
        ? 'Bogotá'
        : normalized.includes('cali')
          ? 'Cali'
          : normalized.includes('barranquilla')
            ? 'Barranquilla'
            : '');

  const { salaryText, salaryMonthlyCOP } = extractSalary(text);

  return {
    role,
    company,
    city,
    salaryText,
    salaryMonthlyCOP,
    contactEmail: extractEmail(text),
    contactPhone: extractPhone(text),
    employerType: inferEmployerType(normalized),
    requiresRotatingShifts: /turnos rotativos|domingo a domingo|disponibilidad de tiempo completo|rotativo/.test(
      normalized,
    ),
  };
}

export function detectRedFlags(
  text: string,
  extracted: ExtractedVacancyInfo,
  sourceUrl?: string,
): RedFlag[] {
  const normalized = normalizeText(text);
  const flags: RedFlag[] = [];

  if (
    /(pagar|consignar|transferir|costo|valor).{0,45}(examen|examenes|curso|carnet|uniforme|capacitacion|inscripcion|documentos)/.test(
      normalized,
    ) ||
    /(examenes medicos|curso de manipulacion|certificado).{0,35}(corre por cuenta|debe pagar|pagar \$|consignar)/.test(
      normalized,
    )
  ) {
    flags.push({
      id: 'cobro-ilegal',
      severity: 'alta',
      title: 'Posible cobro al postulante',
      detail:
        'La oferta menciona pagos por exámenes, cursos o trámites. En Colombia los exámenes de ingreso los asume el empleador; nunca transfieras dinero para postularte.',
    });
  }

  if (
    /(gana desde casa|ingresos ilimitados|sin experiencia.{0,25}millon|trabaja 2 horas|cupos limitados hoy|inversion inicial)/.test(
      normalized,
    )
  ) {
    flags.push({
      id: 'promesa-irreal',
      severity: 'alta',
      title: 'Promesas de ingresos poco realistas o esquema encubierto',
      detail:
        'Frases como "ingresos ilimitados" o pagos altos sin experiencia suelen ocultar esquemas multinivel o ventas sin salario base.',
    });
  }

  if (extracted.contactEmail) {
    const domain = extracted.contactEmail.split('@')[1]?.toLowerCase() ?? '';
    if (FREE_EMAIL_DOMAINS.includes(domain)) {
      flags.push({
        id: 'correo-gratuito',
        severity: 'media',
        title: `Contacto desde correo gratuito (${domain})`,
        detail:
          'Si la oferta dice ser de una empresa mediana o grande pero recibe hojas de vida en Gmail/Hotmail, verifica en su web oficial antes de enviar documentos personales.',
      });
    }
  }

  if (sourceUrl && sourceUrl.trim()) {
    try {
      const hostname = new URL(sourceUrl.trim()).hostname.replace(/^www\./, '').toLowerCase();
      const isSuspicious = SUSPICIOUS_DOMAINS.some(
        (d) => hostname === d || hostname.endsWith(`.${d}`),
      );
      const isTrusted = TRUSTED_JOB_DOMAINS.some(
        (d) => hostname === d || hostname.endsWith(`.${d}`),
      );

      if (isSuspicious) {
        flags.push({
          id: 'url-sospechosa',
          severity: 'media',
          title: `Enlace acortado o formulario genérico (${hostname})`,
          detail:
            'Evita subir foto de cédula, datos bancarios o dirección exacta en formularios externos sin verificar primero que la empresa realmente abrió esa vacante.',
        });
      } else if (!isTrusted) {
        flags.push({
          id: 'dominio-externo',
          severity: 'info',
          title: `Portal o sitio externo (${hostname})`,
          detail:
            'No es uno de los portales masivos habituales. Confirma que el dominio coincida con la página oficial de la empresa.',
        });
      }
    } catch {
      flags.push({
        id: 'url-invalida',
        severity: 'info',
        title: 'El enlace pegado no tiene formato válido',
        detail: 'Revisa que la URL empiece por https:// para poder validar el dominio.',
      });
    }
  }

  if (!extracted.company || extracted.company === 'Empresa confidencial') {
    flags.push({
      id: 'empresa-oculta',
      severity: 'info',
      title: 'No se identifica el nombre de la empresa',
      detail:
        'Es común en temporales, pero antes de asistir a una entrevista presencial pide el nombre real de la compañía y la dirección exacta.',
    });
  }

  if (!extracted.salaryText) {
    flags.push({
      id: 'sin-salario',
      severity: 'info',
      title: 'No especifica salario',
      detail:
        'Anota preguntar el salario base y el tipo de contrato en el primer contacto por WhatsApp o llamada.',
    });
  }

  return flags;
}

export function buildVerificationLinks(company: string, role: string, countryCode: 'CO' | 'GEN'): VerificationLink[] {
  const cleanCompany = company.trim();
  const hasRealCompany = cleanCompany.length > 1 && cleanCompany !== 'Empresa confidencial';
  const queryTarget = hasRealCompany ? `"${cleanCompany}"` : `"${role.trim()}"`;

  const links: VerificationLink[] = [
    {
      label: 'Buscar reclamos o reportes en Google',
      url: `https://www.google.com/search?q=${encodeURIComponent(`${queryTarget} estafa OR reclamos OR experiencia empleo`)}`,
    },
    {
      label: 'Buscar empresa en LinkedIn',
      url: `https://www.linkedin.com/search/results/companies/?keywords=${encodeURIComponent(hasRealCompany ? cleanCompany : role)}`,
    },
  ];

  if (countryCode === 'CO') {
    links.unshift({
      label: 'Verificar registro legal en RUES (Colombia)',
      url: 'https://www.rues.org.co/',
    });
  }

  return links;
}

export function analyzeVacancyLocally(
  text: string,
  profile: CandidateProfile,
  sourceUrl?: string,
): LocalAnalysisResult {
  const extracted = extractVacancyInfo(text);
  const redFlags = detectRedFlags(text, extracted, sourceUrl);
  const normalized = normalizeText(text);

  let fitScore = 60;
  const fitReasons: string[] = [];
  const missingItems: string[] = [];

  if (extracted.salaryMonthlyCOP && profile.minSalaryCOP > 0) {
    if (extracted.salaryMonthlyCOP >= profile.minSalaryCOP) {
      fitScore += 15;
      fitReasons.push('El salario publicado cumple tu expectativa mínima.');
    } else {
      fitScore -= 20;
      missingItems.push(
        `El salario (${extracted.salaryText}) está por debajo de tu mínimo ($${profile.minSalaryCOP.toLocaleString('es-CO')} COP).`,
      );
    }
  }

  if (extracted.requiresRotatingShifts) {
    if (profile.openToRotatingShifts) {
      fitScore += 5;
      fitReasons.push('Requiere turnos rotativos y marcaste disponibilidad.');
    } else {
      fitScore -= 15;
      missingItems.push('La oferta pide turnos rotativos o fin de semana y marcaste que no tienes disponibilidad.');
    }
  }

  if (profile.city.trim() && extracted.city.trim()) {
    if (normalizeText(profile.city) === normalizeText(extracted.city)) {
      fitScore += 10;
      fitReasons.push(`Coincide con tu ciudad (${extracted.city}).`);
    } else if (!normalized.includes('remoto')) {
      fitScore -= 15;
      missingItems.push(`La oferta parece ser en ${extracted.city} y tu perfil está en ${profile.city}.`);
    }
  }

  const matchedSkills = profile.skills.filter((skill) => {
    const clean = normalizeText(skill.trim());
    return clean.length >= 2 && normalized.includes(clean);
  });

  if (matchedSkills.length > 0) {
    fitScore += Math.min(20, matchedSkills.length * 7);
    fitReasons.push(`Coincide con tus habilidades: ${matchedSkills.join(', ')}.`);
  }

  const highFlags = redFlags.filter((f) => f.severity === 'alta').length;
  if (highFlags > 0) {
    fitScore -= highFlags * 25;
    missingItems.push('Hay alertas de seguridad altas en el texto. Verifica antes de aplicar.');
  }

  fitScore = Math.max(0, Math.min(100, fitScore));

  return {
    extracted,
    redFlags,
    fitScore,
    fitReasons,
    missingItems,
    verificationLinks: buildVerificationLinks(extracted.company, extracted.role, profile.countryCode),
  };
}
