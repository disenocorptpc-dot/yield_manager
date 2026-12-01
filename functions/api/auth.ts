import { CfContext, createSessionToken, isValidPassword, jsonResponse, verifySessionToken } from './_auth';

export async function onRequestGet(context: CfContext) {
  const valid = await verifySessionToken(context.request, context.env);
  return jsonResponse({ authenticated: valid }, valid ? 200 : 401);
}

export async function onRequestPost(context: CfContext) {
  try {
    const body = (await context.request.json()) as { password?: string; userName?: string };
    const password = (body?.password || '').trim();
    const userName = (body?.userName || 'equipo3d').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'equipo3d';

    if (!isValidPassword(password, context.env)) {
      return jsonResponse({ success: false, error: 'Contraseña incorrecta' }, 401);
    }

    const token = await createSessionToken(context.env, userName);
    return jsonResponse({ success: true, token, userName });
  } catch (error: any) {
    return jsonResponse({ success: false, error: error?.message || 'Error de autenticación' }, 400);
  }
}
