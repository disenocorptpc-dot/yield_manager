import React, { useState } from 'react';
import {
  X, Calendar, Edit, CheckCircle, AlertCircle, Trash2, PackageCheck, Building2, User, Flag, Clock, RotateCcw
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import type { Phase, Project } from '../types';
import {
  calculateProgress,
  cascadePhaseDates,
  computeProjectHealth,
  getPhaseLegend,
  HEALTH_STYLES,
  todayIso,
} from '../lib/yieldLogic';

interface ProjectDetailsModalProps {
  project: Project;
  onClose: () => void;
  onUpdateProject: (p: Project) => void;
  onDeleteProject: (id: string) => void;
  onDeliverToResguardo?: (p: Project) => Promise<void>;
  onEdit: () => void;
}

export default function ProjectDetailsModal({
  project,
  onClose,
  onUpdateProject,
  onDeleteProject,
  onDeliverToResguardo,
  onEdit,
}: ProjectDetailsModalProps) {
  const [editingPhaseId, setEditingPhaseId] = useState<string | null>(null);
  const [draftPhase, setDraftPhase] = useState<{ startDate: string; endDate: string; notes: string } | null>(null);

  const startEditPhase = (phase: Phase) => {
    setEditingPhaseId(phase.id);
    setDraftPhase({
      startDate: phase.startDate,
      endDate: phase.endDate,
      notes: phase.notes || '',
    });
  };

  // Saves ONLY when user clicks "Guardar fase" (no per-keystroke DB storm!)
  const saveDraftPhase = (phaseId: string) => {
    if (!draftPhase) return;
    let updatedPhases = project.phases;
    const orig = project.phases.find((p) => p.id === phaseId);
    if (orig) {
      if (draftPhase.startDate !== orig.startDate) {
        updatedPhases = cascadePhaseDates(updatedPhases, phaseId, 'startDate', draftPhase.startDate);
      }
      if (draftPhase.endDate !== orig.endDate) {
        updatedPhases = cascadePhaseDates(updatedPhases, phaseId, 'endDate', draftPhase.endDate);
      }
      updatedPhases = updatedPhases.map((p) =>
        p.id === phaseId ? { ...p, notes: draftPhase.notes } : p
      );
      onUpdateProject({ ...project, phases: updatedPhases });
    }
    setEditingPhaseId(null);
    setDraftPhase(null);
  };

  const togglePhaseStatus = (phaseId: string) => {
    const updatedPhases = project.phases.map((p) => {
      if (p.id === phaseId) {
        return { ...p, status: p.status === 'Terminada' ? 'Pendiente' : 'Terminada' } as const;
      }
      return p;
    });
    onUpdateProject({ ...project, phases: updatedPhases });
  };

  const togglePrerequisite = (reqId: string) => {
    const updatedReqs = (project.prerequisites || []).map((r) =>
      r.id === reqId ? { ...r, isFulfilled: !r.isFulfilled } : r
    );
    onUpdateProject({ ...project, prerequisites: updatedReqs });
  };

  const markDelivered = async () => {
    if (onDeliverToResguardo) {
      await onDeliverToResguardo(project);
      onClose();
      return;
    }
    const allDone = project.phases.map((p) => ({ ...p, status: 'Terminada' as const }));
    onUpdateProject({
      ...project,
      lifecycle: 'Entregado',
      deliveredAt: todayIso(),
      phases: allDone,
    });
    onClose();
  };

  const reactivateProject = () => {
    onUpdateProject({
      ...project,
      lifecycle: 'Activo',
      deliveredAt: '',
    });
  };

  const currentProgress = calculateProgress(project);
  const { health, reason } = computeProjectHealth(project);
  const hs = HEALTH_STYLES[health];
  const statusLegend = getPhaseLegend(project);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-3xl bg-slate-900 border border-white/10 shadow-2xl rounded-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Visual Header */}
        <div className="relative h-44 w-full bg-slate-950 flex-shrink-0">
          {project.imageUrl ? (
            <img src={project.imageUrl} alt={project.name} className="w-full h-full object-cover opacity-50" />
          ) : (
            <div className={`w-full h-full bg-gradient-to-br ${project.color} opacity-35`} />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/50 to-transparent" />

          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 bg-black/50 hover:bg-black/70 rounded-full text-white/80 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="absolute bottom-4 left-6 right-6 flex items-end gap-4">
            <div className={`w-16 h-16 shrink-0 rounded-xl overflow-hidden border-2 border-white/80 shadow-xl bg-gradient-to-br ${project.color}`}>
              {project.imageUrl && <img src={project.imageUrl} alt={project.name} className="w-full h-full object-cover" />}
            </div>
            <div className="flex-1 min-w-0 pb-0.5">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <h2 className="text-2xl font-bold text-white drop-shadow truncate">{project.name}</h2>
                <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded border ${hs.badge}`}>
                  {health}
                </span>
                {project.folioPulse && (
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-black/50 text-slate-300 border border-white/10">
                    {project.folioPulse}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 flex-wrap text-xs text-slate-300">
                {project.property && (
                  <span className="flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-slate-400" /> {project.property}
                  </span>
                )}
                {project.owner && (
                  <span className="flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-slate-400" /> {project.owner}
                  </span>
                )}
                {project.deadline && (
                  <span className="flex items-center gap-1 text-red-300 font-semibold">
                    <Flag className="w-3.5 h-3.5" /> Entrega: {project.deadline}
                  </span>
                )}
                {project.printHours && (
                  <span className="flex items-center gap-1 text-cyan-300">
                    <Clock className="w-3.5 h-3.5" /> {project.printHours}h
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Progress & Health Strip */}
        <div className="bg-slate-950/80 px-6 py-3 border-b border-white/5 flex items-center gap-4 flex-wrap">
          <span className="text-xs font-bold text-orange-400 bg-orange-500/10 border border-orange-500/20 px-2.5 py-1 rounded-md">
            {statusLegend}
          </span>
          {health !== 'En tiempo' && (
            <span className="text-xs text-slate-400">{reason}</span>
          )}
          <div className="flex items-center gap-3 ml-auto min-w-[180px]">
            <div className="flex-1 h-2.5 bg-black/50 rounded-full border border-white/5 overflow-hidden">
              <div
                className={`h-full bg-gradient-to-r ${project.color} transition-all duration-300`}
                style={{ width: `${currentProgress}%` }}
              />
            </div>
            <span className="text-xs font-bold text-white">{currentProgress}%</span>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 bg-slate-900 grid grid-cols-1 md:grid-cols-5 gap-6">
          {/* Phases */}
          <div className="md:col-span-3">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 border-b border-white/5 pb-2">
              Plan de Trabajo & Fases
            </h3>
            <div className="space-y-3.5">
              {project.phases.map((phase, idx) => {
                const startFmt = phase.startDate ? format(parseISO(phase.startDate), "d 'de' MMM", { locale: es }) : '—';
                const endFmt = phase.endDate ? format(parseISO(phase.endDate), "d 'de' MMM", { locale: es }) : '—';
                const isDone = phase.status === 'Terminada';

                return (
                  <div key={phase.id} className={`relative pl-6 ${isDone ? 'opacity-55' : ''}`}>
                    {idx !== project.phases.length - 1 && (
                      <div className="absolute left-[11px] top-8 bottom-[-20px] w-0.5 bg-white/10" />
                    )}
                    <button
                      onClick={() => togglePhaseStatus(phase.id)}
                      title={isDone ? 'Marcar pendiente' : 'Marcar terminada'}
                      className={`absolute left-0 top-1.5 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all z-10 ${
                        isDone
                          ? 'bg-emerald-500 border-emerald-400'
                          : 'bg-slate-900 border-orange-500/60 hover:border-emerald-400'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle className="w-3.5 h-3.5 text-white" />
                      ) : (
                        <div className={`w-2 h-2 rounded-full bg-gradient-to-br ${project.color}`} />
                      )}
                    </button>

                    {editingPhaseId === phase.id && draftPhase ? (
                      <div className="bg-slate-950 border border-orange-500/50 rounded-xl p-3.5 ml-3 space-y-3">
                        <h4 className="font-bold text-sm text-orange-400">{phase.process}</h4>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="text-[10px] uppercase text-slate-500 font-bold mb-1 block">Inicio</label>
                            <input
                              type="date"
                              value={draftPhase.startDate}
                              onChange={(e) => setDraftPhase({ ...draftPhase, startDate: e.target.value })}
                              className="w-full bg-slate-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white [color-scheme:dark]"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] uppercase text-slate-500 font-bold mb-1 block">Fin</label>
                            <input
                              type="date"
                              value={draftPhase.endDate}
                              onChange={(e) => setDraftPhase({ ...draftPhase, endDate: e.target.value })}
                              className="w-full bg-slate-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white [color-scheme:dark]"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="text-[10px] uppercase text-slate-500 font-bold mb-1 block">Observaciones</label>
                          <textarea
                            value={draftPhase.notes}
                            onChange={(e) => setDraftPhase({ ...draftPhase, notes: e.target.value })}
                            placeholder="Notas rápidas de avance..."
                            className="w-full bg-slate-900 border border-white/10 rounded-lg p-2.5 text-xs text-white min-h-[60px] resize-y"
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPhaseId(null);
                              setDraftPhase(null);
                            }}
                            className="px-3 py-1.5 text-xs text-slate-400 hover:text-white"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => saveDraftPhase(phase.id)}
                            className="px-3.5 py-1.5 bg-orange-600 hover:bg-orange-500 rounded-lg text-xs font-bold text-white flex items-center gap-1.5"
                          >
                            <CheckCircle className="w-3.5 h-3.5" /> Guardar fase
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-white/[0.04] border border-white/5 rounded-xl p-3.5 ml-3 hover:bg-white/[0.07] transition-colors group relative">
                        <button
                          onClick={() => startEditPhase(phase)}
                          className="absolute top-3 right-3 p-1.5 bg-black/40 hover:bg-orange-500 rounded-md text-white/50 hover:text-white opacity-0 group-hover:opacity-100 transition-all"
                          title="Editar fechas u observaciones"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <div className="flex justify-between items-center gap-2 pr-8">
                          <h4 className={`font-bold text-sm ${isDone ? 'text-slate-400 line-through' : 'text-slate-100'}`}>
                            {phase.process}
                          </h4>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-black/40 text-slate-400 flex items-center gap-1 border border-white/5">
                            <Calendar className="w-3 h-3" /> {startFmt} – {endFmt}
                          </span>
                        </div>
                        {phase.notes && (
                          <p className="text-xs text-slate-400 mt-2 p-2.5 bg-black/25 rounded-lg border border-white/5">
                            {phase.notes}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Side panel */}
          <div className="md:col-span-2 space-y-4">
            <div className="bg-black/30 rounded-xl border border-white/5 p-4">
              <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-3 border-b border-white/5 pb-2 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-orange-400" /> Pre-requisitos
              </h3>
              {!project.prerequisites || project.prerequisites.length === 0 ? (
                <p className="text-xs text-slate-500 italic">Sin suministros pendientes.</p>
              ) : (
                <div className="space-y-2.5">
                  {project.prerequisites.map((req) => (
                    <div
                      key={req.id}
                      className={`flex items-start gap-2.5 p-2.5 rounded-lg border ${
                        req.isFulfilled
                          ? 'bg-emerald-500/5 border-emerald-500/20 opacity-60'
                          : 'bg-white/5 border-white/10'
                      }`}
                    >
                      <button
                        onClick={() => togglePrerequisite(req.id)}
                        className={`min-w-4 w-4 h-4 mt-0.5 rounded border flex items-center justify-center ${
                          req.isFulfilled ? 'bg-emerald-500 border-emerald-400' : 'bg-black/50 border-white/20'
                        }`}
                      >
                        {req.isFulfilled && <CheckCircle className="w-3 h-3 text-white" />}
                      </button>
                      <div className="min-w-0">
                        <p className={`text-xs font-bold ${req.isFulfilled ? 'text-slate-400 line-through' : 'text-slate-200'}`}>
                          {req.name}
                        </p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          {req.type} · {req.owner} · {req.dueDate}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {project.dimensions && (
              <div className="bg-black/25 rounded-xl border border-white/5 px-4 py-3 text-xs text-slate-400">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Medidas</span>
                <span className="text-slate-200 font-semibold">{project.dimensions}</span>
              </div>
            )}

            {/* Quick actions */}
            <div className="space-y-2">
              {project.lifecycle !== 'Entregado' ? (
                <button
                  type="button"
                  onClick={markDelivered}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-bold text-xs flex items-center justify-center gap-2 transition-all"
                >
                  <PackageCheck className="w-4 h-4" /> Entregar y pasar a Resguardo 3D
                </button>
              ) : (
                <button
                  type="button"
                  onClick={reactivateProject}
                  className="w-full py-2.5 px-4 rounded-xl bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/30 text-orange-300 font-bold text-xs flex items-center justify-center gap-2 transition-all"
                >
                  <RotateCcw className="w-4 h-4" /> Reactivar Pieza
                </button>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`¿Eliminar "${project.name}" permanentemente?`)) {
                      onDeleteProject(project.id);
                    }
                  }}
                  className="w-12 shrink-0 flex items-center justify-center p-3 rounded-xl bg-red-500/10 border border-red-500/30 hover:bg-red-500/20 text-red-400 transition-all"
                  title="Eliminar proyecto"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onEdit}
                  className="flex-1 flex items-center justify-center gap-2 p-3 rounded-xl bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/30 text-orange-300 font-bold text-xs transition-all"
                >
                  <Edit className="w-4 h-4" /> Editar Ficha Completa
                </button>
              </div>
            </div>

            {project.updatedBy && (
              <p className="text-[10px] text-slate-500 text-center">
                Último cambio por <span className="text-slate-400 font-semibold">{project.updatedBy}</span>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
