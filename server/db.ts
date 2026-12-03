import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import {
  initialChecklists,
  initialTrainingRecords,
  initialRiskAssessments,
  initialIncidents,
  initialPersonnel,
  initialSettings,
  type ChecklistRecord,
  type ChecklistItem,
  type TrainingRecord,
  type RiskAssessmentRecord,
  type IncidentRecord,
  type PersonnelRecord,
} from '../src/data/initialData';

const DB_DIR = path.resolve(process.cwd(), '.data');
const DB_PATH = path.join(DB_DIR, 'safework.db');

let dbInstance: DatabaseSync | null = null;

function getDb(): DatabaseSync {
  if (!dbInstance) {
    fs.mkdirSync(DB_DIR, { recursive: true });
    dbInstance = new DatabaseSync(DB_PATH);
    dbInstance.exec('PRAGMA journal_mode = WAL;');
    dbInstance.exec('PRAGMA foreign_keys = ON;');
  }
  return dbInstance;
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function seedInitialRecordsIfEmpty(db: DatabaseSync): void {
  const countChecklists = db.prepare('SELECT COUNT(*) as cnt FROM checklists').get() as { cnt: number };
  if (countChecklists.cnt === 0) {
    const insertChecklist = db.prepare(
      'INSERT INTO checklists (id, title, category, items, isActive, createdAt) VALUES (?, ?, ?, ?, ?, ?)'
    );
    for (const item of initialChecklists) {
      insertChecklist.run(
        item.id,
        item.title,
        item.category,
        JSON.stringify(item.items),
        item.isActive ? 1 : 0,
        item.createdAt
      );
    }
  }

  const countPersonnel = db.prepare('SELECT COUNT(*) as cnt FROM personnel').get() as { cnt: number };
  if (countPersonnel.cnt === 0) {
    const insertPersonnel = db.prepare(
      'INSERT INTO personnel (id, code, name, unit, jobTitle) VALUES (?, ?, ?, ?, ?)'
    );
    for (const p of initialPersonnel) {
      insertPersonnel.run(p.id, p.code, p.name, p.unit, p.jobTitle);
    }
  }

  const countTrainings = db.prepare('SELECT COUNT(*) as cnt FROM training_records').get() as { cnt: number };
  if (countTrainings.cnt === 0) {
    const insertTraining = db.prepare(
      'INSERT INTO training_records (id, personnelId, trainingType, date, duration, instructor, certificate, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const t of initialTrainingRecords) {
      insertTraining.run(
        t.id,
        t.personnelId,
        t.trainingType,
        t.date,
        t.duration,
        t.instructor,
        t.certificate,
        t.notes
      );
    }
  }

  const countRisks = db.prepare('SELECT COUNT(*) as cnt FROM risk_assessments').get() as { cnt: number };
  if (countRisks.cnt === 0) {
    const insertRisk = db.prepare(
      'INSERT INTO risk_assessments (id, task, hazards, riskLevel, controls, assessor, date) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    for (const r of initialRiskAssessments) {
      insertRisk.run(
        r.id,
        r.task,
        JSON.stringify(r.hazards),
        r.riskLevel,
        JSON.stringify(r.controls),
        r.assessor,
        r.date
      );
    }
  }

  const countIncidents = db.prepare('SELECT COUNT(*) as cnt FROM incidents').get() as { cnt: number };
  if (countIncidents.cnt === 0) {
    const insertIncident = db.prepare(
      'INSERT INTO incidents (id, date, location, description, severity, actions) VALUES (?, ?, ?, ?, ?, ?)'
    );
    for (const inc of initialIncidents) {
      insertIncident.run(
        inc.id,
        inc.date,
        inc.location,
        inc.description,
        inc.severity,
        inc.actions
      );
    }
  }

  const countSettings = db.prepare('SELECT COUNT(*) as cnt FROM settings').get() as { cnt: number };
  if (countSettings.cnt === 0) {
    const insertSetting = db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?)'
    );
    for (const s of initialSettings) {
      insertSetting.run(s.key, s.value);
    }
  }
}

export function initDatabase(): void {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS checklists (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      items TEXT NOT NULL DEFAULT '[]',
      isActive INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS training_records (
      id TEXT PRIMARY KEY,
      personnelId TEXT NOT NULL,
      trainingType TEXT NOT NULL,
      date TEXT NOT NULL,
      duration REAL NOT NULL DEFAULT 0,
      instructor TEXT NOT NULL DEFAULT '',
      certificate TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS risk_assessments (
      id TEXT PRIMARY KEY,
      task TEXT NOT NULL,
      hazards TEXT NOT NULL DEFAULT '[]',
      riskLevel TEXT NOT NULL,
      controls TEXT NOT NULL DEFAULT '[]',
      assessor TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS incidents (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      location TEXT NOT NULL,
      description TEXT NOT NULL,
      severity TEXT NOT NULL,
      actions TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS personnel (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      unit TEXT NOT NULL DEFAULT '',
      jobTitle TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS module_records (
      table_name TEXT NOT NULL,
      id TEXT NOT NULL,
      data TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (table_name, id)
    );

    CREATE TABLE IF NOT EXISTS app_sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      email TEXT NOT NULL,
      name TEXT,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  seedInitialRecordsIfEmpty(db);
}

// ---------------- Checklists ----------------

interface RawChecklistRow {
  id: string;
  title: string;
  category: string;
  items: string;
  isActive: number;
  createdAt: string;
}

function mapChecklistRow(row: RawChecklistRow): ChecklistRecord {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    items: safeJsonParse<ChecklistItem[]>(row.items, []),
    isActive: Boolean(row.isActive),
    createdAt: row.createdAt,
  };
}

export function getAllChecklists(): ChecklistRecord[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT id, title, category, items, isActive, createdAt FROM checklists ORDER BY createdAt DESC')
    .all() as unknown as RawChecklistRow[];
  return rows.map(mapChecklistRow);
}

export function getChecklistById(id: string): ChecklistRecord | null {
  const db = getDb();
  const row = db
    .prepare('SELECT id, title, category, items, isActive, createdAt FROM checklists WHERE id = ?')
    .get(id) as unknown as RawChecklistRow | undefined;
  return row ? mapChecklistRow(row) : null;
}

export function createChecklist(data: Partial<ChecklistRecord>): ChecklistRecord {
  const db = getDb();
  const record: ChecklistRecord = {
    id: data.id?.trim() || `chk-${crypto.randomUUID()}`,
    title: String(data.title || '').trim(),
    category: String(data.category || 'عمومی').trim(),
    items: Array.isArray(data.items) ? data.items : [],
    isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
    createdAt: data.createdAt || new Date().toISOString(),
  };

  db.prepare(
    'INSERT INTO checklists (id, title, category, items, isActive, createdAt) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    record.id,
    record.title,
    record.category,
    JSON.stringify(record.items),
    record.isActive ? 1 : 0,
    record.createdAt
  );

  return record;
}

export function updateChecklist(id: string, data: Partial<ChecklistRecord>): ChecklistRecord | null {
  const existing = getChecklistById(id);
  if (!existing) return null;

  const updated: ChecklistRecord = {
    id: existing.id,
    title: data.title !== undefined ? String(data.title).trim() : existing.title,
    category: data.category !== undefined ? String(data.category).trim() : existing.category,
    items: data.items !== undefined && Array.isArray(data.items) ? data.items : existing.items,
    isActive: data.isActive !== undefined ? Boolean(data.isActive) : existing.isActive,
    createdAt: existing.createdAt,
  };

  const db = getDb();
  db.prepare(
    'UPDATE checklists SET title = ?, category = ?, items = ?, isActive = ? WHERE id = ?'
  ).run(
    updated.title,
    updated.category,
    JSON.stringify(updated.items),
    updated.isActive ? 1 : 0,
    id
  );

  return updated;
}

export function deleteChecklist(id: string): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM checklists WHERE id = ?').run(id);
  return Number(result.changes) > 0;
}

// ---------------- Training Records ----------------

export function getAllTrainingRecords(): TrainingRecord[] {
  const db = getDb();
  return db
    .prepare('SELECT id, personnelId, trainingType, date, duration, instructor, certificate, notes FROM training_records ORDER BY date DESC')
    .all() as unknown as TrainingRecord[];
}

export function createTrainingRecord(data: Partial<TrainingRecord>): TrainingRecord {
  const db = getDb();
  const record: TrainingRecord = {
    id: data.id?.trim() || `trn-${crypto.randomUUID()}`,
    personnelId: String(data.personnelId || '').trim(),
    trainingType: String(data.trainingType || '').trim(),
    date: String(data.date || new Date().toISOString().split('T')[0]).trim(),
    duration: Number(data.duration) || 0,
    instructor: String(data.instructor || '').trim(),
    certificate: String(data.certificate || '').trim(),
    notes: String(data.notes || '').trim(),
  };

  db.prepare(
    'INSERT INTO training_records (id, personnelId, trainingType, date, duration, instructor, certificate, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(
    record.id,
    record.personnelId,
    record.trainingType,
    record.date,
    record.duration,
    record.instructor,
    record.certificate,
    record.notes
  );

  return record;
}

export function updateTrainingRecord(id: string, data: Partial<TrainingRecord>): TrainingRecord | null {
  const db = getDb();
  const existing = db
    .prepare('SELECT id, personnelId, trainingType, date, duration, instructor, certificate, notes FROM training_records WHERE id = ?')
    .get(id) as unknown as TrainingRecord | undefined;
  if (!existing) return null;

  const updated: TrainingRecord = {
    id: existing.id,
    personnelId: data.personnelId !== undefined ? String(data.personnelId).trim() : existing.personnelId,
    trainingType: data.trainingType !== undefined ? String(data.trainingType).trim() : existing.trainingType,
    date: data.date !== undefined ? String(data.date).trim() : existing.date,
    duration: data.duration !== undefined ? Number(data.duration) || 0 : existing.duration,
    instructor: data.instructor !== undefined ? String(data.instructor).trim() : existing.instructor,
    certificate: data.certificate !== undefined ? String(data.certificate).trim() : existing.certificate,
    notes: data.notes !== undefined ? String(data.notes).trim() : existing.notes,
  };

  db.prepare(
    'UPDATE training_records SET personnelId = ?, trainingType = ?, date = ?, duration = ?, instructor = ?, certificate = ?, notes = ? WHERE id = ?'
  ).run(
    updated.personnelId,
    updated.trainingType,
    updated.date,
    updated.duration,
    updated.instructor,
    updated.certificate,
    updated.notes,
    id
  );

  return updated;
}

export function deleteTrainingRecord(id: string): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM training_records WHERE id = ?').run(id);
  return Number(result.changes) > 0;
}

// ---------------- Risk Assessments ----------------

interface RawRiskRow {
  id: string;
  task: string;
  hazards: string;
  riskLevel: string;
  controls: string;
  assessor: string;
  date: string;
}

function mapRiskRow(row: RawRiskRow): RiskAssessmentRecord {
  return {
    id: row.id,
    task: row.task,
    hazards: safeJsonParse<string[]>(row.hazards, []),
    riskLevel: row.riskLevel,
    controls: safeJsonParse<string[]>(row.controls, []),
    assessor: row.assessor,
    date: row.date,
  };
}

export function getAllRiskAssessments(): RiskAssessmentRecord[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT id, task, hazards, riskLevel, controls, assessor, date FROM risk_assessments ORDER BY date DESC')
    .all() as unknown as RawRiskRow[];
  return rows.map(mapRiskRow);
}

export function createRiskAssessment(data: Partial<RiskAssessmentRecord>): RiskAssessmentRecord {
  const db = getDb();
  const record: RiskAssessmentRecord = {
    id: data.id?.trim() || `rsk-${crypto.randomUUID()}`,
    task: String(data.task || '').trim(),
    hazards: Array.isArray(data.hazards) ? data.hazards.map(String) : [],
    riskLevel: String(data.riskLevel || 'کم').trim(),
    controls: Array.isArray(data.controls) ? data.controls.map(String) : [],
    assessor: String(data.assessor || '').trim(),
    date: String(data.date || new Date().toISOString().split('T')[0]).trim(),
  };

  db.prepare(
    'INSERT INTO risk_assessments (id, task, hazards, riskLevel, controls, assessor, date) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(
    record.id,
    record.task,
    JSON.stringify(record.hazards),
    record.riskLevel,
    JSON.stringify(record.controls),
    record.assessor,
    record.date
  );

  return record;
}

export function updateRiskAssessment(id: string, data: Partial<RiskAssessmentRecord>): RiskAssessmentRecord | null {
  const db = getDb();
  const existingRow = db
    .prepare('SELECT id, task, hazards, riskLevel, controls, assessor, date FROM risk_assessments WHERE id = ?')
    .get(id) as unknown as RawRiskRow | undefined;
  if (!existingRow) return null;

  const existing = mapRiskRow(existingRow);
  const updated: RiskAssessmentRecord = {
    id: existing.id,
    task: data.task !== undefined ? String(data.task).trim() : existing.task,
    hazards: data.hazards !== undefined && Array.isArray(data.hazards) ? data.hazards.map(String) : existing.hazards,
    riskLevel: data.riskLevel !== undefined ? String(data.riskLevel).trim() : existing.riskLevel,
    controls: data.controls !== undefined && Array.isArray(data.controls) ? data.controls.map(String) : existing.controls,
    assessor: data.assessor !== undefined ? String(data.assessor).trim() : existing.assessor,
    date: data.date !== undefined ? String(data.date).trim() : existing.date,
  };

  db.prepare(
    'UPDATE risk_assessments SET task = ?, hazards = ?, riskLevel = ?, controls = ?, assessor = ?, date = ? WHERE id = ?'
  ).run(
    updated.task,
    JSON.stringify(updated.hazards),
    updated.riskLevel,
    JSON.stringify(updated.controls),
    updated.assessor,
    updated.date,
    id
  );

  return updated;
}

export function deleteRiskAssessment(id: string): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM risk_assessments WHERE id = ?').run(id);
  return Number(result.changes) > 0;
}

// ---------------- Incidents ----------------

export function getAllIncidents(): IncidentRecord[] {
  const db = getDb();
  return db
    .prepare('SELECT id, date, location, description, severity, actions FROM incidents ORDER BY date DESC')
    .all() as unknown as IncidentRecord[];
}

export function createIncident(data: Partial<IncidentRecord>): IncidentRecord {
  const db = getDb();
  const record: IncidentRecord = {
    id: data.id?.trim() || `inc-${crypto.randomUUID()}`,
    date: String(data.date || new Date().toISOString().split('T')[0]).trim(),
    location: String(data.location || '').trim(),
    description: String(data.description || '').trim(),
    severity: String(data.severity || 'کم').trim(),
    actions: String(data.actions || '').trim(),
  };

  db.prepare(
    'INSERT INTO incidents (id, date, location, description, severity, actions) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    record.id,
    record.date,
    record.location,
    record.description,
    record.severity,
    record.actions
  );

  return record;
}

export function updateIncident(id: string, data: Partial<IncidentRecord>): IncidentRecord | null {
  const db = getDb();
  const existing = db
    .prepare('SELECT id, date, location, description, severity, actions FROM incidents WHERE id = ?')
    .get(id) as unknown as IncidentRecord | undefined;
  if (!existing) return null;

  const updated: IncidentRecord = {
    id: existing.id,
    date: data.date !== undefined ? String(data.date).trim() : existing.date,
    location: data.location !== undefined ? String(data.location).trim() : existing.location,
    description: data.description !== undefined ? String(data.description).trim() : existing.description,
    severity: data.severity !== undefined ? String(data.severity).trim() : existing.severity,
    actions: data.actions !== undefined ? String(data.actions).trim() : existing.actions,
  };

  db.prepare(
    'UPDATE incidents SET date = ?, location = ?, description = ?, severity = ?, actions = ? WHERE id = ?'
  ).run(
    updated.date,
    updated.location,
    updated.description,
    updated.severity,
    updated.actions,
    id
  );

  return updated;
}

export function deleteIncident(id: string): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM incidents WHERE id = ?').run(id);
  return Number(result.changes) > 0;
}

// ---------------- Personnel ----------------

export function getPersonnelList(): PersonnelRecord[] {
  const db = getDb();
  return db
    .prepare('SELECT id, code, name, unit, jobTitle FROM personnel ORDER BY code ASC')
    .all() as unknown as PersonnelRecord[];
}

export function createPersonnel(data: Partial<PersonnelRecord>): PersonnelRecord {
  const db = getDb();
  const record: PersonnelRecord = {
    id: data.id?.trim() || `per-${crypto.randomUUID()}`,
    code: String(data.code || `DS-${Math.floor(1000 + Math.random() * 9000)}`).trim(),
    name: String(data.name || '').trim(),
    unit: String(data.unit || '').trim(),
    jobTitle: String(data.jobTitle || '').trim(),
  };

  db.prepare(
    'INSERT INTO personnel (id, code, name, unit, jobTitle) VALUES (?, ?, ?, ?, ?)'
  ).run(record.id, record.code, record.name, record.unit, record.jobTitle);

  return record;
}

export function updatePersonnel(id: string, data: Partial<PersonnelRecord>): PersonnelRecord | null {
  const db = getDb();
  const existing = db
    .prepare('SELECT id, code, name, unit, jobTitle FROM personnel WHERE id = ?')
    .get(id) as unknown as PersonnelRecord | undefined;
  if (!existing) return null;

  const updated: PersonnelRecord = {
    id: existing.id,
    code: data.code !== undefined ? String(data.code).trim() : existing.code,
    name: data.name !== undefined ? String(data.name).trim() : existing.name,
    unit: data.unit !== undefined ? String(data.unit).trim() : existing.unit,
    jobTitle: data.jobTitle !== undefined ? String(data.jobTitle).trim() : existing.jobTitle,
  };

  db.prepare(
    'UPDATE personnel SET code = ?, name = ?, unit = ?, jobTitle = ? WHERE id = ?'
  ).run(updated.code, updated.name, updated.unit, updated.jobTitle, id);

  return updated;
}

export function deletePersonnel(id: string): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM personnel WHERE id = ?').run(id);
  return Number(result.changes) > 0;
}

// ---------------- Settings ----------------

export function getSettings(): Record<string, string> {
  const db = getDb();
  const rows = db.prepare('SELECT key, value FROM settings').all() as unknown as Array<{ key: string; value: string }>;
  const result: Record<string, string> = {};
  for (const row of rows) {
    result[row.key] = row.value;
  }
  return result;
}

export function updateSettings(data: Record<string, unknown>): Record<string, string> {
  const db = getDb();
  const upsert = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );

  db.exec('BEGIN');
  try {
    for (const [key, val] of Object.entries(data)) {
      if (!key || typeof key !== 'string') continue;
      const strVal = typeof val === 'string' ? val : JSON.stringify(val);
      upsert.run(key, strVal);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getSettings();
}

// ---------------- Health & Counts ----------------

export function getDatabaseCounts(): Record<string, number> {
  const db = getDb();
  return {
    checklists: (db.prepare('SELECT COUNT(*) as cnt FROM checklists').get() as { cnt: number }).cnt,
    trainingRecords: (db.prepare('SELECT COUNT(*) as cnt FROM training_records').get() as { cnt: number }).cnt,
    riskAssessments: (db.prepare('SELECT COUNT(*) as cnt FROM risk_assessments').get() as { cnt: number }).cnt,
    incidents: (db.prepare('SELECT COUNT(*) as cnt FROM incidents').get() as { cnt: number }).cnt,
    personnel: (db.prepare('SELECT COUNT(*) as cnt FROM personnel').get() as { cnt: number }).cnt,
    settings: (db.prepare('SELECT COUNT(*) as cnt FROM settings').get() as { cnt: number }).cnt,
  };
}

export function resetDatabaseToInitial(): void {
  const db = getDb();
  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM checklists').run();
    db.prepare('DELETE FROM training_records').run();
    db.prepare('DELETE FROM risk_assessments').run();
    db.prepare('DELETE FROM incidents').run();
    db.prepare('DELETE FROM personnel').run();
    db.prepare('DELETE FROM settings').run();
    seedInitialRecordsIfEmpty(db);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

// ---------------- Extended HSE Module Records & Server Sessions ----------------

const ALLOWED_MODULE_TABLES = new Set([
  'organizations',
  'user_profiles',
  'user_roles',
  'role_audit_log',
  'local_users',
  'role_permissions',
  'personnel_health_files',
  'personnel_health_events',
  'health_examinations',
  'occupational_health_records',
  'ergonomic_assessments',
  'work_permits',
  'daily_reports',
]);

export function isAllowedModuleTable(table: string): boolean {
  return ALLOWED_MODULE_TABLES.has(table);
}

export function getModuleRows(table: string): Array<Record<string, unknown>> {
  if (!isAllowedModuleTable(table)) throw new Error('Invalid table');
  const db = getDb();
  const rows = db
    .prepare('SELECT data FROM module_records WHERE table_name = ?')
    .all(table) as unknown as Array<{ data: string }>;
  return rows.map((r) => safeJsonParse<Record<string, unknown>>(r.data, {}));
}

export function upsertModuleRow(table: string, row: Record<string, unknown>): Record<string, unknown> {
  if (!isAllowedModuleTable(table)) throw new Error('Invalid table');
  const db = getDb();
  const now = new Date().toISOString();
  const id = typeof row.id === 'string' && row.id ? row.id : crypto.randomUUID();
  const fullRow = {
    ...row,
    id,
    created_at: row.created_at ?? now,
    updated_at: now,
  };
  db.prepare(
    `INSERT INTO module_records (table_name, id, data, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(table_name, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`
  ).run(table, id, JSON.stringify(fullRow), now);
  return fullRow;
}

export function deleteModuleRow(table: string, id: string): boolean {
  if (!isAllowedModuleTable(table)) throw new Error('Invalid table');
  const db = getDb();
  const res = db.prepare('DELETE FROM module_records WHERE table_name = ? AND id = ?').run(table, id);
  return Number(res.changes) > 0;
}

export interface ServerSessionRow {
  token: string;
  user_id: string;
  email: string;
  name: string | null;
  expires_at: number;
  created_at: string;
}

export function createServerSession(user: { id: string; email: string; name?: string | null }): ServerSessionRow {
  const db = getDb();
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30;
  const createdAt = new Date().toISOString();
  db.prepare(
    'INSERT INTO app_sessions (token, user_id, email, name, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(token, user.id, user.email, user.name ?? null, expiresAt, createdAt);
  return {
    token,
    user_id: user.id,
    email: user.email,
    name: user.name ?? null,
    expires_at: expiresAt,
    created_at: createdAt,
  };
}

export function getServerSession(token: string): ServerSessionRow | null {
  if (!token) return null;
  const db = getDb();
  const row = db
    .prepare('SELECT token, user_id, email, name, expires_at, created_at FROM app_sessions WHERE token = ?')
    .get(token) as unknown as ServerSessionRow | undefined;
  if (!row) return null;
  if (row.expires_at < Math.floor(Date.now() / 1000)) {
    db.prepare('DELETE FROM app_sessions WHERE token = ?').run(token);
    return null;
  }
  return row;
}

export function deleteServerSession(token: string): void {
  if (!token) return;
  const db = getDb();
  db.prepare('DELETE FROM app_sessions WHERE token = ?').run(token);
}
