import { CfContext, ensureProjectsTable, jsonResponse, verifySessionToken } from '../_auth';

// PUT /api/projects/:id — updates only this project (zero overwrite risk across teammates)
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
    const body = (await context.request.json()) as { project?: Record<string, unknown> };
    const project = body?.project;
    if (!project) {
      return jsonResponse({ success: false, error: 'Falta payload de proyecto' }, 400);
    }

    await ensureProjectsTable(context.env.DB);

    const stamped = {
      ...project,
      id,
      updatedAt: new Date().toISOString(),
    };

    await context.env.DB.prepare('INSERT OR REPLACE INTO projects (id, data) VALUES (?, ?)')
      .bind(id, JSON.stringify(stamped))
      .run();

    return jsonResponse({ success: true, project: stamped });
  } catch (error: any) {
    return jsonResponse({ success: false, error: error?.message || 'Error al actualizar proyecto' }, 500);
  }
}

// DELETE /api/projects/:id — deletes only this project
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
    await ensureProjectsTable(context.env.DB);
    await context.env.DB.prepare('DELETE FROM projects WHERE id = ?').bind(id).run();
    return jsonResponse({ success: true, id });
  } catch (error: any) {
    return jsonResponse({ success: false, error: error?.message || 'Error al eliminar proyecto' }, 500);
  }
}
