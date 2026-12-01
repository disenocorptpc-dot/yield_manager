import {
  CfContext,
  ensureUsersTable,
  getSessionInfo,
  hashPassword,
  jsonResponse,
} from './_auth';

const ALLOWED_DOMAINS = ['@thepalacecompany.com', '@palaceresorts.com'];

// GET /api/users — list registered users (admin only)
export async function onRequestGet(context: CfContext) {
  const session = await getSessionInfo(context.request, context.env);
  if (!session || session.role !== 'admin') {
    return jsonResponse({ error: 'Solo administradores' }, 403);
  }

  try {
    await ensureUsersTable(context.env.DB);
    const { results } = await context.env.DB.prepare(
      'SELECT email, name, role, created_at FROM users ORDER BY created_at ASC'
    ).all();
    return jsonResponse({ users: results || [] });
  } catch (err: any) {
    return jsonResponse({ error: err?.message || 'Error al listar usuarios' }, 500);
  }
}

// POST /api/users — create or update user password/role (admin only)
export async function onRequestPost(context: CfContext) {
  const session = await getSessionInfo(context.request, context.env);
  if (!session || session.role !== 'admin') {
    return jsonResponse({ success: false, error: 'Solo administradores' }, 403);
  }

  try {
    const body = (await context.request.json()) as {
      email?: string;
      name?: string;
      role?: string;
      password?: string;
    };

    const rawEmail = (body?.email || '').trim().toLowerCase();
    const email = rawEmail && !rawEmail.includes('@') ? `${rawEmail}@thepalacecompany.com` : rawEmail;
    const name = (body?.name || email.split('@')[0] || '').trim();
    const role = body?.role === 'admin' ? 'admin' : 'member';
    const password = (body?.password || '').trim();

    if (!email || !ALLOWED_DOMAINS.some((d) => email.endsWith(d))) {
      return jsonResponse({ success: false, error: 'Usuario corporativo inválido' }, 400);
    }
    if (password.length < 6) {
      return jsonResponse({ success: false, error: 'La contraseña debe tener al menos 6 caracteres' }, 400);
    }

    await ensureUsersTable(context.env.DB);
    const passwordHash = await hashPassword(password);
    const now = new Date().toISOString();

    await context.env.DB.prepare(
      `INSERT INTO users (email, name, role, password_hash, created_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(email) DO UPDATE SET
         name = excluded.name,
         role = excluded.role,
         password_hash = excluded.password_hash`
    )
      .bind(email, name, role, passwordHash, now)
      .run();

    return jsonResponse({ success: true, user: { email, name, role } }, 201);
  } catch (err: any) {
    return jsonResponse({ success: false, error: err?.message || 'Error al guardar usuario' }, 500);
  }
}

// DELETE /api/users?email=... — remove user (admin only, cannot delete self)
export async function onRequestDelete(context: CfContext) {
  const session = await getSessionInfo(context.request, context.env);
  if (!session || session.role !== 'admin') {
    return jsonResponse({ success: false, error: 'Solo administradores' }, 403);
  }

  const url = new URL(context.request.url);
  const email = (url.searchParams.get('email') || '').trim().toLowerCase();
  if (!email) {
    return jsonResponse({ success: false, error: 'Falta email' }, 400);
  }
  if (email === session.email.toLowerCase()) {
    return jsonResponse({ success: false, error: 'No puedes eliminar tu propio usuario activo' }, 400);
  }

  try {
    await ensureUsersTable(context.env.DB);
    await context.env.DB.prepare('DELETE FROM users WHERE email = ?').bind(email).run();
    return jsonResponse({ success: true, email });
  } catch (err: any) {
    return jsonResponse({ success: false, error: err?.message || 'Error al eliminar usuario' }, 500);
  }
}
