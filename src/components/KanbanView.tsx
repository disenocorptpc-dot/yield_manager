import React from 'react';
import {
  CheckCircle2, Clock, Calendar, User, Building2, ArrowRight, PackageCheck, AlertTriangle
} from 'lucide-react';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { STANDARD_PROCESSES, type Project } from '../types';
import {
  calculateProgress,
  computeProjectHealth,
  getCurrentPhase,
  HEALTH_STYLES,
  todayIso,
} from '../lib/yieldLogic';

interface KanbanViewProps {
  projects: Project[];
  onProjectClick: (projectId: string) => void;
  onQuickAdvance: (project: Project) => void;
  onQuickDeliver: (project: Project) => void;
}

export default function KanbanView({
  projects,
  onProjectClick,
  onQuickAdvance,
  onQuickDeliver,
}: KanbanViewProps) {
  // Group active projects into columns by current active process (plus "Listo para entrega")
  const columns: { id: string; title: string; items: Project[] }[] = [
    ...STANDARD_PROCESSES.map((proc) => ({ id: proc, title: proc, items: [] as Project[] })),
    { id: '__READY__', title: 'Listo para Entrega', items: [] as Project[] },
  ];

  const colMap = new Map(columns.map((c) => [c.id, c]));

  projects.forEach((proj) => {
    const activePhase = getCurrentPhase(proj);
    if (!activePhase) {
      colMap.get('__READY__')!.items.push(proj);
    } else if (colMap.has(activePhase.process)) {
      colMap.get(activePhase.process)!.items.push(proj);
    } else {
      colMap.get('Bocetaje')!.items.push(proj);
    }
  });

  const today = todayIso();

  return (
    <div className="h-full flex flex-col rounded-xl overflow-hidden border border-white/5 bg-slate-950/40">
      <div className="flex-shrink-0 flex items-center justify-between px-5 py-3 bg-slate-900/70 border-b border-white/5 backdrop-blur-md">
        <div>
          <h2 className="text-sm font-bold text-white">Tablero Operativo por Etapa Actual</h2>
          <p className="text-[11px] text-slate-400">
            Cada pieza aparece en su fase activa. Usa el botón rápido para completar fase y avanzar al siguiente proceso.
          </p>
        </div>
        <span className="text-xs font-semibold text-slate-400 bg-white/5 border border-white/10 px-3 py-1 rounded-lg">
          {projects.length} {projects.length === 1 ? 'pieza activa' : 'piezas activas'}
        </span>
      </div>

      <div className="flex-1 overflow-x-auto overflow-y-hidden custom-scrollbar p-4">
        <div className="flex gap-3.5 h-full min-w-max">
          {columns.map((col) => {
            const isReadyCol = col.id === '__READY__';
            return (
              <div
                key={col.id}
                className={`w-72 shrink-0 flex flex-col rounded-xl border ${
                  isReadyCol
                    ? 'bg-emerald-950/15 border-emerald-500/20'
                    : 'bg-slate-900/50 border-white/[0.06]'
                } overflow-hidden`}
              >
                {/* Column header */}
                <div className="px-3.5 py-2.5 border-b border-white/5 flex items-center justify-between bg-black/20">
                  <span className={`text-xs font-bold tracking-wide ${isReadyCol ? 'text-emerald-300' : 'text-slate-200'}`}>
                    {col.title}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      col.items.length > 0
                        ? isReadyCol
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-orange-500/20 text-orange-300'
                        : 'bg-white/5 text-slate-500'
                    }`}
                  >
                    {col.items.length}
                  </span>
                </div>

                {/* Cards */}
                <div className="flex-1 overflow-y-auto custom-scrollbar p-2.5 space-y-2.5">
                  {col.items.length === 0 ? (
                    <div className="h-24 flex items-center justify-center text-[11px] text-slate-600 italic border border-dashed border-white/5 rounded-lg">
                      Sin piezas aquí
                    </div>
                  ) : (
                    col.items.map((proj) => {
                      const prog = calculateProgress(proj);
                      const { health, reason } = computeProjectHealth(proj);
                      const hs = HEALTH_STYLES[health];
                      const activePhase = getCurrentPhase(proj);
                      const daysToDeadline = proj.deadline
                        ? differenceInCalendarDays(parseISO(proj.deadline), parseISO(today))
                        : null;

                      return (
                        <div
                          key={proj.id}
                          onClick={() => onProjectClick(proj.id)}
                          className={`p-3 rounded-xl bg-slate-950/80 border ${hs.border} hover:border-white/25 cursor-pointer transition-all relative overflow-hidden group shadow-md`}
                        >
                          <div className={`absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b ${proj.color}`} />

                          <div className="pl-2 space-y-2">
                            {/* Top row: thumb + name + badge */}
                            <div className="flex items-start gap-2.5">
                              <div className={`w-10 h-10 rounded-lg shrink-0 overflow-hidden bg-gradient-to-br ${proj.color} border border-white/10`}>
                                {proj.imageUrl && (
                                  <img src={proj.imageUrl} alt={proj.name} className="w-full h-full object-cover" />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <h4 className="text-xs font-bold text-slate-100 truncate group-hover:text-white">
                                    {proj.name}
                                  </h4>
                                  {proj.projectType === 'Urgente' && (
                                    <span className="text-[8px] font-bold uppercase px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/30 shrink-0">
                                      Urgente
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400">
                                  {proj.property && (
                                    <span className="flex items-center gap-1 truncate">
                                      <Building2 className="w-2.5 h-2.5 shrink-0 text-slate-500" />
                                      {proj.property}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Health + Reason */}
                            <div className="flex items-center justify-between gap-1.5">
                              <span className={`text-[9px] font-bold px-2 py-0.5 rounded-md border flex items-center gap-1 ${hs.badge}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${hs.dot}`} />
                                {health}
                              </span>
                              {daysToDeadline !== null && (
                                <span
                                  className={`text-[9px] font-semibold flex items-center gap-1 ${
                                    daysToDeadline < 0
                                      ? 'text-red-400'
                                      : daysToDeadline <= 3
                                      ? 'text-amber-300'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  <Calendar className="w-2.5 h-2.5" />
                                  {daysToDeadline < 0
                                    ? `-${Math.abs(daysToDeadline)}d`
                                    : daysToDeadline === 0
                                    ? 'Hoy'
                                    : `${daysToDeadline}d`}
                                </span>
                              )}
                            </div>

                            {health !== 'En tiempo' && (
                              <p className="text-[10px] text-slate-400 flex items-center gap-1 bg-black/30 px-2 py-1 rounded-md border border-white/5">
                                <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
                                <span className="truncate">{reason}</span>
                              </p>
                            )}

                            {/* Meta row: owner + hours */}
                            <div className="flex items-center justify-between text-[10px] text-slate-500">
                              <span className="flex items-center gap-1 truncate">
                                <User className="w-2.5 h-2.5" /> {proj.owner || 'Sin asignar'}
                              </span>
                              {proj.printHours ? (
                                <span className="flex items-center gap-1 text-slate-400">
                                  <Clock className="w-2.5 h-2.5" /> {proj.printHours}h
                                </span>
                              ) : proj.folioPulse ? (
                                <span className="font-mono text-[9px] text-slate-400">{proj.folioPulse}</span>
                              ) : null}
                            </div>

                            {/* Progress */}
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-1.5 bg-black/60 rounded-full overflow-hidden border border-white/5">
                                <div
                                  className={`h-full bg-gradient-to-r ${proj.color} transition-all`}
                                  style={{ width: `${prog}%` }}
                                />
                              </div>
                              <span className="text-[9px] font-bold text-slate-400">{prog}%</span>
                            </div>

                            {/* Quick action */}
                            <div className="pt-1 border-t border-white/5 flex items-center justify-end">
                              {activePhase ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onQuickAdvance(proj);
                                  }}
                                  className="w-full py-1.5 px-2.5 rounded-lg bg-white/5 hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-300 border border-white/10 hover:border-emerald-500/30 text-[10px] font-bold flex items-center justify-center gap-1.5 transition-all"
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  Terminar {activePhase.process}
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onQuickDeliver(proj);
                                  }}
                                  className="w-full py-1.5 px-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold flex items-center justify-center gap-1.5 transition-all"
                                >
                                  <PackageCheck className="w-3.5 h-3.5" />
                                  Marcar Entregado
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
