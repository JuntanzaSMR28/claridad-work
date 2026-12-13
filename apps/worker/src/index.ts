import { analyzeWithGemini } from './gemini.ts';
import type { AnalyzeRequestBody, WorkerEnv } from './schema.ts';

const MAX_IMAGE_BASE64_CHARS = 2_200_000; // ~1.6 MB max payload
const ipQuotaMap = new Map<string, { day: string; count: number }>();

function buildCorsHeaders(request: Request, env: WorkerEnv): Record<string, string> {
  const origin = request.headers.get('Origin') || '';
  const allowedList = (env.ALLOWED_ORIGINS || '*')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  const allowOrigin =
    allowedList.includes('*') || allowedList.includes(origin) ? origin || '*' : allowedList[0] || '*';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Gemini-Key',
  };
}

function jsonResponse(
  payload: unknown,
  status: number,
  corsHeaders: Record<string, string>,
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders,
    },
  });
}

function consumeSharedQuota(ip: string, dailyLimit: number): boolean {
  const today = new Date().toISOString().slice(0, 10);
  const current = ipQuotaMap.get(ip);
  if (!current || current.day !== today) {
    ipQuotaMap.set(ip, { day: today, count: 1 });
    return true;
  }
  if (current.count >= dailyLimit) {
    return false;
  }
  current.count += 1;
  return true;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const corsHeaders = buildCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return jsonResponse({ ok: true, service: 'claridad-work-api' }, 200, corsHeaders);
    }

    if (url.pathname !== '/api/analyze' || request.method !== 'POST') {
      return jsonResponse({ error: 'Ruta no encontrada.' }, 404, corsHeaders);
    }

    let body: AnalyzeRequestBody;
    try {
      body = (await request.json()) as AnalyzeRequestBody;
    } catch {
      return jsonResponse({ error: 'El cuerpo de la petición no es un JSON válido.' }, 400, corsHeaders);
    }

    if (!body.text?.trim() && !body.imageBase64) {
      return jsonResponse(
        { error: 'Debes enviar el texto de la vacante o un pantallazo en base64.' },
        400,
        corsHeaders,
      );
    }

    if (body.imageBase64 && body.imageBase64.length > MAX_IMAGE_BASE64_CHARS) {
      return jsonResponse(
        { error: 'La imagen supera el tamaño permitido. Intenta con un pantallazo más ligero.' },
        413,
        corsHeaders,
      );
    }

    const byokKey = request.headers.get('X-Gemini-Key')?.trim();
    const apiKey = byokKey || env.GEMINI_API_KEY?.trim();

    if (!apiKey) {
      return jsonResponse(
        {
          error:
            'No hay GEMINI_API_KEY configurada en el Worker. Usa el análisis local gratis o configura tu propia clave en Mi Perfil.',
        },
        503,
        corsHeaders,
      );
    }

    // Apply per-IP daily quota only when using the shared server key
    if (!byokKey) {
      const ip = request.headers.get('CF-Connecting-IP') || 'local';
      const limit = Number(env.DAILY_LIMIT_PER_IP || '5') || 5;
      if (!consumeSharedQuota(ip, limit)) {
        return jsonResponse(
          {
            error: `Alcanzaste el límite diario de ${limit} verificaciones web compartidas. Puedes seguir usando el análisis local gratis o poner tu propia Gemini API Key en Mi Perfil.`,
          },
          429,
          corsHeaders,
        );
      }
    }

    try {
      const model = env.GEMINI_MODEL || 'gemini-2.5-flash';
      const result = await analyzeWithGemini({ body, apiKey, model });
      return jsonResponse(result, 200, corsHeaders);
    } catch (err) {
      return jsonResponse(
        {
          error:
            err instanceof Error
              ? err.message
              : 'No fue posible completar la verificación en internet.',
        },
        502,
        corsHeaders,
      );
    }
  },
};
