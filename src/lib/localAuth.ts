import { apiRequest } from './api';

type AppRole =
  | 'admin' | 'safety_officer' | 'supervisor' | 'medical_officer'
  | 'senior_manager' | 'developer' | 'viewer';

export interface LocalUser {
  id: string;
  email: string;
  name?: string | null;
  department?: string | null;
  phone?: string | null;
  organization_id?: string | null;
  active?: boolean;
  created_at?: string;
}

export interface LocalSession {
  access_token: string;
  refresh_token?: string;
  expires_at: number;
  user: { id: string; email: string; user_metadata: { name?: string | null } };
}

// In-memory session cache only (no localStorage)
let memorySession: LocalSession | null = null;
const listeners = new Set<(event: string, session: LocalSession | null) => void>();

function notify(event: string, session: LocalSession | null) {
  for (const l of listeners) {
    try {
      l(event, session);
    } catch {
      // ignore listener errors
    }
  }
}

export function getStoredSession(): LocalSession | null {
  if (memorySession && memorySession.expires_at && memorySession.expires_at < Date.now() / 1000) {
    memorySession = null;
  }
  return memorySession;
}

export function onAuthChange(
  cb: (event: string, session: LocalSession | null) => void
): { data: { subscription: { unsubscribe: () => void } } } {
  listeners.add(cb);
  return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } };
}

export async function signUp(
  email: string,
  password: string,
  meta?: { name?: string; department?: string; phone?: string; role?: AppRole; organization_id?: string | null }
): Promise<{ user: LocalSession['user'] | null; session: LocalSession | null; recoveryCode?: string | null; error: any }> {
  try {
    const res = await apiRequest<{
      user: LocalSession['user'] | null;
      session: LocalSession | null;
      recoveryCode?: string | null;
    }>('api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({
        email,
        password,
        name: meta?.name,
        department: meta?.department,
        phone: meta?.phone,
        role: meta?.role,
        organization_id: meta?.organization_id,
      }),
    });
    return {
      user: res.user,
      session: res.session,
      recoveryCode: res.recoveryCode ?? null,
      error: null,
    };
  } catch (e: any) {
    return { user: null, session: null, error: { message: e?.message || 'خطا در ثبت‌نام' } };
  }
}

export async function resetPasswordWithRecoveryCode(
  email: string,
  recoveryCode: string,
  newPassword: string
): Promise<{ error: any }> {
  try {
    await apiRequest('api/auth/reset-recovery', {
      method: 'POST',
      body: JSON.stringify({ email, recoveryCode, newPassword }),
    });
    return { error: null };
  } catch (e: any) {
    return { error: { message: e?.message || 'خطا در بازنشانی رمز عبور' } };
  }
}

export async function regenerateRecoveryCode(
  userId: string
): Promise<{ recoveryCode: string | null; error: any }> {
  try {
    const res = await apiRequest<{ recoveryCode: string }>('api/auth/regenerate-recovery', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
    return { recoveryCode: res.recoveryCode, error: null };
  } catch (e: any) {
    return { recoveryCode: null, error: { message: e?.message || 'خطا در تولید کد بازیابی' } };
  }
}

export async function emergencyResetAdminPassword(
  newPassword: string,
  confirmation: string,
  targetEmail?: string
): Promise<{ email: string | null; error: any }> {
  try {
    const res = await apiRequest<{ email: string }>('api/auth/emergency-reset', {
      method: 'POST',
      body: JSON.stringify({ newPassword, confirmation, targetEmail }),
    });
    return { email: res.email, error: null };
  } catch (e: any) {
    return { email: null, error: { message: e?.message || 'خطا در بازنشانی مدیر' } };
  }
}

export async function signIn(
  email: string,
  password: string
): Promise<{ session: LocalSession | null; error: any }> {
  try {
    const res = await apiRequest<{ session: LocalSession }>('api/auth/signin', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    memorySession = res.session ?? null;
    notify('SIGNED_IN', memorySession);
    return { session: memorySession, error: null };
  } catch (e: any) {
    return { session: null, error: { message: e?.message || 'Invalid login credentials' } };
  }
}

export async function signOut(): Promise<void> {
  try {
    await apiRequest('api/auth/signout', { method: 'POST' });
  } catch {
    // ignore network errors during signout
  }
  memorySession = null;
  notify('SIGNED_OUT', null);
}

export async function getSession(): Promise<{ session: LocalSession | null }> {
  try {
    const res = await apiRequest<{ session: LocalSession | null }>('api/auth/session');
    memorySession = res.session ?? null;
    return { session: memorySession };
  } catch {
    return { session: memorySession };
  }
}

export async function getUser(): Promise<{ user: LocalSession['user'] | null }> {
  const { session } = await getSession();
  return { user: session?.user ?? null };
}

export async function adminCreateUser(input: {
  email: string;
  password: string;
  name: string;
  department?: string | null;
  phone?: string | null;
  role: AppRole;
  organization_id?: string | null;
}): Promise<{ error: any; recoveryCode?: string | null }> {
  const { error, recoveryCode } = await signUp(input.email, input.password, {
    name: input.name,
    department: input.department ?? undefined,
    phone: input.phone ?? undefined,
    role: input.role,
    organization_id: input.organization_id ?? null,
  });
  return { error, recoveryCode };
}

export async function isFirstSignup(): Promise<boolean> {
  try {
    const res = await apiRequest<{ isFirstRun: boolean }>('api/auth/first-run');
    return Boolean(res.isFirstRun);
  } catch {
    return false;
  }
}

export async function wipeLocal(): Promise<void> {
  memorySession = null;
}
