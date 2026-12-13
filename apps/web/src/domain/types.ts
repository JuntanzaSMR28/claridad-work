export type EmployerType = 'temporal' | 'bpo' | 'pyme' | 'corporativo';

export type ApplicationStage =
  | 'postulado'
  | 'contacto'
  | 'psicotecnicas'
  | 'entrevista'
  | 'examenes'
  | 'contratado'
  | 'descartado';

export type ContactChannel =
  | 'whatsapp'
  | 'computrabajo'
  | 'magneto'
  | 'elempleo'
  | 'linkedin'
  | 'correo'
  | 'otro';

export type CountryCode = 'CO' | 'GEN';

export type Severity = 'alta' | 'media' | 'info';

export interface RedFlag {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
}

export interface ExtractedVacancyInfo {
  role: string;
  company: string;
  city: string;
  salaryText: string;
  salaryMonthlyCOP?: number;
  contactEmail?: string;
  contactPhone?: string;
  employerType: EmployerType;
  requiresRotatingShifts: boolean;
}

export interface VerificationLink {
  label: string;
  url: string;
}

export interface LocalAnalysisResult {
  extracted: ExtractedVacancyInfo;
  redFlags: RedFlag[];
  fitScore: number;
  fitReasons: string[];
  missingItems: string[];
  verificationLinks: VerificationLink[];
}

export interface WebSource {
  title: string;
  url: string;
}

export interface WebVerificationResult {
  companyFound: boolean | null;
  officialDomain: string | null;
  vacancyPubliclyFound: boolean | null;
  summary: string;
  matches: string[];
  discrepancies: string[];
  sources: WebSource[];
  extracted?: Partial<ExtractedVacancyInfo>;
}

export interface CandidateProfile {
  id: 'default';
  name: string;
  city: string;
  countryCode: CountryCode;
  minSalaryCOP: number;
  experienceYears: number;
  openToRotatingShifts: boolean;
  skills: string[];
  customWorkerUrl?: string;
  customGeminiKey?: string;
}

export interface JobApplication {
  id?: number;
  role: string;
  company: string;
  city: string;
  employerType: EmployerType;
  channel: ContactChannel;
  sourceUrl?: string;
  contactInfo?: string;
  salaryText?: string;
  stage: ApplicationStage;
  createdAt: string;
  stageUpdatedAt: string;
  notes: string;
  redFlags: RedFlag[];
  webVerification?: WebVerificationResult;
}

export type ThermometerLevel = 'verde' | 'amarillo' | 'rojo' | 'cerrado';

export interface TimelineStatus {
  businessDays: number;
  level: ThermometerLevel;
  headline: string;
  actionHint: string;
}
