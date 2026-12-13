import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import worker from './index.ts';
import type { WorkerEnv } from './schema.ts';

function loadDevVars(): Record<string, string> {
  const varsPath = resolve(process.cwd(), '.dev.vars');
  if (!existsSync(varsPath)) return {};
  const out: Record<string, string> = {};
  const lines = readFileSync(varsPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    out[key] = val;
  }
  return out;
}

const PORT = Number(process.env.PORT || 8787);

const server = createServer(async (req, res) => {
  try {
    const fileVars = loadDevVars();
    const env: WorkerEnv = {
      GEMINI_API_KEY: process.env.GEMINI_API_KEY || fileVars.GEMINI_API_KEY,
      GEMINI_MODEL: process.env.GEMINI_MODEL || fileVars.GEMINI_MODEL || 'gemini-2.5-flash',
      ALLOWED_ORIGINS:
        process.env.ALLOWED_ORIGINS || fileVars.ALLOWED_ORIGINS || 'http://localhost:5173',
      DAILY_LIMIT_PER_IP: process.env.DAILY_LIMIT_PER_IP || fileVars.DAILY_LIMIT_PER_IP || '5',
    };

    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }

    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (Array.isArray(v)) headers.set(k, v.join(', '));
      else if (typeof v === 'string') headers.set(k, v);
    }

    const method = req.method || 'GET';
    const url = `http://localhost:${PORT}${req.url || '/'}`;
    const webRequest = new Request(url, {
      method,
      headers,
      body: method === 'GET' || method === 'HEAD' ? undefined : Buffer.concat(chunks),
    });

    const webResponse = await worker.fetch(webRequest, env);
    res.statusCode = webResponse.status;
    webResponse.headers.forEach((value, key) => {
      res.setHeader(key, value);
    });
    const responseBuffer = Buffer.from(await webResponse.arrayBuffer());
    res.end(responseBuffer);
  } catch (err) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Error interno en el servidor local.',
      }),
    );
  }
});

server.listen(PORT, () => {
  console.log(`ClaridadWork API local lista en http://localhost:${PORT}`);
});
