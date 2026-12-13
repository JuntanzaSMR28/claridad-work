import type { CandidateProfile, WebVerificationResult } from '../domain/types';

export interface VerifyVacancyPayload {
  text?: string;
  sourceUrl?: string;
  imageBase64?: string;
  imageMimeType?: string;
  countryCode: 'CO' | 'GEN';
  city?: string;
}

export function resolveWorkerUrl(profile: CandidateProfile): string {
  const custom = profile.customWorkerUrl?.trim();
  if (custom) return custom.replace(/\/$/, '');
  const envUrl = import.meta.env.VITE_WORKER_URL as string | undefined;
  return (envUrl ?? '').trim().replace(/\/$/, '');
}

export async function requestWebVerification(
  payload: VerifyVacancyPayload,
  profile: CandidateProfile,
): Promise<WebVerificationResult> {
  const workerUrl = resolveWorkerUrl(profile);
  if (!workerUrl) {
    throw new Error(
      'No hay un Cloudflare Worker configurado. Puedes usar el análisis local gratis o configurar la URL del Worker en Mi Perfil.',
    );
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (profile.customGeminiKey?.trim()) {
    headers['X-Gemini-Key'] = profile.customGeminiKey.trim();
  }

  const response = await fetch(`${workerUrl}/api/analyze`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errBody = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(
      errBody?.error ||
        `El servicio de verificación respondió con error (${response.status}). Puedes continuar con el análisis local.`,
    );
  }

  return (await response.json()) as WebVerificationResult;
}
