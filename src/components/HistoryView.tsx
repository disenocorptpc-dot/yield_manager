import React from 'react';
import { PackageCheck, RotateCcw, Trash2, Building2, User, Calendar, Clock } from 'lucide-react';
import type { Project } from '../types';

interface HistoryViewProps {
  deliveredProjects: Project[];
  onProjectClick: (id: string) => void;
  onReactivate: (project: Project) => void;
  onDelete: (id: string) => void;
}

export default function HistoryView({
  deliveredProjects,
  onProjectClick,
  onReactivate,
  onDelete,
}: HistoryViewProps) {
  const sorted = [...deliveredProjects].sort((a, b) =>
    (b.deliveredAt || b.updatedAt || '').localeCompare(a.deliveredAt || a.updatedAt || '')
  );

  return (
    <div className="h-full flex flex-col rounded-xl overflow-hidden border border-white/5 bg-slate-950/40">
      <div className="flex-shrink-0 flex items-center justify-between px-5 py-3 bg-slate-900/70 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          <PackageCheck className="w-4 h-4 text-cyan-400" />
          <div>
            <h2 className="text-sm font-bold text-white">Historial de Piezas Entregadas</h2>
            <p className="text-[11px] text-slate-400">
              Piezas concluidas que salieron del tablero activo sin perder trazabilidad.
            </p>
          </div>
        </div>
        <span className="text-xs font-semibold text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 px-3 py-1 rounded-lg">
          {sorted.length} {sorted.length === 1 ? 'entregada' : 'entregadas'}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-5">
        {sorted.length === 0 ? (
          <div className="h-56 flex flex-col items-center justify-center text-center gap-2 text-slate-500">
            <PackageCheck className="w-10 h-10 text-slate-700" />
            <p className="text-sm font-medium">Aún no hay piezas en el historial.</p>
            <p className="text-xs text-slate-600">
              Cuando marques una pieza como Entregada aparecerá aquí automáticamente.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {sorted.map((proj) => (
              <div
                key={proj.id}
                onClick={() => onProjectClick(proj.id)}
                className="p-4 rounded-xl bg-slate-900/60 border border-white/10 hover:border-cyan-500/30 cursor-pointer transition-all flex flex-col gap-3 group"
              >
                <div className="flex items-center gap-3">
                  <div className={`w-12 h-12 rounded-xl shrink-0 overflow-hidden bg-gradient-to-br ${proj.color} border border-white/10`}>
                    {proj.imageUrl && (
                      <img src={proj.imageUrl} alt={proj.name} className="w-full h-full object-cover" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-bold text-slate-100 truncate group-hover:text-white">
                      {proj.name}
                    </h3>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                      {proj.property && (
                        <span className="flex items-center gap-1 truncate">
                          <Building2 className="w-3 h-3 text-slate-500" /> {proj.property}
                        </span>
                      )}
                      {proj.folioPulse && (
                        <span className="font-mono text-[10px] text-slate-500">· {proj.folioPulse}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400 bg-black/30 p-2.5 rounded-lg border border-white/5">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3 h-3 text-cyan-400" />
                    {proj.deliveredAt || 'Entregada'}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <User className="w-3 h-3 text-slate-500" />
                    {proj.owner || 'Equipo 3D'}
                  </span>
                  {proj.printHours ? (
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3 h-3 text-slate-500" /> {proj.printHours} h impresión
                    </span>
                  ) : null}
                  {proj.dimensions ? (
                    <span className="truncate text-slate-500">{proj.dimensions}</span>
                  ) : null}
                </div>

                <div className="flex items-center gap-2 pt-1 border-t border-white/5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onReactivate(proj);
                    }}
                    className="flex-1 py-1.5 px-3 rounded-lg bg-white/5 hover:bg-orange-500/20 text-slate-300 hover:text-orange-300 border border-white/10 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reactivar
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (window.confirm(`¿Eliminar "${proj.name}" permanentemente?`)) {
                        onDelete(proj.id);
                      }
                    }}
                    className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 transition-all"
                    title="Eliminar permanentemente"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
