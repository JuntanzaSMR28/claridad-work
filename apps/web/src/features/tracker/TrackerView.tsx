import { useState } from 'react';
import {
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  MessageCircle,
  Trash2,
  Lightbulb,
} from 'lucide-react';
import {
  buildFollowUpMessage,
  EMPLOYER_TIMELINES,
  STAGES,
} from '../../data/catalogs';
import { evaluateApplicationStatus } from '../../domain/timeline';
import type {
  ApplicationStage,
  CandidateProfile,
  JobApplication,
} from '../../domain/types';
import { downloadFollowUpReminder } from '../../services/calendar';

interface TrackerViewProps {
  applications: JobApplication[];
  profile: CandidateProfile;
  onUpdateStage: (id: number, stage: ApplicationStage) => Promise<void>;
  onUpdateNotes: (id: number, notes: string) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

export function TrackerView({
  applications,
  profile,
  onUpdateStage,
  onUpdateNotes,
  onDelete,
}: TrackerViewProps) {
  const [filter, setFilter] = useState<'activas' | 'cerradas' | 'todas'>('activas');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const filtered = applications.filter((app) => {
    const isClosed = app.stage === 'contratado' || app.stage === 'descartado';
    if (filter === 'activas') return !isClosed;
    if (filter === 'cerradas') return isClosed;
    return true;
  });

  const activeCount = applications.filter(
    (a) => a.stage !== 'contratado' && a.stage !== 'descartado',
  ).length;
  const needsFollowUpCount = applications.filter((a) => {
    const s = evaluateApplicationStatus(a).level;
    return s === 'amarillo' || s === 'rojo';
  }).length;
  const interviewCount = applications.filter((a) => a.stage === 'entrevista').length;

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const getWhatsAppHref = (contactInfo: string | undefined, message: string): string | null => {
    if (!contactInfo) return null;
    const digits = contactInfo.replace(/\D/g, '');
    if (digits.length < 10) return null;
    const full = digits.length === 10 && profile.countryCode === 'CO' ? `57${digits}` : digits;
    return `https://wa.me/${full}?text=${encodeURIComponent(message)}`;
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center shadow-sm">
          <p className="text-2xl font-bold text-slate-900">{activeCount}</p>
          <p className="text-xs text-slate-500">Activas</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-center shadow-sm">
          <p className="text-2xl font-bold text-amber-800">{needsFollowUpCount}</p>
          <p className="text-xs text-amber-700">Seguimiento</p>
        </div>
        <div className="rounded-2xl border border-sky-200 bg-sky-50 p-3 text-center shadow-sm">
          <p className="text-2xl font-bold text-sky-800">{interviewCount}</p>
          <p className="text-xs text-sky-700">Entrevistas</p>
        </div>
      </div>

      <div className="flex gap-2">
        {(['activas', 'cerradas', 'todas'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
              filter === tab
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-medium text-slate-700">No tienes postulaciones en esta vista.</p>
          <p className="mt-1 text-xs text-slate-500">
            Usa el Escáner para analizar tu primera vacante y guardarla aquí.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((app) => {
            const status = evaluateApplicationStatus(app);
            const stageDef = STAGES.find((s) => s.id === app.stage) ?? STAGES[0];
            const isExpanded = expandedId === app.id;
            const tone = status.level === 'rojo' ? 'cierre' : 'seguimiento';
            const whatsappMsg = buildFollowUpMessage({
              channel: 'whatsapp',
              tone,
              role: app.role,
              company: app.company,
              candidateName: profile.name,
            });
            const emailMsg = buildFollowUpMessage({
              channel: 'correo',
              tone,
              role: app.role,
              company: app.company,
              candidateName: profile.name,
            });
            const waHref = getWhatsAppHref(app.contactInfo, whatsappMsg);

            return (
              <article
                key={app.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-900">{app.role}</h3>
                    <p className="text-xs text-slate-600">
                      {app.company} · {EMPLOYER_TIMELINES[app.employerType].label}
                      {app.salaryText ? ` · ${app.salaryText}` : ''}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      status.level === 'verde'
                        ? 'bg-emerald-100 text-emerald-800'
                        : status.level === 'amarillo'
                          ? 'bg-amber-100 text-amber-800'
                          : status.level === 'rojo'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {status.headline}
                  </span>
                </div>

                <p className="mt-2 text-xs text-slate-600">{status.actionHint}</p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Etapa del proceso"
                    value={app.stage}
                    onChange={(e) =>
                      app.id && onUpdateStage(app.id, e.target.value as ApplicationStage)
                    }
                    className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800"
                  >
                    {STAGES.map((s) => (
                      <option key={s.id} value={s.id}>
                        Etapa: {s.label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => downloadFollowUpReminder(app)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                    Recordatorio
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : (app.id ?? null))}
                    className="ml-auto inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-200"
                  >
                    {isExpanded ? 'Ocultar' : 'Consejos y mensajes'}
                    {isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {isExpanded && app.id && (
                  <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
                    <div className="rounded-xl bg-sky-50/70 p-3">
                      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-sky-900">
                        <Lightbulb className="h-4 w-4 text-sky-600" />
                        Consejos para esta etapa ({stageDef.shortLabel})
                      </p>
                      <ul className="list-disc space-y-1 pl-4 text-xs text-slate-700">
                        {stageDef.tips.map((tip) => (
                          <li key={tip}>{tip}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-2.5">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Plantilla lista para {tone === 'cierre' ? 'cierre elegante' : 'seguimiento'}
                      </p>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="mb-1.5 flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-700">WhatsApp</span>
                          <div className="flex gap-2">
                            {waHref && (
                              <a
                                href={waHref}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                              >
                                <MessageCircle className="h-3 w-3" />
                                Abrir WhatsApp
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => copyText(`wa-${app.id}`, whatsappMsg)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              {copiedKey === `wa-${app.id}` ? (
                                <Check className="h-3 w-3 text-emerald-600" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              Copiar
                            </button>
                          </div>
                        </div>
                        <p className="whitespace-pre-line text-xs text-slate-700">{whatsappMsg}</p>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="mb-1.5 flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-700">Correo</span>
                          <button
                            type="button"
                            onClick={() => copyText(`mail-${app.id}`, emailMsg)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            {copiedKey === `mail-${app.id}` ? (
                              <Check className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            Copiar
                          </button>
                        </div>
                        <p className="whitespace-pre-line text-xs text-slate-700">{emailMsg}</p>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Notas personales (preguntas que te hicieron, nombre del reclutador, dirección)
                      </label>
                      <textarea
                        rows={2}
                        defaultValue={app.notes}
                        onBlur={(e) => app.id && onUpdateNotes(app.id, e.target.value)}
                        placeholder="Ej: Entrevista con Ana el jueves 9am..."
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => app.id && onDelete(app.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Eliminar postulación
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
