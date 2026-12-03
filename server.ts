import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  initDatabase,
  getAllChecklists,
  getChecklistById,
  createChecklist,
  updateChecklist,
  deleteChecklist,
  getAllTrainingRecords,
  createTrainingRecord,
  updateTrainingRecord,
  deleteTrainingRecord,
  getAllRiskAssessments,
  createRiskAssessment,
  updateRiskAssessment,
  deleteRiskAssessment,
  getAllIncidents,
  createIncident,
  updateIncident,
  deleteIncident,
  getPersonnelList,
  createPersonnel,
  updatePersonnel,
  deletePersonnel,
  getSettings,
  updateSettings,
  getDatabaseCounts,
  resetDatabaseToInitial,
  isAllowedModuleTable,
  getModuleRows,
  upsertModuleRow,
  deleteModuleRow,
  createServerSession,
  getServerSession,
  deleteServerSession,
} from './server/db';

function normalizeBasePath(raw?: string): string {
  const value = (raw ?? '/safe').trim();
  if (!value || value === '/') return '';
  return '/' + value.replace(/^\/+|\/+$/g, '');
}

function paramStr(val: string | string[] | undefined): string {
  return Array.isArray(val) ? val[0] ?? '' : val ?? '';
}

const PORT = Number(process.env.PORT) || 3007;
const BASE_PATH = normalizeBasePath(process.env.BASE_PATH || '/safe');
const IS_PROD = process.env.NODE_ENV === 'production';
const SESSION_COOKIE_NAME = 'hse_session_token';

initDatabase();

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '10mb' }));

// ---------------- Cookie & Auth Helpers ----------------

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = decodeURIComponent(part.slice(0, idx).trim());
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    if (key) result[key] = val;
  }
  return result;
}

function getRequestToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    const t = auth.slice(7).trim();
    if (t) return t;
  }
  const cookies = parseCookies(req);
  return cookies[SESSION_COOKIE_NAME] || null;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const maxAge = 60 * 60 * 24 * 30;
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAge}`,
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function hashSecret(secret: string, saltHex?: string): { hash: string; salt: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return { hash: derived, salt };
}

function verifySecret(secret: string, expectedHash: string, salt: string): boolean {
  try {
    const derived = crypto.scryptSync(secret, salt, 64);
    const expected = Buffer.from(expectedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function generateRecoveryCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(24);
  let s = '';
  for (let i = 0; i < bytes.length; i++) {
    s += alphabet[bytes[i] % alphabet.length];
    if ((i + 1) % 4 === 0 && i !== bytes.length - 1) s += '-';
  }
  return s;
}

function normalizeRecoveryCode(code: string): string {
  return code.replace(/[\s-]/g, '').toUpperCase();
}

function sanitizeUserRow(row: Record<string, unknown>): Record<string, unknown> {
  const {
    password_hash: _ph,
    password_salt: _ps,
    recovery_hash: _rh,
    recovery_salt: _rs,
    ...safe
  } = row;
  return safe;
}

function getAuthenticatedSession(req: Request) {
  const token = getRequestToken(req);
  if (!token) return null;
  return getServerSession(token);
}

// ---------------- Validation Schemas ----------------

const checklistItemSchema = z.object({
  id: z.string().min(1).optional(),
  text: z.string().trim().min(1, 'متن آیتم الزامی است').max(500),
  required: z.boolean().optional().default(true),
  checked: z.boolean().optional(),
});

const checklistCreateSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, 'عنوان چک‌لیست الزامی است').max(200),
  category: z.string().trim().min(1, 'دسته‌بندی الزامی است').max(100),
  items: z.array(checklistItemSchema).default([]),
  isActive: z.boolean().optional().default(true),
});

const checklistUpdateSchema = checklistCreateSchema.partial();

const trainingCreateSchema = z.object({
  id: z.string().optional(),
  personnelId: z.string().trim().min(1, 'شناسه پرسنل الزامی است').max(120),
  trainingType: z.string().trim().min(1, 'نوع آموزش الزامی است').max(200),
  date: z.string().trim().min(1).max(40).optional(),
  duration: z.coerce.number().min(0).max(1000).default(0),
  instructor: z.string().trim().max(150).optional().default(''),
  certificate: z.string().trim().max(150).optional().default(''),
  notes: z.string().trim().max(2000).optional().default(''),
});

const riskCreateSchema = z.object({
  id: z.string().optional(),
  task: z.string().trim().min(1, 'عنوان فعالیت الزامی است').max(300),
  hazards: z.array(z.string().trim().min(1).max(300)).default([]),
  riskLevel: z.string().trim().min(1, 'سطح ریسک الزامی است').max(50),
  controls: z.array(z.string().trim().min(1).max(300)).default([]),
  assessor: z.string().trim().max(150).optional().default(''),
  date: z.string().trim().max(40).optional(),
});

const incidentCreateSchema = z.object({
  id: z.string().optional(),
  date: z.string().trim().max(40).optional(),
  location: z.string().trim().min(1, 'محل حادثه الزامی است').max(200),
  description: z.string().trim().min(1, 'شرح حادثه الزامی است').max(2000),
  severity: z.string().trim().min(1, 'شدت حادثه الزامی است').max(50),
  actions: z.string().trim().max(2000).optional().default(''),
});

const personnelCreateSchema = z.object({
  id: z.string().optional(),
  code: z.string().trim().min(1, 'کد پرسنلی الزامی است').max(60),
  name: z.string().trim().min(1, 'نام و نام خانوادگی الزامی است').max(150),
  unit: z.string().trim().max(150).optional().default(''),
  jobTitle: z.string().trim().max(150).optional().default(''),
});

// ---------------- Query Filter Helpers for Module Tables ----------------

function parseTableFilters(query: Request['query']) {
  const filters: Array<{ op: string; col: string; val: unknown }> = [];
  let order: { col: string; dir: 'asc' | 'desc' } | null = null;
  let limit: number | null = null;

  for (const [k, v] of Object.entries(query)) {
    const raw = Array.isArray(v) ? v[0] : v;
    if (typeof raw !== 'string') continue;
    if (k === 'order') {
      const [col, dir] = raw.split(':');
      if (col) order = { col, dir: dir === 'desc' ? 'desc' : 'asc' };
      continue;
    }
    if (k === 'limit') {
      const num = Number(raw);
      if (Number.isFinite(num) && num >= 0) limit = num;
      continue;
    }
    const colonIdx = k.indexOf(':');
    if (colonIdx === -1) continue;
    const op = k.slice(0, colonIdx);
    const col = k.slice(colonIdx + 1);
    if (!op || !col) continue;
    try {
      filters.push({ op, col, val: JSON.parse(raw) });
    } catch {
      // ignore malformed filter
    }
  }
  return { filters, order, limit };
}

function applyTableFilters(
  rows: Array<Record<string, unknown>>,
  filters: Array<{ op: string; col: string; val: unknown }>,
  order: { col: string; dir: 'asc' | 'desc' } | null,
  limit: number | null
) {
  let out = rows.filter((r) =>
    filters.every((f) => {
      const v = r?.[f.col];
      switch (f.op) {
        case 'eq':
          return v === f.val;
        case 'neq':
          return v !== f.val;
        case 'in':
          return Array.isArray(f.val) && f.val.includes(v);
        case 'gte':
          return typeof v === typeof f.val && (typeof v === 'string' || typeof v === 'number') && v >= (f.val as string | number);
        case 'lte':
          return typeof v === typeof f.val && (typeof v === 'string' || typeof v === 'number') && v <= (f.val as string | number);
        default:
          return true;
      }
    })
  );

  if (order) {
    out.sort((a, b) => {
      const av = a?.[order.col];
      const bv = b?.[order.col];
      if (av === bv) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      return (String(av) < String(bv) ? -1 : 1) * (order.dir === 'asc' ? 1 : -1);
    });
  }

  if (limit !== null) {
    out = out.slice(0, limit);
  }
  return out;
}

// ---------------- API Router ----------------

const apiRouter = express.Router();

apiRouter.get('/health', (_req: Request, res: Response) => {
  try {
    const counts = getDatabaseCounts();
    res.json({
      ok: true,
      status: 'healthy',
      basePath: BASE_PATH || '/',
      counts,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[health]', err);
    res.status(500).json({ ok: false, error: 'خطای داخلی سرور' });
  }
});

// --- Checklists CRUD ---
apiRouter.get('/checklists', (_req: Request, res: Response) => {
  try {
    res.json(getAllChecklists());
  } catch (err) {
    console.error('[GET /checklists]', err);
    res.status(500).json({ error: 'امکان دریافت چک‌لیست‌ها وجود ندارد' });
  }
});

apiRouter.post('/checklists', (req: Request, res: Response) => {
  try {
    const parsed = checklistCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message || 'اطلاعات چک‌لیست نامعتبر است' });
      return;
    }
    const items = parsed.data.items.map((item, idx) => ({
      id: item.id || `item-${Date.now()}-${idx}`,
      text: item.text,
      required: item.required ?? true,
      checked: item.checked ?? false,
    }));
    const created = createChecklist({ ...parsed.data, items });
    res.status(201).json(created);
  } catch (err) {
    console.error('[POST /checklists]', err);
    res.status(500).json({ error: 'امکان ثبت چک‌لیست وجود ندارد' });
  }
});

apiRouter.get('/checklists/:id', (req: Request, res: Response) => {
  try {
    const item = getChecklistById(paramStr(req.params.id));
    if (!item) {
      res.status(404).json({ error: 'چک‌لیست مورد نظر یافت نشد' });
      return;
    }
    res.json(item);
  } catch (err) {
    console.error('[GET /checklists/:id]', err);
    res.status(500).json({ error: 'امکان دریافت جزئیات چک‌لیست وجود ندارد' });
  }
});

const handleChecklistUpdate = (req: Request, res: Response) => {
  try {
    const parsed = checklistUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message || 'اطلاعات ارسالی نامعتبر است' });
      return;
    }
    const { items: rawItems, ...rest } = parsed.data;
    const items = rawItems?.map((item, idx) => ({
      id: item.id || `item-${Date.now()}-${idx}`,
      text: item.text,
      required: item.required ?? true,
      checked: item.checked ?? false,
    }));
    const updated = updateChecklist(paramStr(req.params.id), {
      ...rest,
      ...(items ? { items } : {}),
    });
    if (!updated) {
      res.status(404).json({ error: 'چک‌لیست مورد نظر یافت نشد' });
      return;
    }
    res.json(updated);
  } catch (err) {
    console.error('[UPDATE /checklists/:id]', err);
    res.status(500).json({ error: 'امکان بروزرسانی چک‌لیست وجود ندارد' });
  }
};

apiRouter.put('/checklists/:id', handleChecklistUpdate);
apiRouter.patch('/checklists/:id', handleChecklistUpdate);

apiRouter.delete('/checklists/:id', (req: Request, res: Response) => {
  try {
    const removed = deleteChecklist(paramStr(req.params.id));
    if (!removed) {
      res.status(404).json({ error: 'چک‌لیست مورد نظر یافت نشد' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('[DELETE /checklists/:id]', err);
    res.status(500).json({ error: 'امکان حذف چک‌لیست وجود ندارد' });
  }
});

// --- Training Records ---
apiRouter.get('/training-records', (_req: Request, res: Response) => {
  try {
    res.json(getAllTrainingRecords());
  } catch (err) {
    console.error('[GET /training-records]', err);
    res.status(500).json({ error: 'امکان دریافت سوابق آموزش وجود ندارد' });
  }
});

apiRouter.post('/training-records', (req: Request, res: Response) => {
  try {
    const parsed = trainingCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message || 'اطلاعات آموزش نامعتبر است' });
      return;
    }
    const created = createTrainingRecord(parsed.data);
    res.status(201).json(created);
  } catch (err) {
    console.error('[POST /training-records]', err);
    res.status(500).json({ error: 'امکان ثبت سابقه آموزش وجود ندارد' });
  }
});

const handleTrainingUpdate = (req: Request, res: Response) => {
  try {
    const parsed = trainingCreateSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message || 'اطلاعات آموزش نامعتبر است' });
      return;
    }
    const updated = updateTrainingRecord(paramStr(req.params.id), parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'سابقه آموزش یافت نشد' });
      return;
    }
    res.json(updated);
  } catch (err) {
    console.error('[UPDATE /training-records/:id]', err);
    res.status(500).json({ error: 'امکان بروزرسانی سابقه آموزش وجود ندارد' });
  }
};

apiRouter.put('/training-records/:id', handleTrainingUpdate);
apiRouter.patch('/training-records/:id', handleTrainingUpdate);

apiRouter.delete('/training-records/:id', (req: Request, res: Response) => {
  try {
    const removed = deleteTrainingRecord(paramStr(req.params.id));
    if (!removed) {
      res.status(404).json({ error: 'سابقه آموزش یافت نشد' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('[DELETE /training-records/:id]', err);
    res.status(500).json({ error: 'امکان حذف سابقه آموزش وجود ندارد' });
  }
});

// --- Risk Assessments ---
apiRouter.get('/risk-assessments', (_req: Request, res: Response) => {
  try {
    res.json(getAllRiskAssessments());
  } catch (err) {
    console.error('[GET /risk-assessments]', err);
    res.status(500).json({ error: 'امکان دریافت ارزیابی‌های ریسک وجود ندارد' });
  }
});

apiRouter.post('/risk-assessments', (req: Request, res: Response) => {
  try {
    const parsed = riskCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message || 'اطلاعات ارزیابی ریسک نامعتبر است' });
      return;
    }
    const created = createRiskAssessment(parsed.data);
    res.status(201).json(created);
  } catch (err) {
    console.error('[POST /risk-assessments]', err);
    res.status(500).json({ error: 'امکان ثبت ارزیابی ریسک وجود ندارد' });
  }
});

const handleRiskUpdate = (req: Request, res: Response) => {
  try {
    const parsed = riskCreateSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message || 'اطلاعات ارزیابی ریسک نامعتبر است' });
      return;
    }
    const updated = updateRiskAssessment(paramStr(req.params.id), parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'ارزیابی ریسک یافت نشد' });
      return;
    }
    res.json(updated);
  } catch (err) {
    console.error('[UPDATE /risk-assessments/:id]', err);
    res.status(500).json({ error: 'امکان بروزرسانی ارزیابی ریسک وجود ندارد' });
  }
};

apiRouter.put('/risk-assessments/:id', handleRiskUpdate);
apiRouter.patch('/risk-assessments/:id', handleRiskUpdate);

apiRouter.delete('/risk-assessments/:id', (req: Request, res: Response) => {
  try {
    const removed = deleteRiskAssessment(paramStr(req.params.id));
    if (!removed) {
      res.status(404).json({ error: 'ارزیابی ریسک یافت نشد' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('[DELETE /risk-assessments/:id]', err);
    res.status(500).json({ error: 'امکان حذف ارزیابی ریسک وجود ندارد' });
  }
});

// --- Incidents ---
apiRouter.get('/incidents', (_req: Request, res: Response) => {
  try {
    res.json(getAllIncidents());
  } catch (err) {
    console.error('[GET /incidents]', err);
    res.status(500).json({ error: 'امکان دریافت حوادث وجود ندارد' });
  }
});

apiRouter.post('/incidents', (req: Request, res: Response) => {
  try {
    const parsed = incidentCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message || 'اطلاعات حادثه نامعتبر است' });
      return;
    }
    const created = createIncident(parsed.data);
    res.status(201).json(created);
  } catch (err) {
    console.error('[POST /incidents]', err);
    res.status(500).json({ error: 'امکان ثبت حادثه وجود ندارد' });
  }
});

const handleIncidentUpdate = (req: Request, res: Response) => {
  try {
    const parsed = incidentCreateSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message || 'اطلاعات حادثه نامعتبر است' });
      return;
    }
    const updated = updateIncident(paramStr(req.params.id), parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'حادثه مورد نظر یافت نشد' });
      return;
    }
    res.json(updated);
  } catch (err) {
    console.error('[UPDATE /incidents/:id]', err);
    res.status(500).json({ error: 'امکان بروزرسانی حادثه وجود ندارد' });
  }
};

apiRouter.put('/incidents/:id', handleIncidentUpdate);
apiRouter.patch('/incidents/:id', handleIncidentUpdate);

apiRouter.delete('/incidents/:id', (req: Request, res: Response) => {
  try {
    const removed = deleteIncident(paramStr(req.params.id));
    if (!removed) {
      res.status(404).json({ error: 'حادثه مورد نظر یافت نشد' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('[DELETE /incidents/:id]', err);
    res.status(500).json({ error: 'امکان حذف حادثه وجود ندارد' });
  }
});

// --- Personnel (shared with other internal apps) ---
apiRouter.get('/personnel', (_req: Request, res: Response) => {
  try {
    res.json(getPersonnelList());
  } catch (err) {
    console.error('[GET /personnel]', err);
    res.status(500).json({ error: 'امکان دریافت لیست پرسنل وجود ندارد' });
  }
});

apiRouter.post('/personnel', (req: Request, res: Response) => {
  try {
    const parsed = personnelCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message || 'اطلاعات پرسنل نامعتبر است' });
      return;
    }
    const created = createPersonnel(parsed.data);
    res.status(201).json(created);
  } catch (err: unknown) {
    console.error('[POST /personnel]', err);
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('UNIQUE')) {
      res.status(409).json({ error: 'کد پرسنلی تکراری است' });
      return;
    }
    res.status(500).json({ error: 'امکان ثبت پرسنل وجود ندارد' });
  }
});

const handlePersonnelUpdate = (req: Request, res: Response) => {
  try {
    const parsed = personnelCreateSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message || 'اطلاعات پرسنل نامعتبر است' });
      return;
    }
    const updated = updatePersonnel(paramStr(req.params.id), parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'پرسنل مورد نظر یافت نشد' });
      return;
    }
    res.json(updated);
  } catch (err: unknown) {
    console.error('[UPDATE /personnel/:id]', err);
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('UNIQUE')) {
      res.status(409).json({ error: 'کد پرسنلی تکراری است' });
      return;
    }
    res.status(500).json({ error: 'امکان بروزرسانی پرسنل وجود ندارد' });
  }
};

apiRouter.put('/personnel/:id', handlePersonnelUpdate);
apiRouter.patch('/personnel/:id', handlePersonnelUpdate);

apiRouter.delete('/personnel/:id', (req: Request, res: Response) => {
  try {
    const removed = deletePersonnel(paramStr(req.params.id));
    if (!removed) {
      res.status(404).json({ error: 'پرسنل مورد نظر یافت نشد' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('[DELETE /personnel/:id]', err);
    res.status(500).json({ error: 'امکان حذف پرسنل وجود ندارد' });
  }
});

// --- Settings ---
apiRouter.get('/settings', (_req: Request, res: Response) => {
  try {
    res.json(getSettings());
  } catch (err) {
    console.error('[GET /settings]', err);
    res.status(500).json({ error: 'امکان دریافت تنظیمات وجود ندارد' });
  }
});

const handleSettingsUpdate = (req: Request, res: Response) => {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'ساختار تنظیمات نامعتبر است' });
      return;
    }
    const updated = updateSettings(req.body as Record<string, unknown>);
    res.json(updated);
  } catch (err) {
    console.error('[UPDATE /settings]', err);
    res.status(500).json({ error: 'امکان ذخیره تنظیمات وجود ندارد' });
  }
};

apiRouter.put('/settings', handleSettingsUpdate);
apiRouter.post('/settings', handleSettingsUpdate);
apiRouter.patch('/settings', handleSettingsUpdate);

// --- Reset Database ---
apiRouter.post('/reset', (_req: Request, res: Response) => {
  try {
    resetDatabaseToInitial();
    res.json({ ok: true, counts: getDatabaseCounts() });
  } catch (err) {
    console.error('[POST /reset]', err);
    res.status(500).json({ error: 'امکان بازنشانی پایگاه داده وجود ندارد' });
  }
});

// --- Server-backed Auth Routes (replaces client localStorage auth) ---
apiRouter.get('/auth/session', (req: Request, res: Response) => {
  try {
    const sessionRow = getAuthenticatedSession(req);
    if (!sessionRow) {
      res.json({ session: null });
      return;
    }
    res.json({
      session: {
        access_token: sessionRow.token,
        expires_at: sessionRow.expires_at,
        user: {
          id: sessionRow.user_id,
          email: sessionRow.email,
          user_metadata: { name: sessionRow.name },
        },
      },
    });
  } catch (err) {
    console.error('[GET /auth/session]', err);
    res.status(500).json({ error: 'خطا در بررسی نشست کاربری' });
  }
});

apiRouter.get('/auth/first-run', (_req: Request, res: Response) => {
  try {
    const users = getModuleRows('local_users');
    res.json({ isFirstRun: users.length === 0 });
  } catch (err) {
    console.error('[GET /auth/first-run]', err);
    res.status(500).json({ error: 'خطا در بررسی وضعیت سامانه' });
  }
});

apiRouter.post('/auth/signup', (req: Request, res: Response) => {
  try {
    const schema = z.object({
      email: z.string().trim().email('ایمیل معتبر نیست').max(255),
      password: z.string().min(6, 'رمز عبور باید حداقل ۶ کاراکتر باشد').max(100),
      name: z.string().trim().max(100).optional(),
      department: z.string().trim().max(100).optional().nullable(),
      phone: z.string().trim().max(50).optional().nullable(),
      role: z.string().trim().max(50).optional(),
      organization_id: z.string().trim().max(120).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0]?.message || 'اطلاعات ثبت‌نام نامعتبر است' });
      return;
    }

    const emailTrim = parsed.data.email.toLowerCase();
    const existingUsers = getModuleRows('local_users');
    if (existingUsers.some((u) => String(u.email || '').toLowerCase() === emailTrim)) {
      res.status(409).json({ error: 'already registered' });
      return;
    }

    const isFirstUser = existingUsers.length === 0;
    if (!isFirstUser) {
      const caller = getAuthenticatedSession(req);
      if (!caller) {
        res.status(403).json({ error: 'ثبت‌نام عمومی غیرفعال است. لطفاً از مدیر سیستم درخواست حساب کنید.' });
        return;
      }
      const roles = getModuleRows('user_roles');
      const callerRole = roles.find((r) => r.user_id === caller.user_id)?.role;
      if (callerRole !== 'admin' && callerRole !== 'developer') {
        res.status(403).json({ error: 'فقط مدیر سیستم می‌تواند کاربر جدید ایجاد کند.' });
        return;
      }
    }

    const { hash, salt } = hashSecret(parsed.data.password);
    const recoveryCode = generateRecoveryCode();
    const { hash: recHash, salt: recSalt } = hashSecret(normalizeRecoveryCode(recoveryCode));
    const userId = crypto.randomUUID();
    const role = isFirstUser ? 'admin' : (parsed.data.role || 'viewer');
    const displayName = parsed.data.name || emailTrim.split('@')[0];
    const now = new Date().toISOString();

    upsertModuleRow('local_users', {
      id: userId,
      email: emailTrim,
      name: displayName,
      department: parsed.data.department ?? null,
      phone: parsed.data.phone ?? null,
      organization_id: parsed.data.organization_id ?? null,
      password_hash: hash,
      password_salt: salt,
      recovery_hash: recHash,
      recovery_salt: recSalt,
      active: true,
      created_at: now,
    });

    upsertModuleRow('user_profiles', {
      id: crypto.randomUUID(),
      user_id: userId,
      name: displayName,
      email: emailTrim,
      department: parsed.data.department ?? null,
      phone: parsed.data.phone ?? null,
      organization_id: parsed.data.organization_id ?? null,
      active: true,
    });

    upsertModuleRow('user_roles', {
      id: crypto.randomUUID(),
      user_id: userId,
      role,
    });

    upsertModuleRow('role_audit_log', {
      id: crypto.randomUUID(),
      user_id: userId,
      target_user_id: userId,
      changed_by: userId,
      role_changed: role,
      action: 'granted',
      changed_at: now,
    });

    res.status(201).json({
      user: { id: userId, email: emailTrim, user_metadata: { name: displayName } },
      session: null,
      recoveryCode,
    });
  } catch (err) {
    console.error('[POST /auth/signup]', err);
    res.status(500).json({ error: 'خطا در ثبت‌نام کاربر' });
  }
});

apiRouter.post('/auth/signin', (req: Request, res: Response) => {
  try {
    const schema = z.object({
      email: z.string().trim().email().max(255),
      password: z.string().min(1).max(100),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid login credentials' });
      return;
    }

    const emailTrim = parsed.data.email.toLowerCase();
    const users = getModuleRows('local_users');
    const user = users.find((u) => String(u.email || '').toLowerCase() === emailTrim);

    if (!user || typeof user.password_hash !== 'string' || typeof user.password_salt !== 'string') {
      res.status(401).json({ error: 'Invalid login credentials' });
      return;
    }
    if (user.active === false) {
      res.status(403).json({ error: 'Account is disabled' });
      return;
    }

    const ok = verifySecret(parsed.data.password, user.password_hash, user.password_salt);
    if (!ok) {
      res.status(401).json({ error: 'Invalid login credentials' });
      return;
    }

    const sessionRow = createServerSession({
      id: String(user.id),
      email: String(user.email),
      name: (user.name as string) ?? null,
    });
    setSessionCookie(req, res, sessionRow.token);

    res.json({
      session: {
        access_token: sessionRow.token,
        expires_at: sessionRow.expires_at,
        user: {
          id: sessionRow.user_id,
          email: sessionRow.email,
          user_metadata: { name: sessionRow.name },
        },
      },
    });
  } catch (err) {
    console.error('[POST /auth/signin]', err);
    res.status(500).json({ error: 'خطا در ورود به سیستم' });
  }
});

apiRouter.post('/auth/signout', (req: Request, res: Response) => {
  try {
    const token = getRequestToken(req);
    if (token) deleteServerSession(token);
    clearSessionCookie(req, res);
    res.json({ ok: true });
  } catch (err) {
    console.error('[POST /auth/signout]', err);
    res.status(500).json({ error: 'خطا در خروج از سیستم' });
  }
});

apiRouter.post('/auth/reset-recovery', (req: Request, res: Response) => {
  try {
    const schema = z.object({
      email: z.string().trim().email().max(255),
      recoveryCode: z.string().trim().min(4).max(100),
      newPassword: z.string().min(6).max(100),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'اطلاعات بازیابی نامعتبر است' });
      return;
    }

    const emailTrim = parsed.data.email.toLowerCase();
    const users = getModuleRows('local_users');
    const user = users.find((u) => String(u.email || '').toLowerCase() === emailTrim);

    if (!user || typeof user.recovery_hash !== 'string' || typeof user.recovery_salt !== 'string') {
      res.status(400).json({ error: 'کاربر یا کد بازیابی نامعتبر است' });
      return;
    }

    const ok = verifySecret(normalizeRecoveryCode(parsed.data.recoveryCode), user.recovery_hash, user.recovery_salt);
    if (!ok) {
      res.status(400).json({ error: 'کد بازیابی نادرست است' });
      return;
    }

    const { hash, salt } = hashSecret(parsed.data.newPassword);
    upsertModuleRow('local_users', { ...user, password_hash: hash, password_salt: salt });
    res.json({ ok: true });
  } catch (err) {
    console.error('[POST /auth/reset-recovery]', err);
    res.status(500).json({ error: 'خطا در بازنشانی رمز عبور' });
  }
});

apiRouter.post('/auth/regenerate-recovery', (req: Request, res: Response) => {
  try {
    const session = getAuthenticatedSession(req);
    if (!session) {
      res.status(401).json({ error: 'احراز هویت الزامی است' });
      return;
    }
    const targetUserId = typeof req.body?.userId === 'string' && req.body.userId ? req.body.userId : session.user_id;
    const users = getModuleRows('local_users');
    const user = users.find((u) => u.id === targetUserId);
    if (!user) {
      res.status(404).json({ error: 'کاربر یافت نشد' });
      return;
    }
    const code = generateRecoveryCode();
    const { hash, salt } = hashSecret(normalizeRecoveryCode(code));
    upsertModuleRow('local_users', { ...user, recovery_hash: hash, recovery_salt: salt });
    res.json({ recoveryCode: code });
  } catch (err) {
    console.error('[POST /auth/regenerate-recovery]', err);
    res.status(500).json({ error: 'خطا در تولید کد بازیابی' });
  }
});

apiRouter.post('/auth/emergency-reset', (req: Request, res: Response) => {
  try {
    const { newPassword, confirmation, targetEmail } = req.body || {};
    if (confirmation !== 'RESET-ADMIN') {
      res.status(400).json({ error: 'عبارت تأیید نادرست است' });
      return;
    }
    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      res.status(400).json({ error: 'رمز جدید باید حداقل ۸ کاراکتر باشد' });
      return;
    }

    const roles = getModuleRows('user_roles');
    const privilegedUserIds = roles
      .filter((r) => r.role === 'admin' || r.role === 'developer')
      .map((r) => String(r.user_id));

    const users = getModuleRows('local_users');
    let admin: Record<string, unknown> | undefined;
    if (typeof targetEmail === 'string' && targetEmail.trim()) {
      const emailTrim = targetEmail.trim().toLowerCase();
      admin = users.find((u) => String(u.email || '').toLowerCase() === emailTrim);
      if (!admin || !privilegedUserIds.includes(String(admin.id))) {
        res.status(404).json({ error: 'این ایمیل نقش مدیر سیستم یا توسعه‌دهنده ندارد' });
        return;
      }
    } else {
      admin = users
        .filter((u) => privilegedUserIds.includes(String(u.id)))
        .sort((a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')))[0];
    }

    if (!admin) {
      res.status(404).json({ error: 'کاربر مدیر یافت نشد' });
      return;
    }

    const { hash, salt } = hashSecret(newPassword);
    const newRecovery = generateRecoveryCode();
    const { hash: rH, salt: rS } = hashSecret(normalizeRecoveryCode(newRecovery));
    upsertModuleRow('local_users', {
      ...admin,
      password_hash: hash,
      password_salt: salt,
      recovery_hash: rH,
      recovery_salt: rS,
      active: true,
    });
    res.json({ email: admin.email });
  } catch (err) {
    console.error('[POST /auth/emergency-reset]', err);
    res.status(500).json({ error: 'خطا در بازنشانی اضطراری مدیر' });
  }
});

// --- Extended HSE Module Table Routes (Organizations, Health Exams, Permits, Daily Reports, Ergonomics, RBAC) ---
apiRouter.get('/tables/:table', (req: Request, res: Response) => {
  try {
    const table = paramStr(req.params.table);
    if (!isAllowedModuleTable(table)) {
      res.status(400).json({ error: 'جدول نامعتبر است' });
      return;
    }
    let rows = getModuleRows(table);
    if (table === 'local_users') {
      rows = rows.map(sanitizeUserRow);
    }
    const { filters, order, limit } = parseTableFilters(req.query);
    res.json(applyTableFilters(rows, filters, order, limit));
  } catch (err) {
    console.error('[GET /tables/:table]', err);
    res.status(500).json({ error: 'امکان دریافت اطلاعات وجود ندارد' });
  }
});

apiRouter.post('/tables/:table', (req: Request, res: Response) => {
  try {
    const table = paramStr(req.params.table);
    if (!isAllowedModuleTable(table)) {
      res.status(400).json({ error: 'جدول نامعتبر است' });
      return;
    }
    const items = Array.isArray(req.body) ? req.body : [req.body];
    const saved = items.map((item) => {
      const row = upsertModuleRow(table, (item && typeof item === 'object' ? item : {}) as Record<string, unknown>);
      return table === 'local_users' ? sanitizeUserRow(row) : row;
    });
    res.status(201).json(saved);
  } catch (err) {
    console.error('[POST /tables/:table]', err);
    res.status(500).json({ error: 'امکان ذخیره اطلاعات وجود ندارد' });
  }
});

apiRouter.patch('/tables/:table', (req: Request, res: Response) => {
  try {
    const table = paramStr(req.params.table);
    if (!isAllowedModuleTable(table)) {
      res.status(400).json({ error: 'جدول نامعتبر است' });
      return;
    }
    const all = getModuleRows(table);
    const { filters } = parseTableFilters(req.query);
    const matches = applyTableFilters(all, filters, null, null);
    const patch = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const saved = matches.map((existing) => {
      const merged = { ...existing, ...patch, id: existing.id };
      const row = upsertModuleRow(table, merged);
      return table === 'local_users' ? sanitizeUserRow(row) : row;
    });
    res.json(saved);
  } catch (err) {
    console.error('[PATCH /tables/:table]', err);
    res.status(500).json({ error: 'امکان بروزرسانی اطلاعات وجود ندارد' });
  }
});

apiRouter.delete('/tables/:table', (req: Request, res: Response) => {
  try {
    const table = paramStr(req.params.table);
    if (!isAllowedModuleTable(table)) {
      res.status(400).json({ error: 'جدول نامعتبر است' });
      return;
    }
    const all = getModuleRows(table);
    const { filters } = parseTableFilters(req.query);
    const matches = applyTableFilters(all, filters, null, null);
    for (const row of matches) {
      if (typeof row.id === 'string') deleteModuleRow(table, row.id);
    }
    res.json({ ok: true, deleted: matches.length });
  } catch (err) {
    console.error('[DELETE /tables/:table]', err);
    res.status(500).json({ error: 'امکان حذف اطلاعات وجود ندارد' });
  }
});

// Unknown API routes return 404 JSON instead of SPA HTML
apiRouter.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'مسیر API یافت نشد' });
});

app.use(`${BASE_PATH}/api`, apiRouter);

// Redirect root "/" to "${BASE_PATH}/" when BASE_PATH is non-empty
if (BASE_PATH) {
  app.get('/', (_req: Request, res: Response) => {
    res.redirect(`${BASE_PATH}/`);
  });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'GET' && req.originalUrl === BASE_PATH) {
      res.redirect(`${BASE_PATH}/`);
      return;
    }
    next();
  });
}

async function startServer(): Promise<void> {
  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtmlPath = path.join(distDir, 'index.html');

    app.use(BASE_PATH || '/', express.static(distDir, { index: 'index.html' }));

    // SPA fallback: route all non-API GET requests to dist/index.html
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== 'GET') {
        next();
        return;
      }
      if (req.path.startsWith(`${BASE_PATH}/api`)) {
        next();
        return;
      }
      if (fs.existsSync(indexHtmlPath)) {
        res.sendFile(indexHtmlPath);
        return;
      }
      res.status(404).send('Build output not found. Run npm run build first.');
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SafeWork HSE Server running at http://0.0.0.0:${PORT}${BASE_PATH}/ (mode=${IS_PROD ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
