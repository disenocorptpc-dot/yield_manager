import React, { useState } from 'react';
import { X, Printer, Copy, Check, AlertTriangle, PackageCheck, Layers } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import type { Project } from '../types';
import { calculateProgress, computeProjectHealth, getCurrentPhase, HEALTH_STYLES } from '../lib/yieldLogic';
import { TpcMonogram } from './TpcBrand';

interface ReportModalProps {
  projects: Project[];
  onClose: () => void;
}

export default function ReportModal({ projects, onClose }: ReportModalProps) {
  const [copied, setCopied] = useState(false);

  const active = projects.filter((p) => p.lifecycle !== 'Entregado');
  const delivered = projects.filter((p) => p.lifecycle === 'Entregado');
  const atRisk = active.filter((p) => {
    const h = computeProjectHealth(p).health;
    return h === 'Desfasado' || h === 'En riesgo' || h === 'Bloqueado';
  });

  // Workload by owner
  const ownerMap = new Map<string, number>();
  active.forEach((p) => {
    const k = p.owner || 'Sin asignar';
    ownerMap.set(k, (ownerMap.get(k) || 0) + 1);
  });

  const dateLabel = format(new Date(), "d 'de' MMMM yyyy, HH:mm", { locale: es });

  const buildMarkdownSummary = () => {
    const lines: string[] = [
      `*REPORTE DE PRODUCCIÓN 3D — THE PALACE COMPANY*`,
      `Corte: ${dateLabel}`,
      ``,
      `• Piezas activas: *${active.length}*`,
      `• En riesgo / desfasadas / bloqueadas: *${atRisk.length}*`,
      `• Entregadas (historial): *${delivered.length}*`,
      ``,
    ];

    if (active.length > 0) {
      lines.push(`*DETALLE DE PIEZAS ACTIVAS:*`);
      active.forEach((p) => {
        const { health, reason } = computeProjectHealth(p);
        const cur = getCurrentPhase(p);
        const prog = calculateProgress(p);
        lines.push(
          `- *${p.name}*${p.property ? ` (${p.property})` : ''} | ${prog}% | ${health}${
            health !== 'En tiempo' ? ` (${reason})` : ''
          } | Etapa: ${cur ? cur.process : 'Lista'} | Resp: ${p.owner || 'Equipo'}${
            p.deadline ? ` | Entrega: ${p.deadline}` : ''
          }`
        );
      });
    } else {
      lines.push(`No hay piezas activas registradas en este momento.`);
    }

    return lines.join('\n');
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(buildMarkdownSummary());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-4xl bg-slate-900 border border-white/10 shadow-2xl rounded-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-950/80 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-900 border border-orange-500/30 flex items-center justify-center text-orange-400">
              <TpcMonogram className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Reporte Ejecutivo de Producción 3D</h2>
              <p className="text-[11px] text-slate-400">Corte: {dateLabel} · The Palace Company</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition-all"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copiado' : 'Copiar resumen'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-xs font-bold text-white flex items-center gap-1.5 transition-all"
            >
              <Printer className="w-3.5 h-3.5" /> Imprimir / PDF
            </button>
            <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-slate-950/60 border border-white/10">
              <div className="flex items-center justify-between text-slate-400 text-xs font-semibold uppercase">
                <span>Piezas Activas</span>
                <Layers className="w-4 h-4 text-orange-400" />
              </div>
              <p className="text-3xl font-extrabold text-white mt-2">{active.length}</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-950/60 border border-red-500/20">
              <div className="flex items-center justify-between text-slate-400 text-xs font-semibold uppercase">
                <span>Atención / Riesgo</span>
                <AlertTriangle className="w-4 h-4 text-red-400" />
              </div>
              <p className="text-3xl font-extrabold text-red-400 mt-2">{atRisk.length}</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-950/60 border border-cyan-500/20">
              <div className="flex items-center justify-between text-slate-400 text-xs font-semibold uppercase">
                <span>Entregadas</span>
                <PackageCheck className="w-4 h-4 text-cyan-400" />
              </div>
              <p className="text-3xl font-extrabold text-cyan-300 mt-2">{delivered.length}</p>
            </div>
          </div>

          {/* Workload by person */}
          {ownerMap.size > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                Carga Activa por Responsable
              </h3>
              <div className="flex flex-wrap gap-2">
                {Array.from(ownerMap.entries()).map(([owner, count]) => (
                  <div
                    key={owner}
                    className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-slate-200 font-semibold flex items-center gap-2"
                  >
                    <span>{owner}</span>
                    <span className="px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 text-[10px] font-bold">
                      {count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Active table */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
              Detalle de Producción Activa
            </h3>
            {active.length === 0 ? (
              <p className="text-sm text-slate-500 italic">No hay piezas activas en el tablero.</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950/80 text-[10px] uppercase text-slate-400 border-b border-white/10">
                    <tr>
                      <th className="py-2.5 px-3">Pieza</th>
                      <th className="py-2.5 px-3">Propiedad</th>
                      <th className="py-2.5 px-3">Responsable</th>
                      <th className="py-2.5 px-3">Etapa Actual</th>
                      <th className="py-2.5 px-3">Entrega</th>
                      <th className="py-2.5 px-3">Avance</th>
                      <th className="py-2.5 px-3">Semáforo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {active.map((p) => {
                      const { health, reason } = computeProjectHealth(p);
                      const hs = HEALTH_STYLES[health];
                      const cur = getCurrentPhase(p);
                      return (
                        <tr key={p.id} className="hover:bg-white/[0.02]">
                          <td className="py-2.5 px-3 font-bold text-slate-100">
                            {p.name}
                            {p.folioPulse && (
                              <span className="block text-[10px] font-mono font-normal text-slate-500">
                                {p.folioPulse}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-300">{p.property || '—'}</td>
                          <td className="py-2.5 px-3 text-slate-300">{p.owner || '—'}</td>
                          <td className="py-2.5 px-3 text-slate-200">{cur ? cur.process : 'Lista'}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-300">{p.deadline || '—'}</td>
                          <td className="py-2.5 px-3 font-bold text-slate-200">{calculateProgress(p)}%</td>
                          <td className="py-2.5 px-3">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold ${hs.badge}`}>
                              {health}
                            </span>
                            {health !== 'En tiempo' && (
                              <span className="block text-[10px] text-slate-500 mt-0.5">{reason}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
