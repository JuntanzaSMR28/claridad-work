import { useState, type ChangeEvent, type ClipboardEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  ImagePlus,
  Info,
  Loader2,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CHANNELS, EMPLOYER_TIMELINES } from '../../data/catalogs';
import { analyzeVacancyLocally } from '../../domain/analyzer';
import type {
  CandidateProfile,
  ContactChannel,
  EmployerType,
  JobApplication,
  LocalAnalysisResult,
  WebVerificationResult,
} from '../../domain/types';
import { compressScreenshot, type CompressedImage } from '../../services/imageCompressor';
import { extractTextFromImage } from '../../services/ocr';
import { requestWebVerification, resolveWorkerUrl } from '../../services/workerClient';

interface ScannerViewProps {
  profile: CandidateProfile;
  onSaveApplication: (app: Omit<JobApplication, 'id'>) => Promise<void>;
  onOpenProfile: () => void;
}

export function ScannerView({
  profile,
  onSaveApplication,
  onOpenProfile,
}: ScannerViewProps) {
  const [rawText, setRawText] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [screenshot, setScreenshot] = useState<CompressedImage | null>(null);

  const [localResult, setLocalResult] = useState<LocalAnalysisResult | null>(null);
  const [webResult, setWebResult] = useState<WebVerificationResult | null>(null);
  const [isVerifyingWeb, setIsVerifyingWeb] = useState(false);
  const [isRunningOcr, setIsRunningOcr] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [webError, setWebError] = useState('');

  // Editable fields before saving to tracker
  const [role, setRole] = useState('');
  const [company, setCompany] = useState('');
  const [city, setCity] = useState(profile.city);
  const [salaryText, setSalaryText] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [employerType, setEmployerType] = useState<EmployerType>('pyme');
  const [channel, setChannel] = useState<ContactChannel>('computrabajo');
  const [savedNotice, setSavedNotice] = useState(false);

  const loadImageFile = async (file: File) => {
    try {
      const compressed = await compressScreenshot(file);
      setScreenshot(compressed);
      setWebError('');
    } catch (err) {
      setWebError(err instanceof Error ? err.message : 'No se pudo cargar la imagen.');
    }
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await loadImageFile(file);
  };

  const handlePaste = async (e: ClipboardEvent<HTMLElement>) => {
    const items = Array.from(e.clipboardData.items);
    const imageItem = items.find((item) => item.type.startsWith('image/'));
    if (!imageItem) return;
    const file = imageItem.getAsFile();
    if (!file) return;
    e.preventDefault();
    await loadImageFile(file);
  };

  const applyExtractedToForm = (
    extracted: Partial<{
      role: string;
      company: string;
      city: string;
      salaryText: string;
      contactEmail: string;
      contactPhone: string;
      employerType: EmployerType;
    }>,
  ) => {
    if (extracted.role) setRole(extracted.role);
    if (extracted.company) setCompany(extracted.company);
    if (extracted.city) setCity(extracted.city);
    if (extracted.salaryText) setSalaryText(extracted.salaryText);
    if (extracted.contactPhone || extracted.contactEmail) {
      setContactInfo(extracted.contactPhone || extracted.contactEmail || '');
    }
    if (extracted.employerType) setEmployerType(extracted.employerType);
  };

  const runOcrOnScreenshot = async (): Promise<string> => {
    if (!screenshot) return '';
    setIsRunningOcr(true);
    setOcrProgress(0);
    setWebError('');
    try {
      const extractedText = await extractTextFromImage(screenshot.previewUrl, setOcrProgress);
      if (!extractedText) {
        setWebError(
          'No se detectó texto legible en el pantallazo. Intenta recortar solo la oferta o usar la verificación con IA.',
        );
        return '';
      }
      setRawText(extractedText);
      return extractedText;
    } catch (err) {
      setWebError(
        err instanceof Error ? err.message : 'No se pudo leer el texto de la imagen en local.',
      );
      return '';
    } finally {
      setIsRunningOcr(false);
    }
  };

  const runLocalAnalysis = async () => {
    let textToAnalyze = rawText.trim();
    if (!textToAnalyze && screenshot) {
      textToAnalyze = (await runOcrOnScreenshot()).trim();
    }
    if (!textToAnalyze) return;
    const analysis = analyzeVacancyLocally(textToAnalyze, profile, sourceUrl);
    setLocalResult(analysis);
    setSavedNotice(false);
    applyExtractedToForm(analysis.extracted);
  };

  const runWebVerification = async () => {
    if (!rawText.trim() && !screenshot) {
      setWebError('Pega el texto de la vacante o sube un pantallazo primero.');
      return;
    }

    if (rawText.trim()) {
      const analysis = analyzeVacancyLocally(rawText, profile, sourceUrl);
      setLocalResult(analysis);
      setSavedNotice(false);
      applyExtractedToForm(analysis.extracted);
    }

    setIsVerifyingWeb(true);
    setWebError('');
    setWebResult(null);

    try {
      const result = await requestWebVerification(
        {
          text: rawText.trim() || undefined,
          sourceUrl: sourceUrl.trim() || undefined,
          imageBase64: screenshot?.base64,
          imageMimeType: screenshot?.mimeType,
          countryCode: profile.countryCode,
          city: profile.city,
        },
        profile,
      );
      setWebResult(result);
      if (result.extracted) {
        applyExtractedToForm(result.extracted);
      }
    } catch (err) {
      setWebError(err instanceof Error ? err.message : 'Error al verificar en internet.');
    } finally {
      setIsVerifyingWeb(false);
    }
  };

  const handleSave = async () => {
    const now = new Date().toISOString();
    await onSaveApplication({
      role: role.trim() || 'Vacante sin título',
      company: company.trim() || 'Empresa sin confirmar',
      city: city.trim() || profile.city,
      employerType,
      channel,
      sourceUrl: sourceUrl.trim() || undefined,
      contactInfo: contactInfo.trim() || undefined,
      salaryText: salaryText.trim() || undefined,
      stage: 'postulado',
      createdAt: now,
      stageUpdatedAt: now,
      notes: '',
      redFlags: localResult?.redFlags ?? [],
      webVerification: webResult ?? undefined,
    });
    setSavedNotice(true);
  };

  const hasAnalysis = Boolean(localResult || webResult);
  const hasWorkerConfigured = Boolean(resolveWorkerUrl(profile));

  return (
    <div className="space-y-5">
      <section
        onPaste={handlePaste}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="mb-3">
          <h2 className="text-lg font-semibold text-slate-900">Escáner de vacante</h2>
          <p className="text-sm text-slate-600">
            Pega el texto de Computrabajo, Magneto o WhatsApp, o sube/pega un pantallazo (Ctrl+V)
            para revisar banderas rojas y contrastar la empresa en internet.
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Texto de la vacante
            </label>
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Ej: Cargo: Auxiliar Administrativo. Empresa: ... Salario: $1.600.000. Enviar HV a..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Link de la oferta (opcional)
              </label>
              <input
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://co.computrabajo.com/..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                O sube un pantallazo (WhatsApp / portal)
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
                <ImagePlus className="h-4 w-4 text-sky-600" />
                <span>{screenshot ? `Imagen lista (${screenshot.sizeKB} KB)` : 'Seleccionar imagen'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {screenshot && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <div className="flex items-center gap-3">
                <img
                  src={screenshot.previewUrl}
                  alt="Vista previa de pantallazo"
                  className="h-12 w-12 rounded-lg object-cover"
                />
                <div className="text-xs text-slate-600">
                  <p className="font-medium text-slate-800">
                    Pantallazo listo ({screenshot.sizeKB} KB)
                  </p>
                  <p>Privacidad: se procesa en memoria y no se guarda en servidor.</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void runOcrOnScreenshot()}
                  disabled={isRunningOcr}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  {isRunningOcr ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FileText className="h-3.5 w-3.5 text-sky-600" />
                  )}
                  {isRunningOcr ? `Leyendo ${ocrProgress}%` : 'Extraer texto (OCR)'}
                </button>
                <button
                  type="button"
                  onClick={() => setScreenshot(null)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
                  title="Quitar imagen"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
            <button
              type="button"
              onClick={() => void runLocalAnalysis()}
              disabled={isRunningOcr || (!rawText.trim() && !screenshot)}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isRunningOcr ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {isRunningOcr
                ? `Leyendo pantallazo (${ocrProgress}%)...`
                : 'Analizar local (gratis / offline)'}
            </button>

            {hasWorkerConfigured && (
              <button
                type="button"
                onClick={runWebVerification}
                disabled={isVerifyingWeb || (!rawText.trim() && !screenshot)}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isVerifyingWeb ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Globe className="h-4 w-4" />
                )}
                {isVerifyingWeb ? 'Verificando en internet...' : 'Verificar empresa y vacante en web'}
              </button>
            )}
          </div>

          {!hasWorkerConfigured && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              <span>
                <strong>Modo avanzado opcional:</strong> conecta tu propio Worker + Gemini para
                contrastar empresas en Google automáticamente.
              </span>
              <button
                type="button"
                onClick={onOpenProfile}
                className="font-semibold text-sky-700 hover:text-sky-800 hover:underline"
              >
                Configurar en Mi Perfil →
              </button>
            </div>
          )}

          {webError && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              {webError}
            </div>
          )}
        </div>
      </section>

      {localResult && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Análisis práctico local</h3>
              <p className="text-xs text-slate-500">Comparado contra tu perfil guardado</p>
            </div>
            <div className="text-right">
              <span
                className={`inline-block rounded-full px-3 py-1 text-sm font-bold ${
                  localResult.fitScore >= 75
                    ? 'bg-emerald-100 text-emerald-800'
                    : localResult.fitScore >= 50
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-rose-100 text-rose-800'
                }`}
              >
                Ajuste: {localResult.fitScore}/100
              </span>
            </div>
          </div>

          {localResult.redFlags.length > 0 ? (
            <div className="mb-4 space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Señales de alerta detectadas
              </h4>
              {localResult.redFlags.map((flag) => (
                <div
                  key={flag.id}
                  className={`flex gap-2.5 rounded-xl border p-3 text-sm ${
                    flag.severity === 'alta'
                      ? 'border-rose-200 bg-rose-50 text-rose-900'
                      : flag.severity === 'media'
                        ? 'border-amber-200 bg-amber-50 text-amber-900'
                        : 'border-slate-200 bg-slate-50 text-slate-800'
                  }`}
                >
                  {flag.severity === 'alta' ? (
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  ) : flag.severity === 'media' ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  ) : (
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  )}
                  <div>
                    <p className="font-semibold">{flag.title}</p>
                    <p className="text-xs opacity-90">{flag.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              No se detectaron banderas rojas obvias en el texto.
            </div>
          )}

          {(localResult.fitReasons.length > 0 || localResult.missingItems.length > 0) && (
            <div className="mb-4 grid gap-3 sm:grid-cols-2">
              {localResult.fitReasons.length > 0 && (
                <div className="rounded-xl bg-emerald-50/70 p-3">
                  <p className="mb-1.5 text-xs font-semibold text-emerald-800">A tu favor</p>
                  <ul className="list-disc space-y-1 pl-4 text-xs text-emerald-900">
                    {localResult.fitReasons.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {localResult.missingItems.length > 0 && (
                <div className="rounded-xl bg-amber-50/70 p-3">
                  <p className="mb-1.5 text-xs font-semibold text-amber-800">Puntos por revisar</p>
                  <ul className="list-disc space-y-1 pl-4 text-xs text-amber-900">
                    {localResult.missingItems.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Verificación rápida en 1 clic
            </p>
            <div className="flex flex-wrap gap-2">
              {localResult.verificationLinks.map((link) => (
                <a
                  key={link.label}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  {link.label}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ))}
            </div>
          </div>
        </section>
      )}

      {webResult && (
        <section className="rounded-2xl border border-sky-200 bg-sky-50/40 p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900">
              Contraste en internet (empresa y vacante)
            </h3>
            {webResult.officialDomain && (
              <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-900">
                Dominio: {webResult.officialDomain}
              </span>
            )}
          </div>

          <p className="mb-3 text-sm text-slate-700">{webResult.summary}</p>

          <div className="mb-3 flex flex-wrap gap-2 text-xs">
            <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700">
              Empresa en web:{' '}
              {webResult.companyFound === true
                ? 'Encontrada'
                : webResult.companyFound === false
                  ? 'No encontrada'
                  : 'No concluyente'}
            </span>
            <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700">
              Vacante pública:{' '}
              {webResult.vacancyPubliclyFound === true
                ? 'Visible en portales/web'
                : webResult.vacancyPubliclyFound === false
                  ? 'No visible públicamente'
                  : 'No concluyente'}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {webResult.matches.length > 0 && (
              <div className="rounded-xl border border-emerald-200 bg-white p-3">
                <p className="mb-1 text-xs font-semibold text-emerald-800">Coincidencias</p>
                <ul className="list-disc space-y-1 pl-4 text-xs text-slate-700">
                  {webResult.matches.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </div>
            )}
            {webResult.discrepancies.length > 0 && (
              <div className="rounded-xl border border-rose-200 bg-white p-3">
                <p className="mb-1 text-xs font-semibold text-rose-800">Discrepancias / Alertas</p>
                <ul className="list-disc space-y-1 pl-4 text-xs text-slate-700">
                  {webResult.discrepancies.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {webResult.sources.length > 0 && (
            <div className="mt-3">
              <p className="mb-1.5 text-xs font-semibold text-slate-600">Fuentes consultadas</p>
              <div className="flex flex-wrap gap-2">
                {webResult.sources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-white px-2.5 py-1 text-xs text-sky-800 hover:bg-sky-50"
                  >
                    {src.title || src.url}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {hasAnalysis && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h3 className="mb-3 text-base font-semibold text-slate-900">
            Guardar en mi seguimiento
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Cargo</label>
              <input
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Empresa / Temporal</label>
              <input
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Tipo de empleador</label>
              <select
                value={employerType}
                onChange={(e) => setEmployerType(e.target.value as EmployerType)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {Object.entries(EMPLOYER_TIMELINES).map(([key, item]) => (
                  <option key={key} value={key}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Canal donde aplicaste</label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as ContactChannel)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {CHANNELS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Salario (opcional)</label>
              <input
                value={salaryText}
                onChange={(e) => setSalaryText(e.target.value)}
                placeholder="$1.600.000 COP"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                WhatsApp o correo del reclutador
              </label>
              <input
                value={contactInfo}
                onChange={(e) => setContactInfo(e.target.value)}
                placeholder="3001234567 o seleccion@..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Save className="h-4 w-4" />
              Guardar postulación
            </button>
            {savedNotice && (
              <span className="text-xs font-semibold text-emerald-700">
                ¡Guardada en "Mis Procesos"!
              </span>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
