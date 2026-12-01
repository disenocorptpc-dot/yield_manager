import { CfContext, ensureProjectsTable, jsonResponse, verifySessionToken } from './_auth';

// GET /api/projects — returns all projects (requires valid session token)
export async function onRequestGet(context: CfContext) {
  const authed = await verifySessionToken(context.request, context.env);
  if (!authed) {
    return jsonResponse({ error: 'No autorizado' }, 401);
  }

  try {
    await ensureProjectsTable(context.env.DB);
    const { results } = await context.env.DB.prepare('SELECT id, data FROM projects').all();

    const projects = (results as { id: string; data: string }[])
      .map((row) => {
        try {
          return JSON.parse(row.data);
        } catch {
          return null;
        }
      })
      .filter(Boolean);

    return jsonResponse(projects);
  } catch (error: any) {
    return jsonResponse({ error: error?.message || 'Error al leer Cloudflare D1' }, 500);
  }
}

// POST /api/projects — creates or upserts a SINGLE project (multi-user safe)
// Also supports { action: 'clear_all' } for explicit board reset
export async function onRequestPost(context: CfContext) {
  const authed = await verifySessionToken(context.request, context.env);
  if (!authed) {
    return jsonResponse({ success: false, error: 'No autorizado' }, 401);
  }

  try {
    const body = (await context.request.json()) as {
      project?: { id?: string };
      action?: string;
    };

    await ensureProjectsTable(context.env.DB);

    if (body?.action === 'clear_all') {
      await context.env.DB.prepare('DELETE FROM projects').run();
      return jsonResponse({ success: true, cleared: true });
    }

    const project = body?.project;
    if (!project || !project.id) {
      return jsonResponse({ success: false, error: 'Falta el proyecto o su ID' }, 400);
    }

    const stamped = {
      ...project,
      updatedAt: new Date().toISOString(),
    };

    await context.env.DB.prepare('INSERT OR REPLACE INTO projects (id, data) VALUES (?, ?)')
      .bind(stamped.id, JSON.stringify(stamped))
      .run();

    return jsonResponse({ success: true, project: stamped }, 201);
  } catch (error: any) {
    return jsonResponse({ success: false, error: error?.message || 'Error al guardar en D1' }, 500);
  }
}
