import Dexie, { type Table } from 'dexie';
import type { CandidateProfile, JobApplication } from '../domain/types';

export const DEFAULT_PROFILE: CandidateProfile = {
  id: 'default',
  name: '',
  city: 'Medellín',
  countryCode: 'CO',
  minSalaryCOP: 1_500_000,
  experienceYears: 1,
  openToRotatingShifts: true,
  skills: ['Excel', 'Atención al cliente', 'Facturación'],
  customWorkerUrl: '',
  customGeminiKey: '',
};

class ClaridadWorkDB extends Dexie {
  applications!: Table<JobApplication, number>;
  profile!: Table<CandidateProfile, string>;

  constructor() {
    super('ClaridadWorkDB');
    this.version(1).stores({
      applications: '++id, stage, employerType, createdAt, stageUpdatedAt',
      profile: 'id',
    });
  }
}

export const db = new ClaridadWorkDB();

export async function getOrCreateProfile(): Promise<CandidateProfile> {
  const existing = await db.profile.get('default');
  if (existing) return existing;
  await db.profile.put(DEFAULT_PROFILE);
  return DEFAULT_PROFILE;
}

export async function saveProfile(profile: CandidateProfile): Promise<void> {
  await db.profile.put({ ...profile, id: 'default' });
}

export async function exportBackupJSON(): Promise<string> {
  const [profile, applications] = await Promise.all([
    getOrCreateProfile(),
    db.applications.toArray(),
  ]);
  // Never export user's private API key in backups by default
  const safeProfile = { ...profile, customGeminiKey: '' };
  return JSON.stringify(
    {
      app: 'ClaridadWork',
      version: 1,
      exportedAt: new Date().toISOString(),
      profile: safeProfile,
      applications,
    },
    null,
    2,
  );
}

export async function importBackupJSON(raw: string): Promise<number> {
  const parsed = JSON.parse(raw) as {
    profile?: CandidateProfile;
    applications?: JobApplication[];
  };
  if (!parsed || !Array.isArray(parsed.applications)) {
    throw new Error('El archivo no tiene el formato de respaldo de ClaridadWork.');
  }
  if (parsed.profile) {
    const current = await getOrCreateProfile();
    await saveProfile({
      ...parsed.profile,
      id: 'default',
      customGeminiKey: current.customGeminiKey,
      customWorkerUrl: current.customWorkerUrl,
    });
  }
  const sanitized = parsed.applications.map(({ id: _id, ...rest }) => rest);
  await db.applications.bulkAdd(sanitized);
  return sanitized.length;
}
