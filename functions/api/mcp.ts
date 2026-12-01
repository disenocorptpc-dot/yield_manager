import {
  CfContext,
  ensureImagesTable,
  ensurePiecesTable,
  ensureProjectsTable,
  verifyMcpAuth,
} from './_auth';

// Remote MCP Server (Streamable HTTP / JSON-RPC 2.0) for Claude Enterprise & Antigravity
// Endpoint: https://yield-manager.pages.dev/api/mcp

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-MCP-Token, Mcp-Session-Id, MCP-Protocol-Version',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id',
};

const SERVER_INFO = {
  name: 'yield-manager-3d-tpc',
  version: '2.0.0',
};

const STANDARD_PROCESSES = [
  'Bocetaje',
  'Modelado en 3D',
  'Impresión',
  'Lijado / Preparación',
  'Ensamble',
  'Pintura',
  'Acabados',
];

const TOOLS = [
  {
    name: 'listar_produccion',
    description:
      'Lista las piezas en Producción 3D (activas, pausadas, bloqueadas o entregadas) con su avance, responsable, propiedad, fecha de entrega y fase actual.',
    inputSchema: {
      type: 'object',
      properties: {
        incluir_entregadas: { type: 'boolean', description: 'Si true, incluye historial de entregadas (default false)' },
        responsable: { type: 'string', description: 'Filtrar por nombre de responsable (ej. Homero, Mitchell, Esther, Roberto)' },
        buscar: { type: 'string', description: 'Texto a buscar en nombre, propiedad o folio PULSE' },
      },
    },
  },
  {
    name: 'crear_pieza_produccion',
    description:
      'Crea una nueva pieza en Producción 3D con sus fases iniciales. Por defecto crea las fases estándar o las que se indiquen.',
    inputSchema: {
      type: 'object',
      required: ['nombre'],
      properties: {
        nombre: { type: 'string', description: 'Nombre de la pieza 3D' },
        propiedad: { type: 'string', description: 'Hotel o propiedad destino (ej. Moon Palace Cancún)' },
        responsable: { type: 'string', description: 'Responsable 3D (Rufino, Homero, Mitchell, Esther, Roberto, Taller)' },
        fecha_entrega: { type: 'string', description: 'Fecha límite YYYY-MM-DD' },
        folio_pulse: { type: 'string', description: 'Folio ODP / PULSE opcional' },
        horas_impresion: { type: 'number', description: 'Horas estimadas de impresión 3D' },
        medidas: { type: 'string', description: 'Medidas aproximadas (ej. 120 x 80 x 150 cm)' },
        prioridad: { type: 'string', enum: ['Principal', 'Urgente', 'Comodín'] },
        proceso_inicial: { type: 'string', enum: STANDARD_PROCESSES, description: 'Proceso donde inicia (default Bocetaje)' },
        usuario: { type: 'string', description: 'Nombre de quien registra el cambio' },
      },
    },
  },
  {
    name: 'avanzar_fase_produccion',
    description:
      'Marca como Terminada la fase activa (o una fase específica) de una pieza en Producción 3D.',
    inputSchema: {
      type: 'object',
      required: ['proyecto_id'],
      properties: {
        proyecto_id: { type: 'string', description: 'ID del proyecto en Producción 3D' },
        proceso: { type: 'string', description: 'Opcional: nombre del proceso específico a marcar terminado' },
        nota: { type: 'string', description: 'Nota opcional a agregar en la fase' },
        usuario: { type: 'string', description: 'Quién realiza el avance' },
      },
    },
  },
  {
    name: 'actualizar_pieza_produccion',
    description:
      'Actualiza datos de una pieza en Producción 3D: responsable, propiedad, fecha de entrega, estado (Activo/En pausa/Bloqueado), motivo de bloqueo o folio PULSE.',
    inputSchema: {
      type: 'object',
      required: ['proyecto_id'],
      properties: {
        proyecto_id: { type: 'string' },
        responsable: { type: 'string' },
        propiedad: { type: 'string' },
        fecha_entrega: { type: 'string', description: 'YYYY-MM-DD' },
        estado: { type: 'string', enum: ['Activo', 'En pausa', 'Bloqueado', 'Entregado'] },
        motivo_bloqueo: { type: 'string' },
        folio_pulse: { type: 'string' },
        usuario: { type: 'string' },
      },
    },
  },
  {
    name: 'entregar_a_resguardo',
    description:
      'Puente Producción → Resguardo: marca una pieza de Producción 3D como Entregada y la da de alta automáticamente en el Catálogo de Resguardo 3D conservando su foto, medidas y propiedad.',
    inputSchema: {
      type: 'object',
      required: ['proyecto_id'],
      properties: {
        proyecto_id: { type: 'string', description: 'ID del proyecto en Producción 3D' },
        ubicacion_inicial: {
          type: 'string',
          enum: ['almacen', 'propiedad', 'taller'],
          description: 'Dónde queda resguardada inicialmente (default almacen)',
        },
        lugar_detalle: { type: 'string', description: 'Detalle de ubicación (ej. SOLULOGIS, Lobby MPPC, Rack B)' },
        categoria: { type: 'string', description: 'Categoría temática (ej. Villa Navideña, Halloween, Super Bowl, General)' },
        warehouse_id: { type: 'string', description: 'ID SOLULOGIS opcional' },
        usuario: { type: 'string', description: 'Quién registra la entrega' },
      },
    },
  },
  {
    name: 'listar_resguardo',
    description:
      'Consulta el Catálogo de Resguardo 3D (Almacén SOLULOGIS, Taller, Propiedades) con medidas, peso, ID SOLULOGIS, ubicación, fechas e historial reciente.',
    inputSchema: {
      type: 'object',
      properties: {
        estado: { type: 'string', enum: ['almacen', 'taller', 'propiedad'], description: 'Filtrar por ubicación actual' },
        categoria: { type: 'string', description: 'Filtrar por categoría (ej. Super Bowl, Halloween, Villa Navideña)' },
        buscar: { type: 'string', description: 'Buscar por nombre, ID SOLULOGIS o ubicación' },
      },
    },
  },
  {
    name: 'registrar_movimiento_resguardo',
    description:
      'Registra un movimiento físico de una pieza de Resguardo 3D (entre Almacén SOLULOGIS, Taller y Propiedad) o agrega una nota al historial.',
    inputSchema: {
      type: 'object',
      required: ['pieza_id'],
      properties: {
        pieza_id: { type: 'string', description: 'ID de la pieza en Resguardo 3D' },
        nuevo_estado: { type: 'string', enum: ['almacen', 'taller', 'propiedad'], description: 'Nuevo destino de la pieza' },
        ubicacion: { type: 'string', description: 'Detalle de ubicación (ej. SOLULOGIS, Moon Palace Cancún, Taller)' },
        nota: { type: 'string', description: 'Observación o motivo del movimiento' },
        usuario: { type: 'string', description: 'Persona que registra el movimiento' },
      },
    },
  },
  {
    name: 'resumen_ejecutivo_3d',
    description:
      'Genera el tablero resumen combinado de Producción 3D + Resguardo 3D: piezas activas, alertas de retraso/bloqueo, carga por responsable, inventario por ubicación y próximos vencimientos.',
    inputSchema: { type: 'object', properties: {} },
  },
];

function todayIso(): string {
  return new Date().toISOString().split('T')[0];
}

function uid(): string {
  return Math.random().toString(36).slice(2, 11);
}

function rpcOk(id: any, result: unknown): Response {
  return new Response(JSON.stringify({ jsonrpc: '2.0', id, result }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

function rpcErr(id: any, code: number, message: string): Response {
  return new Response(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

function toolText(text: string) {
  return { content: [{ type: 'text', text }] };
}

async function loadAll(db: any, table: 'projects' | 'pieces'): Promise<any[]> {
  if (table === 'projects') await ensureProjectsTable(db);
  else await ensurePiecesTable(db);
  const { results } = await db.prepare(`SELECT data FROM ${table}`).all();
  return (results as { data: string }[])
    .map((r) => {
      try {
        return JSON.parse(r.data);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

async function saveOne(db: any, table: 'projects' | 'pieces', id: string, obj: any) {
  if (table === 'projects') await ensureProjectsTable(db);
  else await ensurePiecesTable(db);
  await db
    .prepare(`INSERT OR REPLACE INTO ${table} (id, data) VALUES (?, ?)`)
    .bind(id, JSON.stringify(obj))
    .run();
}

function stripHeavyFields(p: any) {
  const { imageUrl, ...rest } = p;
  return { ...rest, hasPhoto: Boolean(imageUrl) };
}

async function handleToolCall(name: string, args: Record<string, any>, env: any) {
  const db = env.DB;
  const today = todayIso();

  if (name === 'listar_produccion') {
    const all = await loadAll(db, 'projects');
    const filtered = all.filter((p) => {
      const lc = p.lifecycle || (p.status === 'En pausa' ? 'En pausa' : 'Activo');
      if (!args.incluir_entregadas && lc === 'Entregado') return false;
      if (args.responsable && !(p.owner || '').toLowerCase().includes(String(args.responsable).toLowerCase())) {
        return false;
      }
      if (args.buscar) {
        const hay = `${p.name} ${p.property || ''} ${p.folioPulse || ''} ${p.owner || ''}`.toLowerCase();
        if (!hay.includes(String(args.buscar).toLowerCase())) return false;
      }
      return true;
    });
    return toolText(JSON.stringify({ total: filtered.length, proyectos: filtered.map(stripHeavyFields) }, null, 2));
  }

  if (name === 'crear_pieza_produccion') {
    const id = uid();
    const startProc = args.proceso_inicial || 'Bocetaje';
    const proj = {
      id,
      name: String(args.nombre).trim(),
      property: args.propiedad || '',
      owner: args.responsable || 'Equipo 3D',
      folioPulse: args.folio_pulse || '',
      deadline: args.fecha_entrega || '',
      printHours: typeof args.horas_impresion === 'number' ? args.horas_impresion : undefined,
      dimensions: args.medidas || '',
      color: 'from-orange-400 to-red-500',
      imageUrl: '',
      isMain: false,
      projectType: args.prioridad || 'Principal',
      lifecycle: 'Activo',
      updatedAt: new Date().toISOString(),
      updatedBy: args.usuario || 'Claude MCP',
      phases: [
        {
          id: uid(),
          name: 'Fase 1',
          process: startProc,
          startDate: today,
          endDate: args.fecha_entrega || today,
          notes: '',
          status: 'Pendiente',
        },
      ],
      prerequisites: [],
    };
    await saveOne(db, 'projects', id, proj);
    return toolText(JSON.stringify({ ok: true, mensaje: `Pieza "${proj.name}" creada en Producción 3D`, proyecto: stripHeavyFields(proj) }, null, 2));
  }

  if (name === 'avanzar_fase_produccion') {
    const all = await loadAll(db, 'projects');
    const proj = all.find((p) => p.id === args.proyecto_id);
    if (!proj) return toolText(JSON.stringify({ ok: false, error: 'Proyecto no encontrado' }));

    let target = args.proceso
      ? proj.phases.find((ph: any) => ph.process.toLowerCase() === String(args.proceso).toLowerCase())
      : proj.phases.find((ph: any) => ph.status !== 'Terminada');

    if (!target) {
      return toolText(JSON.stringify({ ok: false, error: 'No hay fases pendientes para avanzar' }));
    }

    target.status = 'Terminada';
    if (args.nota) target.notes = args.nota;
    proj.updatedAt = new Date().toISOString();
    proj.updatedBy = args.usuario || 'Claude MCP';

    await saveOne(db, 'projects', proj.id, proj);
    return toolText(JSON.stringify({ ok: true, mensaje: `Fase "${target.process}" marcada como Terminada en "${proj.name}"`, proyecto: stripHeavyFields(proj) }, null, 2));
  }

  if (name === 'actualizar_pieza_produccion') {
    const all = await loadAll(db, 'projects');
    const proj = all.find((p) => p.id === args.proyecto_id);
    if (!proj) return toolText(JSON.stringify({ ok: false, error: 'Proyecto no encontrado' }));

    if (args.responsable !== undefined) proj.owner = args.responsable;
    if (args.propiedad !== undefined) proj.property = args.propiedad;
    if (args.fecha_entrega !== undefined) proj.deadline = args.fecha_entrega;
    if (args.estado !== undefined) {
      proj.lifecycle = args.estado;
      if (args.estado === 'Entregado' && !proj.deliveredAt) proj.deliveredAt = today;
    }
    if (args.motivo_bloqueo !== undefined) proj.blockedReason = args.motivo_bloqueo;
    if (args.folio_pulse !== undefined) proj.folioPulse = args.folio_pulse;
    proj.updatedAt = new Date().toISOString();
    proj.updatedBy = args.usuario || 'Claude MCP';

    await saveOne(db, 'projects', proj.id, proj);
    return toolText(JSON.stringify({ ok: true, mensaje: `Pieza "${proj.name}" actualizada`, proyecto: stripHeavyFields(proj) }, null, 2));
  }

  if (name === 'entregar_a_resguardo') {
    const all = await loadAll(db, 'projects');
    const proj = all.find((p) => p.id === args.proyecto_id);
    if (!proj) return toolText(JSON.stringify({ ok: false, error: 'Proyecto no encontrado' }));

    const now = new Date().toISOString();
    proj.lifecycle = 'Entregado';
    proj.deliveredAt = today;
    proj.updatedAt = now;
    proj.updatedBy = args.usuario || 'Claude MCP';
    proj.phases = (proj.phases || []).map((ph: any) => ({ ...ph, status: 'Terminada' }));
    await saveOne(db, 'projects', proj.id, proj);

    const pieceId = `SC-${Date.now()}`;
    let imageId = '';
    if (proj.imageUrl && String(proj.imageUrl).startsWith('data:image/')) {
      imageId = `${pieceId}_img`;
      await ensureImagesTable(db);
      await db
        .prepare('INSERT OR REPLACE INTO piece_images (id, data) VALUES (?, ?)')
        .bind(imageId, proj.imageUrl)
        .run();
    }

    const status = args.ubicacion_inicial || 'almacen';
    const location =
      args.lugar_detalle ||
      (status === 'almacen' ? 'SOLULOGIS' : status === 'propiedad' ? proj.property || 'Propiedad' : 'Taller');

    const piece = {
      id: pieceId,
      warehouseId: args.warehouse_id || 'Sin ID',
      name: proj.name,
      imageId,
      status,
      location,
      property: proj.property || '',
      projectId: proj.id,
      category: args.categoria || 'General',
      dimensions: proj.dimensions || '',
      weight: '',
      quantity: '1 pza',
      modelUrl: '',
      dates: { repair: '', workshopReq: '', warehouseRet: status === 'almacen' ? today : '', propertyDue: '' },
      history: [
        {
          type: 'move',
          from: 'produccion',
          to: status,
          location,
          person: args.usuario || 'Claude MCP',
          date: now,
          notes: `Entregado desde Producción 3D (${proj.folioPulse || proj.id})`,
        },
      ],
      updatedAt: now,
      updatedBy: args.usuario || 'Claude MCP',
    };

    await saveOne(db, 'pieces', pieceId, piece);
    return toolText(
      JSON.stringify(
        {
          ok: true,
          mensaje: `"${proj.name}" marcada como Entregada en Producción y dada de alta en Resguardo (${location})`,
          piece,
        },
        null,
        2
      )
    );
  }

  if (name === 'listar_resguardo') {
    const pieces = await loadAll(db, 'pieces');
    const filtered = pieces.filter((c) => {
      const st = c.status || 'almacen';
      if (args.estado && st !== args.estado) return false;
      if (args.categoria && (c.category || '').toLowerCase() !== String(args.categoria).toLowerCase()) return false;
      if (args.buscar) {
        const hay = `${c.name} ${c.warehouseId || ''} ${c.location || ''} ${c.category || ''} ${c.property || ''}`.toLowerCase();
        if (!hay.includes(String(args.buscar).toLowerCase())) return false;
      }
      return true;
    });
    return toolText(JSON.stringify({ total: filtered.length, piezas: filtered }, null, 2));
  }

  if (name === 'registrar_movimiento_resguardo') {
    const pieces = await loadAll(db, 'pieces');
    const piece = pieces.find((c) => c.id === args.pieza_id);
    if (!piece) return toolText(JSON.stringify({ ok: false, error: 'Pieza de resguardo no encontrada' }));

    const now = new Date().toISOString();
    const prevStatus = piece.status || 'almacen';
    const nextStatus = args.nuevo_estado || prevStatus;
    const nextLoc = args.ubicacion !== undefined ? args.ubicacion : piece.location;

    piece.status = nextStatus;
    piece.location = nextLoc;
    piece.updatedAt = now;
    piece.updatedBy = args.usuario || 'Claude MCP';
    piece.history = Array.isArray(piece.history) ? piece.history : [];
    piece.history.push({
      type: args.nuevo_estado ? 'move' : 'note',
      from: prevStatus,
      to: nextStatus,
      location: nextLoc,
      person: args.usuario || 'Claude MCP',
      date: now,
      notes: args.nota || '',
      text: args.nota || '',
    });

    await saveOne(db, 'pieces', piece.id, piece);
    return toolText(JSON.stringify({ ok: true, mensaje: `Movimiento registrado para "${piece.name}"`, piece }, null, 2));
  }

  if (name === 'resumen_ejecutivo_3d') {
    const projects = await loadAll(db, 'projects');
    const pieces = await loadAll(db, 'pieces');
    const active = projects.filter((p) => (p.lifecycle || 'Activo') !== 'Entregado');
    const overdue = active.filter((p) => p.deadline && p.deadline < today);
    const blocked = active.filter((p) => p.lifecycle === 'Bloqueado');

    const byStatus = { almacen: 0, taller: 0, propiedad: 0 };
    pieces.forEach((c) => {
      const st = (c.status || 'almacen') as keyof typeof byStatus;
      if (byStatus[st] !== undefined) byStatus[st]++;
    });

    const byOwner: Record<string, number> = {};
    active.forEach((p) => {
      const k = p.owner || 'Sin asignar';
      byOwner[k] = (byOwner[k] || 0) + 1;
    });

    return toolText(
      JSON.stringify(
        {
          fecha_corte: today,
          produccion: {
            activas: active.length,
            vencidas: overdue.length,
            bloqueadas: blocked.length,
            entregadas_total: projects.length - active.length,
            carga_por_responsable: byOwner,
          },
          resguardo: {
            total_piezas: pieces.length,
            por_ubicacion: byStatus,
          },
        },
        null,
        2
      )
    );
  }

  throw new Error(`Herramienta desconocida: ${name}`);
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestDelete() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet(context: CfContext) {
  const accept = context.request.headers.get('Accept') || '';
  // Per MCP Streamable HTTP spec: return 405 when SSE stream is not offered on GET
  if (accept.includes('text/event-stream')) {
    return new Response('SSE stream not offered on GET', { status: 405, headers: CORS_HEADERS });
  }
  const authed = await verifyMcpAuth(context.request, context.env);
  return new Response(
    JSON.stringify({
      name: SERVER_INFO.name,
      version: SERVER_INFO.version,
      protocol: 'MCP Streamable HTTP (JSON-RPC 2.0)',
      authenticated: authed,
      tools: TOOLS.map((t) => t.name),
    }),
    { status: 200, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } }
  );
}

export async function onRequestPost(context: CfContext) {
  const authed = await verifyMcpAuth(context.request, context.env);
  if (!authed) {
    return new Response(
      JSON.stringify({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32001, message: 'No autorizado. Envía Authorization: Bearer <clave> o ?token=<clave>' },
      }),
      { status: 401, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } }
    );
  }

  let body: any;
  try {
    body = await context.request.json();
  } catch {
    return rpcErr(null, -32700, 'JSON inválido');
  }

  const { id, method, params } = body || {};

  // Notifications have no id -> return 202 Accepted
  if (id === undefined && typeof method === 'string' && method.startsWith('notifications/')) {
    return new Response(null, { status: 202, headers: CORS_HEADERS });
  }

  if (method === 'initialize') {
    const clientVer = typeof params?.protocolVersion === 'string' ? params.protocolVersion : '2025-03-26';
    return rpcOk(id, {
      protocolVersion: clientVer,
      capabilities: { tools: { listChanged: false } },
      serverInfo: SERVER_INFO,
    });
  }

  if (method === 'ping') {
    return rpcOk(id, {});
  }

  if (method === 'tools/list') {
    return rpcOk(id, { tools: TOOLS });
  }

  if (method === 'resources/list') {
    return rpcOk(id, { resources: [] });
  }

  if (method === 'prompts/list') {
    return rpcOk(id, { prompts: [] });
  }

  if (method === 'tools/call') {
    try {
      const result = await handleToolCall(params?.name, params?.arguments || {}, context.env);
      return rpcOk(id, result);
    } catch (err: any) {
      return rpcErr(id, -32603, err?.message || 'Error ejecutando herramienta');
    }
  }

  return rpcErr(id, -32601, `Método no soportado: ${method}`);
}
