// Shared auth & DB helpers for Cloudflare Pages Functions

export interface Env {
  DB: any;
  MASTER_PASSWORD?: string;
  AUTH_SECRET?: string;
  MCP_TOKEN?: string;
}

export interface CfContext {
  request: Request;
  env: Env;
  params: Record<string, string>;
}

export interface SessionInfo {
  email: string;
  role: 'admin' | 'member';
}

const DEFAULT_PASSWORDS = ['studio3d', 'admin'];
const DEFAULT_SECRET = 'tpc-yield-manager-v2-hmac-key-2026';

export function isValidMasterPassword(input: string, env: Env): boolean {
  const configured = env.MASTER_PASSWORD?.trim();
  if (configured) return input === configured;
  return DEFAULT_PASSWORDS.includes(input);
}

export async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hashPassword(password: string, salt?: string): Promise<string> {
  const s = salt || crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  const digest = await sha256Hex(`${s}:${password}`);
  return `${s}$${digest}`;
}

export async function verifyPasswordHash(password: string, stored: string): Promise<boolean> {
  const [salt, digest] = stored.split('$');
  if (!salt || !digest) return false;
  const check = await sha256Hex(`${salt}:${password}`);
  return check === digest;
}

async function hmacSign(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function createSessionToken(
  env: Env,
  email: string,
  role: 'admin' | 'member' = 'member'
): Promise<string> {
  const secret = env.AUTH_SECRET?.trim() || DEFAULT_SECRET;
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 30; // 30 days
  const cleanEmail = encodeURIComponent(email.toLowerCase());
  const payload = `${cleanEmail}|${role}|${exp}`;
  const sig = await hmacSign(payload, secret);
  return `${payload}|${sig}`;
}

export async function getSessionInfo(request: Request, env: Env): Promise<SessionInfo | null> {
  const authHeader = request.headers.get('Authorization') || '';
  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : request.headers.get('X-Yield-Token')?.trim() || '';

  if (!token) return null;
  const parts = token.split('|');
  if (parts.length !== 4) return null;

  const [encEmail, role, expStr, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return null;

  const secret = env.AUTH_SECRET?.trim() || DEFAULT_SECRET;
  const expected = await hmacSign(`${encEmail}|${role}|${expStr}`, secret);
  if (sig !== expected) return null;

  return {
    email: decodeURIComponent(encEmail),
    role: role === 'admin' ? 'admin' : 'member',
  };
}

export async function verifySessionToken(request: Request, env: Env): Promise<boolean> {
  return (await getSessionInfo(request, env)) !== null;
}

export async function verifyMcpAuth(request: Request, env: Env): Promise<boolean> {
  if (await verifySessionToken(request, env)) return true;

  const url = new URL(request.url);
  const authHeader = request.headers.get('Authorization') || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const queryToken = url.searchParams.get('token')?.trim() || '';
  const headerToken = request.headers.get('X-MCP-Token')?.trim() || '';
  const candidate = bearer || headerToken || queryToken;
  if (!candidate) return false;

  const configuredMcp = env.MCP_TOKEN?.trim();
  if (configuredMcp && candidate === configuredMcp) return true;
  if (isValidMasterPassword(candidate, env)) return true;
  return false;
}

export async function ensureUsersTable(db: any): Promise<void> {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS users (
        email TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'member',
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`
    )
    .run();
}

export async function ensureProjectsTable(db: any): Promise<void> {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL
      )`
    )
    .run();
}

export async function ensurePiecesTable(db: any): Promise<void> {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS pieces (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL
      )`
    )
    .run();
}

export async function ensureImagesTable(db: any): Promise<void> {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS piece_images (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL
      )`
    )
    .run();
}

export function jsonResponse(body: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}
