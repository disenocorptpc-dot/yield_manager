import type { Piece, Project } from '../types';
import { normalizeProject } from './yieldLogic';

const TOKEN_KEY = 'yield_token';
const USER_KEY = 'yield_user';
const ROLE_KEY = 'yield_role';

export interface AppUser {
  email: string;
  name: string;
  role: 'admin' | 'member';
  created_at?: string;
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): string {
  return localStorage.getItem(USER_KEY) || 'Equipo 3D';
}

export function getStoredRole(): 'admin' | 'member' {
  return localStorage.getItem(ROLE_KEY) === 'admin' ? 'admin' : 'member';
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(ROLE_KEY);
  localStorage.removeItem('yield_auth');
}

function authHeaders(): HeadersInit {
  const token = getStoredToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function loginApi(email: string, password: string): Promise<{ ok: boolean; userName?: string; role?: 'admin' | 'member'; error?: string }> {
  const res = await fetch('/api/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success || !data.token) {
    return { ok: false, error: data.error || 'Credenciales incorrectas' };
  }
  const displayUser = data.userName || email.trim().toLowerCase();
  const role = data.role === 'admin' ? 'admin' : 'member';
  localStorage.setItem(TOKEN_KEY, data.token);
  localStorage.setItem(USER_KEY, displayUser);
  localStorage.setItem(ROLE_KEY, role);
  return { ok: true, userName: displayUser, role };
}

export async function verifySessionApi(): Promise<{ ok: boolean; role?: 'admin' | 'member'; email?: string }> {
  const token = getStoredToken();
  if (!token) return { ok: false };
  try {
    const res = await fetch('/api/auth', { headers: authHeaders() });
    if (!res.ok) return { ok: false };
    const data = await res.json().catch(() => ({}));
    if (data.role) localStorage.setItem(ROLE_KEY, data.role);
    if (data.email) localStorage.setItem(USER_KEY, data.email);
    return { ok: true, role: data.role, email: data.email };
  } catch {
    return { ok: false };
  }
}

export async function fetchUsersApi(): Promise<AppUser[]> {
  const res = await fetch('/api/users', { headers: authHeaders() });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'No se pudieron cargar los usuarios');
  return Array.isArray(data.users) ? data.users : [];
}

export async function saveUserApi(payload: { email: string; name: string; role: 'admin' | 'member'; password: string }): Promise<void> {
  const res = await fetch('/api/users', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'Error al guardar usuario');
}

export async function deleteUserApi(email: string): Promise<void> {
  const res = await fetch(`/api/users?email=${encodeURIComponent(email)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'Error al eliminar usuario');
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

// ── Resguardo 3D (Pieces & Binary Images) ──────────────────────────────────

export function normalizePiece(raw: any): Piece {
  const loc = String(raw.location || '');
  let status: Piece['status'] = raw.status;
  if (!status) {
    const l = loc.toLowerCase();
    if (l.includes('taller')) status = 'taller';
    else if (l.includes('solulogis') || l.includes('bodega') || l.includes('almac') || !l) status = 'almacen';
    else status = 'propiedad';
  }
  return {
    id: raw.id || `SC-${Date.now()}`,
    warehouseId: raw.warehouseId || 'Sin ID',
    name: raw.name || 'Sin nombre',
    imageId: raw.imageId || '',
    status,
    location: loc || (status === 'almacen' ? 'SOLULOGIS' : status === 'taller' ? 'Taller' : 'Propiedad'),
    property: raw.property || '',
    projectId: raw.projectId || '',
    category: raw.category || 'General',
    dimensions: raw.dimensions || '',
    weight: raw.weight || '',
    quantity: raw.quantity || '1 pza',
    modelUrl: raw.modelUrl || '',
    dates: raw.dates || { repair: '', workshopReq: '', warehouseRet: '', propertyDue: '' },
    history: Array.isArray(raw.history) ? raw.history : [],
    updatedAt: raw.updatedAt || '',
    updatedBy: raw.updatedBy || '',
  };
}

export function getPieceImageUrl(imageId?: string): string {
  if (!imageId) return '';
  if (imageId.startsWith('data:image/') || imageId.startsWith('http')) return imageId;
  return `/api/piece-image?id=${encodeURIComponent(imageId)}`;
}

export async function fetchPiecesApi(): Promise<Piece[]> {
  const res = await fetch('/api/pieces', { headers: authHeaders() });
  if (res.status === 401) {
    clearSession();
    throw new Error('SESSION_EXPIRED');
  }
  if (!res.ok) throw new Error(`Error al leer resguardo (${res.status})`);
  const data = await res.json();
  return Array.isArray(data) ? data.map(normalizePiece) : [];
}

export async function createPieceApi(piece: Piece): Promise<Piece> {
  const res = await fetch('/api/pieces', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ piece: { ...piece, updatedBy: getStoredUser() } }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'No se pudo crear la pieza');
  return normalizePiece(data.piece);
}

export async function updatePieceApi(piece: Piece): Promise<Piece> {
  const res = await fetch(`/api/pieces/${encodeURIComponent(piece.id)}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({ piece: { ...piece, updatedBy: getStoredUser() } }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'No se pudo actualizar la pieza');
  return normalizePiece(data.piece);
}

export async function deletePieceApi(id: string): Promise<void> {
  const res = await fetch(`/api/pieces/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'No se pudo eliminar la pieza');
}

export async function uploadPieceImageApi(id: string, base64: string): Promise<string> {
  const res = await fetch('/api/piece-image', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ id, base64 }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'No se pudo subir la imagen');
  return id;
}
