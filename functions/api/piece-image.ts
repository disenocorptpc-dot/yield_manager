import { CfContext, ensureImagesTable, jsonResponse, verifySessionToken } from './_auth';

// GET /api/piece-image?id=... — serves binary image directly with browser caching
export async function onRequestGet(context: CfContext) {
  const url = new URL(context.request.url);
  const id = url.searchParams.get('id')?.trim();
  if (!id) {
    return new Response('Missing id', { status: 400 });
  }

  try {
    await ensureImagesTable(context.env.DB);
    const row = await context.env.DB.prepare('SELECT data FROM piece_images WHERE id = ?')
      .bind(id)
      .first();

    if (!row || !row.data) {
      return new Response('Not found', { status: 404 });
    }

    const raw = String(row.data);
    const match = raw.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.*)$/);
    const mime = match ? match[1] : 'image/webp';
    const b64 = match ? match[2] : raw;

    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': mime,
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch (error: any) {
    return jsonResponse({ error: error?.message || 'Error al leer imagen' }, 500);
  }
}

// POST /api/piece-image — saves compressed base64 image
export async function onRequestPost(context: CfContext) {
  const authed = await verifySessionToken(context.request, context.env);
  if (!authed) {
    return jsonResponse({ success: false, error: 'No autorizado' }, 401);
  }

  try {
    const body = (await context.request.json()) as { id?: string; base64?: string };
    const id = body?.id?.trim();
    const base64 = body?.base64?.trim();
    if (!id || !base64) {
      return jsonResponse({ success: false, error: 'Falta id o base64' }, 400);
    }

    await ensureImagesTable(context.env.DB);
    await context.env.DB.prepare('INSERT OR REPLACE INTO piece_images (id, data) VALUES (?, ?)')
      .bind(id, base64)
      .run();

    return jsonResponse({ success: true, id, url: `/api/piece-image?id=${encodeURIComponent(id)}` }, 201);
  } catch (error: any) {
    return jsonResponse({ success: false, error: error?.message || 'Error al guardar imagen' }, 500);
  }
}
