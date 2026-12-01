import React, { useState } from 'react';
import { X, Plug, Copy, Check, Terminal } from 'lucide-react';

interface McpConnectModalProps {
  onClose: () => void;
}

export default function McpConnectModal({ onClose }: McpConnectModalProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://yield-manager.pages.dev';
  const mcpUrl = `${origin}/api/mcp?token=studio3d`;

  const jsonSnippet = JSON.stringify(
    {
      mcpServers: {
        'yield-manager-3d': {
          serverUrl: `${origin}/api/mcp`,
          headers: {
            Authorization: 'Bearer studio3d',
          },
        },
      },
    },
    null,
    2
  );

  const copy = async (text: string, which: 'url' | 'json') => {
    await navigator.clipboard.writeText(text);
    if (which === 'url') {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } else {
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-xl bg-slate-900 border border-white/10 shadow-2xl rounded-2xl overflow-hidden">
        <div className="px-6 py-4 bg-slate-950/70 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400">
              <Plug className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Conectar MCP Remoto a Claude</h2>
              <p className="text-[11px] text-slate-400">Producción 3D + Resguardo SOLULOGIS en un solo conector</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-xs text-slate-300">
          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-orange-400 mb-1.5">
              1. Para Claude Enterprise (Web / Desktop · Cero instalaciones)
            </h3>
            <p className="text-slate-400 mb-2">
              Ve a <strong>Settings → Connectors → Add custom connector</strong> y pega esta URL:
            </p>
            <div className="flex items-center gap-2 bg-black/40 border border-white/10 rounded-xl p-2.5">
              <code className="flex-1 text-[11px] text-cyan-300 font-mono truncate">{mcpUrl}</code>
              <button
                type="button"
                onClick={() => copy(mcpUrl, 'url')}
                className="px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-white font-bold flex items-center gap-1.5 shrink-0"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedUrl ? 'Copiada' : 'Copiar URL'}
              </button>
            </div>
          </div>

          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5" /> 2. Para Antigravity / Claude Code (mcp_config.json)
            </h3>
            <div className="relative">
              <pre className="bg-black/50 border border-white/10 rounded-xl p-3 text-[11px] text-slate-300 font-mono overflow-x-auto">
                {jsonSnippet}
              </pre>
              <button
                type="button"
                onClick={() => copy(jsonSnippet, 'json')}
                className="absolute top-2 right-2 px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[10px] font-semibold text-white flex items-center gap-1"
              >
                {copiedJson ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copiedJson ? 'Copiado' : 'Copiar'}
              </button>
            </div>
          </div>

          <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3.5 space-y-1">
            <p className="text-[11px] font-bold text-slate-200">Herramientas disponibles para tu equipo en Claude:</p>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              <code>listar_produccion</code> · <code>crear_pieza_produccion</code> · <code>avanzar_fase_produccion</code> ·{' '}
              <code>actualizar_pieza_produccion</code> · <code>entregar_a_resguardo</code> · <code>listar_resguardo</code> ·{' '}
              <code>registrar_movimiento_resguardo</code> · <code>resumen_ejecutivo_3d</code>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
