import { CfContext, ensurePiecesTable, jsonResponse, verifySessionToken } from '../_auth';

// PUT /api/pieces/:id
export async function onRequestPut(context: CfContext) {
  const authed = await verifySessionToken(context.request, context.env);
  if (!authed) {
    return jsonResponse({ success: false, error: 'No autorizado' }, 401);
  }

  const id = String(context.params.id || '').trim();
  if (!id) {
    return jsonResponse({ success: false, error: 'ID inválido' }, 400);
  }

  try {
    const body = (await context.request.json()) as { piece?: Record<string, unknown> };
    if (!body?.piece) {
      return jsonResponse({ success: false, error: 'Falta payload de pieza' }, 400);
    }

    await ensurePiecesTable(context.env.DB);
    const stamped = {
      ...body.piece,
      id,
      updatedAt: new Date().toISOString(),
    };

    await context.env.DB.prepare('INSERT OR REPLACE INTO pieces (id, data) VALUES (?, ?)')
      .bind(id, JSON.stringify(stamped))
      .run();

    return jsonResponse({ success: true, piece: stamped });
  } catch (error: any) {
    return jsonResponse({ success: false, error: error?.message || 'Error al actualizar pieza' }, 500);
  }
}

// DELETE /api/pieces/:id
export async function onRequestDelete(context: CfContext) {
  const authed = await verifySessionToken(context.request, context.env);
  if (!authed) {
    return jsonResponse({ success: false, error: 'No autorizado' }, 401);
  }

  const id = String(context.params.id || '').trim();
  if (!id) {
    return jsonResponse({ success: false, error: 'ID inválido' }, 400);
  }

  try {
    await ensurePiecesTable(context.env.DB);
    await context.env.DB.prepare('DELETE FROM pieces WHERE id = ?').bind(id).run();
    return jsonResponse({ success: true, id });
  } catch (error: any) {
    return jsonResponse({ success: false, error: error?.message || 'Error al eliminar pieza' }, 500);
  }
}
