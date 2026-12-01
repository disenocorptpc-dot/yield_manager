import { CfContext, ensurePiecesTable, jsonResponse, verifySessionToken } from './_auth';

// GET /api/pieces — list all Resguardo 3D pieces (lightweight, images served separately)
export async function onRequestGet(context: CfContext) {
  const authed = await verifySessionToken(context.request, context.env);
  if (!authed) {
    return jsonResponse({ error: 'No autorizado' }, 401);
  }

  try {
    await ensurePiecesTable(context.env.DB);
    const { results } = await context.env.DB.prepare('SELECT id, data FROM pieces').all();
    const pieces = (results as { id: string; data: string }[])
      .map((row) => {
        try {
          return JSON.parse(row.data);
        } catch {
          return null;
        }
      })
      .filter(Boolean);

    return jsonResponse(pieces);
  } catch (error: any) {
    return jsonResponse({ error: error?.message || 'Error al leer piezas en D1' }, 500);
  }
}

// POST /api/pieces — creates/upserts a single piece ({ piece }) or bulk ({ pieces: [...] })
export async function onRequestPost(context: CfContext) {
  const authed = await verifySessionToken(context.request, context.env);
  if (!authed) {
    return jsonResponse({ success: false, error: 'No autorizado' }, 401);
  }

  try {
    const body = (await context.request.json()) as {
      piece?: Record<string, any>;
      pieces?: Record<string, any>[];
    };

    await ensurePiecesTable(context.env.DB);

    if (Array.isArray(body?.pieces)) {
      const stmt = context.env.DB.prepare('INSERT OR REPLACE INTO pieces (id, data) VALUES (?, ?)');
      const batch = body.pieces
        .filter((p) => p && p.id)
        .map((p) =>
          stmt.bind(
            String(p.id),
            JSON.stringify({ ...p, updatedAt: p.updatedAt || new Date().toISOString() })
          )
        );
      if (batch.length > 0) {
        await context.env.DB.batch(batch);
      }
      return jsonResponse({ success: true, count: batch.length }, 201);
    }

    const piece = body?.piece;
    if (!piece || !piece.id) {
      return jsonResponse({ success: false, error: 'Falta la pieza o su ID' }, 400);
    }

    const stamped = {
      ...piece,
      updatedAt: new Date().toISOString(),
    };

    await context.env.DB.prepare('INSERT OR REPLACE INTO pieces (id, data) VALUES (?, ?)')
      .bind(String(stamped.id), JSON.stringify(stamped))
      .run();

    return jsonResponse({ success: true, piece: stamped }, 201);
  } catch (error: any) {
    return jsonResponse({ success: false, error: error?.message || 'Error al guardar pieza' }, 500);
  }
}
