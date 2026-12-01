import {
  CfContext,
  createSessionToken,
  ensureUsersTable,
  getSessionInfo,
  isValidMasterPassword,
  jsonResponse,
  verifyPasswordHash,
} from './_auth';

const ALLOWED_DOMAINS = ['@thepalacecompany.com', '@palaceresorts.com'];

function normalizeUserEmail(raw: string): string {
  const clean = raw.trim().toLowerCase();
  if (!clean) return '';
  if (clean.includes('@')) return clean;
  return `${clean}@thepalacecompany.com`;
}

export async function onRequestGet(context: CfContext) {
  const session = await getSessionInfo(context.request, context.env);
  if (!session) return jsonResponse({ authenticated: false }, 401);
  return jsonResponse({ authenticated: true, email: session.email, role: session.role });
}

export async function onRequestPost(context: CfContext) {
  try {
    const body = (await context.request.json()) as {
      email?: string;
      username?: string;
      password?: string;
    };

    const rawInput = (body?.email || body?.username || '').trim().toLowerCase();
    const email = normalizeUserEmail(rawInput);
    const password = (body?.password || '').trim();

    if (!email || !password) {
      return jsonResponse({ success: false, error: 'Ingresa usuario y contraseña.' }, 400);
    }

    const domainOk = ALLOWED_DOMAINS.some((d) => email.endsWith(d)) && email.indexOf('@') > 0;
    if (!domainOk) {
      return jsonResponse(
        { success: false, error: 'Usuario corporativo inválido.' },
        400
      );
    }

    await ensureUsersTable(context.env.DB);
    const countRow = await context.env.DB.prepare('SELECT COUNT(*) as total FROM users').first();
    const totalUsers = Number(countRow?.total || 0);

    // If users exist in D1, strictly authenticate against registered users
    if (totalUsers > 0) {
      const user = await context.env.DB.prepare(
        'SELECT email, name, role, password_hash FROM users WHERE email = ?'
      )
        .bind(email)
        .first();

      if (!user) {
        return jsonResponse(
          { success: false, error: 'Usuario no registrado. Pide acceso al administrador.' },
          401
        );
      }

      const ok = await verifyPasswordHash(password, String(user.password_hash));
      if (!ok) {
        return jsonResponse({ success: false, error: 'Contraseña incorrecta.' }, 401);
      }

      const role = user.role === 'admin' ? 'admin' : 'member';
      const token = await createSessionToken(context.env, user.email, role);
      return jsonResponse({
        success: true,
        token,
        userName: user.email,
        displayName: user.name,
        role,
      });
    }

    // Bootstrap mode (0 users registered yet)
    if (!isValidMasterPassword(password, context.env)) {
      return jsonResponse({ success: false, error: 'Contraseña incorrecta.' }, 401);
    }

    const token = await createSessionToken(context.env, email, 'admin');
    return jsonResponse({
      success: true,
      token,
      userName: email,
      displayName: email.split('@')[0],
      role: 'admin',
    });
  } catch (error: any) {
    return jsonResponse({ success: false, error: error?.message || 'Error de autenticación' }, 500);
  }
}
