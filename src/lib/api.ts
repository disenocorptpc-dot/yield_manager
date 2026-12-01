import type { Project } from '../types';
import { normalizeProject } from './yieldLogic';

const TOKEN_KEY = 'yield_token';
const USER_KEY = 'yield_user';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): string {
  return localStorage.getItem(USER_KEY) || 'Equipo 3D';
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem('yield_auth');
}

function authHeaders(): HeadersInit {
  const token = getStoredToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function loginApi(password: string, userName: string): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch('/api/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password, userName }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success || !data.token) {
    return { ok: false, error: data.error || 'Contraseña incorrecta' };
  }
  localStorage.setItem(TOKEN_KEY, data.token);
  localStorage.setItem(USER_KEY, userName.trim() || 'Equipo 3D');
  return { ok: true };
}

export async function verifySessionApi(): Promise<boolean> {
  const token = getStoredToken();
  if (!token) return false;
  try {
    const res = await fetch('/api/auth', { headers: authHeaders() });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchProjectsApi(): Promise<Project[]> {
  const res = await fetch('/api/projects', { headers: authHeaders() });
  if (res.status === 401) {
    clearSession();
    throw new Error('SESSION_EXPIRED');
  }
  if (!res.ok) {
    throw new Error(`Error del servidor (${res.status})`);
  }
  const data = await res.json();
  return Array.isArray(data) ? data.map(normalizeProject) : [];
}

export async function createProjectApi(project: Project): Promise<Project> {
  const res = await fetch('/api/projects', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ project: { ...project, updatedBy: getStoredUser() } }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'No se pudo crear el proyecto');
  }
  return normalizeProject(data.project);
}

export async function updateProjectApi(project: Project): Promise<Project> {
  const res = await fetch(`/api/projects/${encodeURIComponent(project.id)}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({ project: { ...project, updatedBy: getStoredUser() } }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'No se pudo actualizar el proyecto');
  }
  return normalizeProject(data.project);
}

export async function deleteProjectApi(id: string): Promise<void> {
  const res = await fetch(`/api/projects/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'No se pudo eliminar el proyecto');
  }
}

export async function clearAllProjectsApi(): Promise<void> {
  const res = await fetch('/api/projects', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ action: 'clear_all' }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'No se pudo limpiar la base');
  }
}
