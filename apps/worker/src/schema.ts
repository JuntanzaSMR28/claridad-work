export interface AnalyzeRequestBody {
  text?: string;
  sourceUrl?: string;
  imageBase64?: string;
  imageMimeType?: string;
  countryCode?: 'CO' | 'GEN';
  city?: string;
}

export interface WebSource {
  title: string;
  url: string;
}

export interface WebVerificationResponse {
  companyFound: boolean | null;
  officialDomain: string | null;
  vacancyPubliclyFound: boolean | null;
  summary: string;
  matches: string[];
  discrepancies: string[];
  sources: WebSource[];
  extracted?: {
    role?: string;
    company?: string;
    city?: string;
    salaryText?: string;
    contactEmail?: string;
    contactPhone?: string;
    employerType?: 'temporal' | 'bpo' | 'pyme' | 'corporativo';
  };
}

export interface WorkerEnv {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  ALLOWED_ORIGINS?: string;
  DAILY_LIMIT_PER_IP?: string;
}
