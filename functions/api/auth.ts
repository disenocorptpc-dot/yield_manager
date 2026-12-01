import { CfContext, createSessionToken, isValidPassword, jsonResponse, verifySessionToken } from './_auth';

const ALLOWED_DOMAINS = ['@thepalacecompany.com', '@palaceresorts.com'];

export async function onRequestGet(context: CfContext) {
  const valid = await verifySessionToken(context.request, context.env);
  return jsonResponse({ authenticated: valid }, valid ? 200 : 401);
}

export async function onRequestPost(context: CfContext) {
  try {
    const body = (await context.request.json()) as {
      email?: string;
      password?: string;
      userName?: string;
    };

    const email = (body?.email || '').trim().toLowerCase();
    const password = (body?.password || '').trim();

    if (email) {
      const domainOk = ALLOWED_DOMAINS.some((d) => email.endsWith(d)) && email.indexOf('@') > 0;
      if (!domainOk) {
        return jsonResponse(
          { success: false, error: 'Usa tu correo corporativo (@thepalacecompany.com)' },
          400
        );
      }
    }

    if (!isValidPassword(password, context.env)) {
      return jsonResponse({ success: false, error: 'Contraseña incorrecta' }, 401);
    }

    const rawLabel = email ? email.split('@')[0] : body?.userName || 'equipo3d';
    const userName = rawLabel.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 32) || 'equipo3d';
    const token = await createSessionToken(context.env, userName);

    return jsonResponse({
      success: true,
      token,
      userName: email || userName,
    });
  } catch (error: any) {
    return jsonResponse({ success: false, error: error?.message || 'Error de autenticación' }, 400);
  }
}
