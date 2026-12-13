import type { AnalyzeRequestBody, WebSource, WebVerificationResponse } from './schema';

interface GeminiGroundingChunk {
  web?: {
    uri?: string;
    title?: string;
  };
}

interface GeminiApiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
    groundingMetadata?: {
      groundingChunks?: GeminiGroundingChunk[];
    };
  }>;
  error?: {
    message?: string;
  };
}

const SYSTEM_INSTRUCTIONS = `Eres un analista objetivo de vacantes laborales para ClaridadWork.
Tu tarea en UNA sola respuesta es:
1. Extraer datos clave del texto o pantallazo de la vacante (cargo, empresa/temporal, ciudad, salario, correo o teléfono de contacto, tipo de empleador: temporal | bpo | pyme | corporativo).
2. Usar Google Search para verificar información preliminar pública de la empresa (si existe, cuál es su dominio web oficial) y si la vacante aparece publicada públicamente en portales o en su web.
3. Comparar lo que dice el texto/pantallazo contra lo encontrado en internet: listar coincidencias y discrepancias (por ejemplo: dominio oficial vs. correo gratuito, empresa sin rastro web, señales de riesgo).

Reglas estrictas:
- NUNCA afirmes "100% estafa" ni "100% verificada". Reporta hechos observables, coincidencias y discrepancias.
- Si una PYME no publica la vacante en Google, indícalo como "no visible públicamente", no como prueba de fraude.
- Responde ÚNICAMENTE con un objeto JSON válido (sin texto adicional fuera del JSON) con esta forma exacta:
{
  "companyFound": true | false | null,
  "officialDomain": "ejemplo.com" | null,
  "vacancyPubliclyFound": true | false | null,
  "summary": "Resumen claro en español de 2-3 frases.",
  "matches": ["coincidencia 1"],
  "discrepancies": ["discrepancia o alerta 1"],
  "extracted": {
    "role": "",
    "company": "",
    "city": "",
    "salaryText": "",
    "contactEmail": "",
    "contactPhone": "",
    "employerType": "temporal" | "bpo" | "pyme" | "corporativo"
  }
}`;

function parseJsonSafely(rawText: string): Partial<WebVerificationResponse> {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  const slice = firstBrace >= 0 && lastBrace > firstBrace ? cleaned.slice(firstBrace, lastBrace + 1) : cleaned;
  return JSON.parse(slice) as Partial<WebVerificationResponse>;
}

export async function analyzeWithGemini(params: {
  body: AnalyzeRequestBody;
  apiKey: string;
  model: string;
}): Promise<WebVerificationResponse> {
  const { body, apiKey, model } = params;
  const parts: Array<Record<string, unknown>> = [];

  const contextLines = [
    `País de referencia: ${body.countryCode === 'CO' ? 'Colombia' : 'Genérico'}`,
    body.city ? `Ciudad del postulante: ${body.city}` : '',
    body.sourceUrl ? `Enlace de la oferta: ${body.sourceUrl}` : '',
    body.text ? `Texto de la oferta:\n${body.text}` : 'Analiza la imagen adjunta de la vacante.',
  ].filter(Boolean);

  parts.push({ text: contextLines.join('\n\n') });

  if (body.imageBase64) {
    parts.push({
      inline_data: {
        mime_type: body.imageMimeType || 'image/jpeg',
        data: body.imageBase64,
      },
    });
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: SYSTEM_INSTRUCTIONS }] },
      contents: [{ role: 'user', parts }],
      tools: [{ google_search: {} }],
      generationConfig: {
        temperature: 0.2,
      },
    }),
  });

  const data = (await res.json()) as GeminiApiResponse;

  if (!res.ok) {
    throw new Error(data.error?.message || `Error al consultar Gemini (${res.status}).`);
  }

  const candidate = data.candidates?.[0];
  const rawText = candidate?.content?.parts?.map((p) => p.text ?? '').join('\n').trim() ?? '';
  if (!rawText) {
    throw new Error('El modelo no devolvió contenido analizable.');
  }

  const parsed = parseJsonSafely(rawText);

  const chunks = candidate?.groundingMetadata?.groundingChunks ?? [];
  const sources: WebSource[] = [];
  const seenUrls = new Set<string>();
  for (const chunk of chunks) {
    const uri = chunk.web?.uri;
    if (uri && !seenUrls.has(uri)) {
      seenUrls.add(uri);
      sources.push({
        title: chunk.web?.title || uri,
        url: uri,
      });
    }
  }

  return {
    companyFound: typeof parsed.companyFound === 'boolean' ? parsed.companyFound : null,
    officialDomain: typeof parsed.officialDomain === 'string' ? parsed.officialDomain : null,
    vacancyPubliclyFound:
      typeof parsed.vacancyPubliclyFound === 'boolean' ? parsed.vacancyPubliclyFound : null,
    summary:
      typeof parsed.summary === 'string' && parsed.summary.trim()
        ? parsed.summary.trim()
        : 'Se completó la revisión preliminar con la información disponible.',
    matches: Array.isArray(parsed.matches) ? parsed.matches.map(String) : [],
    discrepancies: Array.isArray(parsed.discrepancies) ? parsed.discrepancies.map(String) : [],
    sources,
    extracted: parsed.extracted,
  };
}
