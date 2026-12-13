import { useCallback, useEffect, useState } from 'react';
import { Briefcase, ScanSearch, User } from 'lucide-react';
import { db, DEFAULT_PROFILE, getOrCreateProfile, saveProfile } from './db/database';
import type { ApplicationStage, CandidateProfile, JobApplication } from './domain/types';
import { ProfileView } from './features/profile/ProfileView';
import { ScannerView } from './features/scanner/ScannerView';
import { TrackerView } from './features/tracker/TrackerView';

type TabId = 'scanner' | 'tracker' | 'profile';

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('scanner');
  const [profile, setProfile] = useState<CandidateProfile>(DEFAULT_PROFILE);
  const [applications, setApplications] = useState<JobApplication[]>([]);

  const loadAll = useCallback(async () => {
    const [loadedProfile, loadedApps] = await Promise.all([
      getOrCreateProfile(),
      db.applications.orderBy('stageUpdatedAt').reverse().toArray(),
    ]);
    setProfile(loadedProfile);
    setApplications(loadedApps);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveApplication = async (app: Omit<JobApplication, 'id'>) => {
    await db.applications.add(app);
    await loadAll();
  };

  const handleUpdateStage = async (id: number, stage: ApplicationStage) => {
    await db.applications.update(id, {
      stage,
      stageUpdatedAt: new Date().toISOString(),
    });
    await loadAll();
  };

  const handleUpdateNotes = async (id: number, notes: string) => {
    await db.applications.update(id, { notes });
    await loadAll();
  };

  const handleDelete = async (id: number) => {
    await db.applications.delete(id);
    await loadAll();
  };

  const handleSaveProfile = async (next: CandidateProfile) => {
    await saveProfile(next);
    setProfile(next);
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20 sm:pb-10">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <img
              src={`${import.meta.env.BASE_URL}icon.svg`}
              alt="ClaridadWork"
              className="h-8 w-8 rounded-lg"
            />
            <div>
              <h1 className="text-base font-bold leading-tight text-slate-900">ClaridadWork</h1>
              <p className="text-[11px] text-slate-500">Tu copiloto de procesos de selección</p>
            </div>
          </div>

          <nav className="hidden gap-1 sm:flex">
            <button
              type="button"
              onClick={() => setActiveTab('scanner')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                activeTab === 'scanner'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <ScanSearch className="h-4 w-4" />
              Escáner
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('tracker')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                activeTab === 'tracker'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Briefcase className="h-4 w-4" />
              Mis Procesos ({applications.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                activeTab === 'profile'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <User className="h-4 w-4" />
              Mi Perfil
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-5">
        {activeTab === 'scanner' && (
          <ScannerView
            profile={profile}
            onSaveApplication={handleSaveApplication}
            onOpenProfile={() => setActiveTab('profile')}
          />
        )}
        {activeTab === 'tracker' && (
          <TrackerView
            applications={applications}
            profile={profile}
            onUpdateStage={handleUpdateStage}
            onUpdateNotes={handleUpdateNotes}
            onDelete={handleDelete}
          />
        )}
        {activeTab === 'profile' && (
          <ProfileView
            profile={profile}
            onSaveProfile={handleSaveProfile}
            onBackupImported={loadAll}
          />
        )}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white sm:hidden">
        <div className="grid grid-cols-3">
          <button
            type="button"
            onClick={() => setActiveTab('scanner')}
            className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold ${
              activeTab === 'scanner' ? 'text-sky-600' : 'text-slate-500'
            }`}
          >
            <ScanSearch className="h-5 w-5" />
            Escáner
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tracker')}
            className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold ${
              activeTab === 'tracker' ? 'text-sky-600' : 'text-slate-500'
            }`}
          >
            <Briefcase className="h-5 w-5" />
            Procesos ({applications.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold ${
              activeTab === 'profile' ? 'text-sky-600' : 'text-slate-500'
            }`}
          >
            <User className="h-5 w-5" />
            Perfil
          </button>
        </div>
      </nav>
    </div>
  );
}
