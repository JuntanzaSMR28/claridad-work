import { useState, type ChangeEvent } from 'react';
import { Download, Save, Upload } from 'lucide-react';
import { exportBackupJSON, importBackupJSON } from '../../db/database';
import type { CandidateProfile, CountryCode } from '../../domain/types';

interface ProfileViewProps {
  profile: CandidateProfile;
  onSaveProfile: (profile: CandidateProfile) => Promise<void>;
  onBackupImported: () => Promise<void>;
}

export function ProfileView({
  profile,
  onSaveProfile,
  onBackupImported,
}: ProfileViewProps) {
  const [form, setForm] = useState<CandidateProfile>(profile);
  const [skillsText, setSkillsText] = useState(profile.skills.join(', '));
  const [message, setMessage] = useState('');

  const handleSave = async () => {
    const cleanedSkills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await onSaveProfile({ ...form, skills: cleanedSkills });
    setMessage('Perfil guardado en tu dispositivo.');
    setTimeout(() => setMessage(''), 2500);
  };

  const handleExport = async () => {
    const json = await exportBackupJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `claridadwork-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const importedCount = await importBackupJSON(text);
      await onBackupImported();
      setMessage(`Se importaron ${importedCount} postulaciones correctamente.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Error al importar el respaldo.');
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-lg font-semibold text-slate-900">Mi perfil práctico</h2>
        <p className="mb-4 text-xs text-slate-600">
          Se guarda únicamente en tu dispositivo. Sirve para calcular tu ajuste con cada vacante y
          rellenar automáticamente las plantillas de WhatsApp.
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Tu nombre</label>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Ej: Santiago Marulanda"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Ciudad</label>
            <input
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              placeholder="Ej: Medellín, Bogotá, Cali..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Reglas locales</label>
            <select
              value={form.countryCode}
              onChange={(e) => setForm({ ...form, countryCode: e.target.value as CountryCode })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="CO">Colombia (RUES, SMMLV, temporales)</option>
              <option value="GEN">Genérico (otro país)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Salario mínimo deseado (COP)
            </label>
            <input
              type="number"
              step={100000}
              value={form.minSalaryCOP}
              onChange={(e) => setForm({ ...form, minSalaryCOP: Number(e.target.value) || 0 })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Habilidades o herramientas (separadas por coma)
            </label>
            <input
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="Excel, Facturación, SAP, Servicio al cliente, Caja, Inventarios"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
            <input
              type="checkbox"
              checked={form.openToRotatingShifts}
              onChange={(e) => setForm({ ...form, openToRotatingShifts: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-sky-600"
            />
            Tengo disponibilidad para turnos rotativos o fines de semana
          </label>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <h3 className="mb-1 text-sm font-semibold text-slate-800">
            Verificación web avanzada (opcional / BYOK)
          </h3>
          <p className="mb-3 text-xs text-slate-500">
            Si desplegaste tu propio Cloudflare Worker o quieres usar tu propia clave gratuita de
            Gemini sin depender de la cuota compartida, configúralo aquí.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                URL del Cloudflare Worker
              </label>
              <input
                value={form.customWorkerUrl ?? ''}
                onChange={(e) => setForm({ ...form, customWorkerUrl: e.target.value })}
                placeholder="https://claridad-work-api.tu-usuario.workers.dev"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Tu Gemini API Key (opcional)
              </label>
              <input
                type="password"
                value={form.customGeminiKey ?? ''}
                onChange={(e) => setForm({ ...form, customGeminiKey: e.target.value })}
                placeholder="AIza..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Save className="h-4 w-4" />
            Guardar perfil
          </button>
          {message && <span className="text-xs font-semibold text-emerald-700">{message}</span>}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h3 className="text-base font-semibold text-slate-900">Respaldo de tus datos</h3>
        <p className="mb-3 text-xs text-slate-600">
          Como ClaridadWork no exige cuenta, tus datos viven en este navegador. Exporta un archivo
          JSON si vas a cambiar de celular.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Exportar respaldo (.json)
          </button>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <Upload className="h-4 w-4" />
            Importar respaldo
            <input type="file" accept="application/json" onChange={handleImport} className="hidden" />
          </label>
        </div>
      </section>
    </div>
  );
}
