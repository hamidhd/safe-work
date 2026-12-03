import {
  apiRequest,
  incidentsApi,
  riskAssessmentsApi,
  trainingRecordsApi,
} from './api';

export const TABLES = [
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
  'risk_assessments',
  'safety_trainings',
  'incidents',
  'work_permits',
  'daily_reports',
] as const;

export type TableName = (typeof TABLES)[number] | 'health_examinations_limited';

function resolveTable(name: string): string {
  if (name === 'health_examinations_limited') return 'health_examinations';
  return name;
}

function mapIncidentFromServer(row: any) {
  return {
    id: row.id,
    incident_date: row.date,
    date: row.date,
    location: row.location,
    description: row.description,
    severity: row.severity,
    immediate_action: row.actions,
    actions: row.actions,
    type: row.type || 'حادثه',
    status: row.status || 'ثبت شده',
  };
}

function mapRiskFromServer(row: any) {
  return {
    id: row.id,
    assessment_id: row.id,
    task: row.task,
    process_name: row.task,
    area: row.task,
    hazard: Array.isArray(row.hazards) ? row.hazards.join('، ') : '',
    hazards: Array.isArray(row.hazards) ? row.hazards : [],
    hazard_category: 'ایمنی',
    probability: row.riskLevel === 'بالا' ? 'بالا' : row.riskLevel === 'متوسط' ? 'متوسط' : 'کم',
    severity: row.riskLevel === 'بالا' ? 'بالا' : row.riskLevel === 'متوسط' ? 'متوسط' : 'کم',
    risk_level: row.riskLevel,
    riskLevel: row.riskLevel,
    risk_score: row.riskLevel === 'بالا' ? 9 : row.riskLevel === 'متوسط' ? 4 : 1,
    existing_controls: Array.isArray(row.controls) ? row.controls : [],
    controls: Array.isArray(row.controls) ? row.controls : [],
    responsible_person_id: row.assessor,
    assessor: row.assessor,
    review_date: row.date,
    date: row.date,
    created_at: row.date,
    status: 'تأیید شده',
  };
}

function mapTrainingFromServer(row: any) {
  return {
    id: row.id,
    personnelId: row.personnelId,
    training_title: row.trainingType,
    training_type: row.trainingType,
    trainingType: row.trainingType,
    training_date: row.date,
    date: row.date,
    duration_hours: Number(row.duration) || 0,
    duration: Number(row.duration) || 0,
    instructor_name: row.instructor,
    instructor: row.instructor,
    certificate: row.certificate,
    certificate_issued: Boolean(row.certificate),
    training_content: row.notes,
    notes: row.notes,
    department: row.personnelId,
    participants: [],
    objectives: [],
    assessment_method: 'آزمون',
    pass_score: 70,
    status: 'تکمیل شده',
    attendance_count: 1,
    pass_count: 1,
    follow_up_required: false,
  };
}

export async function getAll(table: string): Promise<any[]> {
  const t = resolveTable(table);
  if (t === 'incidents') {
    const rows = await incidentsApi.getAll();
    return rows.map(mapIncidentFromServer);
  }
  if (t === 'risk_assessments') {
    const rows = await riskAssessmentsApi.getAll();
    return rows.map(mapRiskFromServer);
  }
  if (t === 'safety_trainings') {
    const rows = await trainingRecordsApi.getAll();
    return rows.map(mapTrainingFromServer);
  }
  return apiRequest<any[]>(`api/tables/${encodeURIComponent(t)}`);
}

export async function getById(table: string, id: string): Promise<any | null> {
  const rows = await getAll(table);
  return rows.find((r) => r.id === id) ?? null;
}

export async function putRow(table: string, row: any): Promise<any> {
  const t = resolveTable(table);
  if (t === 'incidents') {
    const created = await incidentsApi.create({
      id: row.id,
      date: row.incident_date || row.date || new Date().toISOString().split('T')[0],
      location: row.location || 'نامشخص',
      description: row.description || '',
      severity: row.severity || 'کم',
      actions: row.immediate_action || row.actions || '',
    });
    return mapIncidentFromServer(created);
  }
  if (t === 'risk_assessments') {
    const created = await riskAssessmentsApi.create({
      id: row.id,
      task: row.task || row.process_name || row.area || 'ارزیابی ریسک',
      hazards: Array.isArray(row.hazards) ? row.hazards : row.hazard ? [row.hazard] : [],
      riskLevel: row.risk_level || row.riskLevel || 'کم',
      controls: Array.isArray(row.controls)
        ? row.controls
        : Array.isArray(row.existing_controls)
          ? row.existing_controls
          : [],
      assessor: row.assessor || row.responsible_person_id || 'کارشناس HSE',
      date: row.date || row.review_date || new Date().toISOString().split('T')[0],
    });
    return mapRiskFromServer(created);
  }
  if (t === 'safety_trainings') {
    const created = await trainingRecordsApi.create({
      id: row.id,
      personnelId: row.personnelId || row.department || 'per-001',
      trainingType: row.trainingType || row.training_title || row.training_type || 'دوره ایمنی',
      date: row.date || row.training_date || new Date().toISOString().split('T')[0],
      duration: Number(row.duration ?? row.duration_hours) || 0,
      instructor: row.instructor || row.instructor_name || '',
      certificate: row.certificate || (row.certificate_issued ? 'صادر شده' : ''),
      notes: row.notes || row.training_content || '',
    });
    return mapTrainingFromServer(created);
  }

  const saved = await apiRequest<any[]>(`api/tables/${encodeURIComponent(t)}`, {
    method: 'POST',
    body: JSON.stringify(row),
  });
  return Array.isArray(saved) ? saved[0] : saved;
}

export async function updateRow(table: string, id: string, patch: any): Promise<any | null> {
  const t = resolveTable(table);
  if (t === 'incidents') {
    const updated = await incidentsApi.update(id, {
      date: patch.incident_date ?? patch.date,
      location: patch.location,
      description: patch.description,
      severity: patch.severity,
      actions: patch.immediate_action ?? patch.actions,
    });
    return mapIncidentFromServer(updated);
  }
  if (t === 'risk_assessments') {
    const updated = await riskAssessmentsApi.update(id, {
      task: patch.task ?? patch.process_name ?? patch.area,
      hazards: patch.hazards ?? (patch.hazard ? [patch.hazard] : undefined),
      riskLevel: patch.risk_level ?? patch.riskLevel,
      controls: patch.controls ?? patch.existing_controls,
      assessor: patch.assessor ?? patch.responsible_person_id,
      date: patch.date ?? patch.review_date,
    });
    return mapRiskFromServer(updated);
  }
  if (t === 'safety_trainings') {
    const updated = await trainingRecordsApi.update(id, {
      personnelId: patch.personnelId ?? patch.department,
      trainingType: patch.trainingType ?? patch.training_title ?? patch.training_type,
      date: patch.date ?? patch.training_date,
      duration: patch.duration ?? patch.duration_hours,
      instructor: patch.instructor ?? patch.instructor_name,
      certificate: patch.certificate,
      notes: patch.notes ?? patch.training_content,
    });
    return mapTrainingFromServer(updated);
  }

  const q = new URLSearchParams({ 'eq:id': JSON.stringify(id) }).toString();
  const saved = await apiRequest<any[]>(`api/tables/${encodeURIComponent(t)}?${q}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
  return Array.isArray(saved) ? saved[0] ?? null : saved;
}

export async function deleteRow(table: string, id: string): Promise<void> {
  const t = resolveTable(table);
  if (t === 'incidents') {
    await incidentsApi.remove(id);
    return;
  }
  if (t === 'risk_assessments') {
    await riskAssessmentsApi.remove(id);
    return;
  }
  if (t === 'safety_trainings') {
    await trainingRecordsApi.remove(id);
    return;
  }

  const q = new URLSearchParams({ 'eq:id': JSON.stringify(id) }).toString();
  await apiRequest(`api/tables/${encodeURIComponent(t)}?${q}`, {
    method: 'DELETE',
  });
}

export async function countTable(table: string): Promise<number> {
  const rows = await getAll(table);
  return rows.length;
}

type Filter = { col: string; op: 'eq' | 'neq' | 'in' | 'gte' | 'lte'; val: any };

class ServerQueryBuilder<T = any> implements PromiseLike<{ data: T | null; error: any }> {
  private filters: Filter[] = [];
  private orderCol?: string;
  private orderAsc = true;
  private limitN?: number;
  private mode: 'select' | 'insert' | 'update' | 'delete' = 'select';
  private payload: any = null;
  private wantSingle = false;
  private wantMaybeSingle = false;

  constructor(private table: string) {}

  select(_cols?: string): this {
    return this;
  }
  eq(col: string, val: any): this { this.filters.push({ col, op: 'eq', val }); return this; }
  neq(col: string, val: any): this { this.filters.push({ col, op: 'neq', val }); return this; }
  in(col: string, val: any[]): this { this.filters.push({ col, op: 'in', val }); return this; }
  gte(col: string, val: any): this { this.filters.push({ col, op: 'gte', val }); return this; }
  lte(col: string, val: any): this { this.filters.push({ col, op: 'lte', val }); return this; }
  order(col: string, opts?: { ascending?: boolean }): this {
    this.orderCol = col;
    this.orderAsc = opts?.ascending !== false;
    return this;
  }
  limit(n: number): this { this.limitN = n; return this; }
  single(): this { this.wantSingle = true; return this; }
  maybeSingle(): this { this.wantMaybeSingle = true; return this; }
  insert(row: any | any[]): this { this.mode = 'insert'; this.payload = row; return this; }
  update(row: any): this { this.mode = 'update'; this.payload = row; return this; }
  delete(): this { this.mode = 'delete'; return this; }
  upsert(row: any | any[]): this { this.mode = 'insert'; this.payload = row; return this; }

  private applyFilters(rows: any[]): any[] {
    return rows.filter((r) =>
      this.filters.every((f) => {
        const v = r?.[f.col];
        switch (f.op) {
          case 'eq': return v === f.val;
          case 'neq': return v !== f.val;
          case 'in': return Array.isArray(f.val) && f.val.includes(v);
          case 'gte': return v >= f.val;
          case 'lte': return v <= f.val;
        }
      })
    );
  }

  private async run(): Promise<{ data: any; error: any }> {
    try {
      const table = this.table;

      if (this.mode === 'select') {
        let rows = await getAll(table);
        rows = this.applyFilters(rows);
        if (this.orderCol) {
          rows.sort((a, b) => {
            const av = a?.[this.orderCol!];
            const bv = b?.[this.orderCol!];
            if (av === bv) return 0;
            if (av == null) return 1;
            if (bv == null) return -1;
            return (av < bv ? -1 : 1) * (this.orderAsc ? 1 : -1);
          });
        }
        if (this.limitN != null) rows = rows.slice(0, this.limitN);
        if (this.wantSingle) {
          return {
            data: rows[0] ?? null,
            error: rows.length === 0 ? { message: 'No rows' } : null,
          };
        }
        if (this.wantMaybeSingle) {
          return { data: rows[0] ?? null, error: null };
        }
        return { data: rows, error: null };
      }

      if (this.mode === 'insert') {
        const rows = Array.isArray(this.payload) ? this.payload : [this.payload];
        const saved: any[] = [];
        for (const r of rows) {
          saved.push(await putRow(table, r));
        }
        return { data: this.wantSingle ? saved[0] : saved, error: null };
      }

      if (this.mode === 'update') {
        const rows = this.applyFilters(await getAll(table));
        const saved: any[] = [];
        for (const r of rows) {
          const u = await updateRow(table, r.id, this.payload);
          if (u) saved.push(u);
        }
        return { data: this.wantSingle ? saved[0] ?? null : saved, error: null };
      }

      if (this.mode === 'delete') {
        const rows = this.applyFilters(await getAll(table));
        for (const r of rows) {
          await deleteRow(table, r.id);
        }
        return { data: rows, error: null };
      }

      return { data: null, error: { message: 'Unknown mode' } };
    } catch (e: any) {
      return { data: null, error: { message: e?.message || 'خطا در ارتباط با سرور' } };
    }
  }

  then<R1 = { data: any; error: any }, R2 = never>(
    onfulfilled?: ((value: { data: any; error: any }) => R1 | PromiseLike<R1>) | null,
    onrejected?: ((reason: any) => R2 | PromiseLike<R2>) | null,
  ): PromiseLike<R1 | R2> {
    return this.run().then(onfulfilled as any, onrejected as any);
  }
}

export function from(table: string): any {
  return new ServerQueryBuilder(resolveTable(table));
}
