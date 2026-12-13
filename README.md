# ClaridadWork

**Demo pública (instalable como PWA en el celular):** https://juntanzasmr28.github.io/claridad-work/

Copiloto open-source e instalable en el celular (PWA) para acompañar a postulantes en procesos de selección (pensado inicialmente para perfiles administrativos y operativos en Colombia, adaptable a cualquier país).

## Qué resuelve
- **Escáner de vacantes (texto o pantallazo):** pega texto, sube una imagen o pégala con `Ctrl+V`. Incluye **OCR local en español** (`tesseract.js` bajo demanda) para leer pantallazos gratis y sin API key, detector de banderas rojas comunes y cálculo de ajuste práctico contra tu perfil.
- **Verificación en internet en 1 sola petición (sin MCP):** mediante un Cloudflare Worker con **Gemini Flash + Google Search Grounding**, contrasta el texto o pantallazo contra la presencia pública de la empresa y la vacante, mostrando coincidencias, discrepancias y fuentes reales.
- **Seguimiento por etapas reales:** `Postulado → Contacto (WhatsApp/Llamada) → Pruebas psicotécnicas → Entrevista → Exámenes médicos → Contratado / Cerrado`.
- **Termómetro de tiempos y plantillas listas:** calcula días hábiles según el tipo de empleador (Temporal/EST, BPO, PYME o Corporativo) y genera mensajes listos para copiar y pegar en **WhatsApp** o correo, más recordatorios `.ics` para el calendario.
- **Privacidad y *Local-First*:** no exige crear cuenta. Tus postulaciones viven en tu navegador (`IndexedDB`) con respaldo exportable en JSON. Los pantallazos enviados al Worker se procesan en memoria y **nunca se almacenan**.

## Arquitectura

```text
claridad-work/
├── apps/
│   ├── web/        # PWA: React + TypeScript + Vite + Tailwind + Dexie + Vitest
│   └── worker/     # Cloudflare Worker: POST /api/analyze (Gemini Flash + Google Search)
├── .env.example
└── CONTRIBUTING.md
```

## Instalación rápida en local

Requisitos: Node.js 20+.

```bash
npm install
npm run dev:web
```

Con solo eso ya funciona el **100% del modo local** (escáner de texto, banderas rojas, tablero de seguimiento, termómetro, consejos y plantillas de WhatsApp).

### Activar la verificación web + pantallazos (opcional)

1. Crea `apps/worker/.dev.vars` con tu clave de Gemini (puedes obtenerla en Google AI Studio):
   ```env
   GEMINI_API_KEY=tu_clave_aqui
   ```
2. Levanta el Worker en otra terminal:
   ```bash
   npm run dev:worker
   ```
3. Crea `apps/web/.env.local`:
   ```env
   VITE_WORKER_URL=http://localhost:8787
   ```

También puedes configurar tu propia URL de Worker o API key directamente desde la pestaña **Mi Perfil** (modo BYOK).

## Pruebas y build

```bash
npm test
npm run typecheck
npm run build
```

## Despliegue gratuito sugerido
- **PWA (`apps/web`):** Vercel, Cloudflare Pages o GitHub Pages (`npm run build` → carpeta `apps/web/dist`).
- **API (`apps/worker`):** `cd apps/worker && npx wrangler secret put GEMINI_API_KEY && npx wrangler deploy`.
