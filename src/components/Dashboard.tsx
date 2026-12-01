import React, { useMemo, useState } from 'react';
import {
  Plus, LayoutList, Layers, Star, AlertTriangle, CheckCircle2,
  Package, Kanban, PackageCheck, Search, Filter
} from 'lucide-react';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import type { Project } from '../types';
import {
  calculateProgress,
  computeProjectHealth,
  getCurrentPhase,
  HEALTH_STYLES,
  todayIso,
} from '../lib/yieldLogic';
import KanbanView from './KanbanView';
import HorizontalGanttView from './HorizontalGanttView';
import ResourceTimelineView from './ResourceTimelineView';
import HistoryView from './HistoryView';
import ProjectModal from './ProjectModal';
import ProjectDetailsModal from './ProjectDetailsModal';

interface DashboardProps {
  projects: Project[];
  onCreateProject: (project: Project) => Promise<void>;
  onUpdateProject: (project: Project) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
}

function urgencyLabel(dueDate: string): { label: string; urgent: boolean } {
  if (!dueDate) return { label: 'Sin fecha', urgent: false };
  const diff = differenceInCalendarDays(parseISO(dueDate), parseISO(todayIso()));
  if (diff < 0) return { label: `Vencido ${Math.abs(diff)}d`, urgent: true };
  if (diff === 0) return { label: 'Hoy', urgent: true };
  if (diff <= 3) return { label: `En ${diff}d`, urgent: true };
  return { label: `En ${diff}d`, urgent: false };
}

export default function Dashboard({
  projects,
  onCreateProject,
  onUpdateProject,
  onDeleteProject,
}: DashboardProps) {
  const [activeTab, setActiveTab] = useState<'kanban' | 'gantt' | 'recursos' | 'historial'>('kanban');
  const [search, setSearch] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('ALL');
  const [healthFilter, setHealthFilter] = useState<'ALL' | 'ALERTA'>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editProjectData, setEditProjectData] = useState<Project | undefined>(undefined);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  const activeProjects = useMemo(
    () => projects.filter((p) => p.lifecycle !== 'Entregado'),
    [projects]
  );
  const deliveredProjects = useMemo(
    () => projects.filter((p) => p.lifecycle === 'Entregado'),
    [projects]
  );

  // Owners present in active projects
  const activeOwners = useMemo(() => {
    const set = new Set<string>();
    activeProjects.forEach((p) => {
      if (p.owner) set.add(p.owner);
    });
    return Array.from(set).sort();
  }, [activeProjects]);

  // Filtered active projects
  const filteredActive = useMemo(() => {
    return activeProjects.filter((p) => {
      if (ownerFilter !== 'ALL' && p.owner !== ownerFilter) return false;
      if (healthFilter === 'ALERTA') {
        const h = computeProjectHealth(p).health;
        if (h !== 'Desfasado' && h !== 'En riesgo' && h !== 'Bloqueado') return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${p.name} ${p.property || ''} ${p.owner || ''} ${p.folioPulse || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeProjects, ownerFilter, healthFilter, search]);

  // KPIs
  const totalActive = activeProjects.length;
  const totalAlerts = activeProjects.filter((p) => {
    const h = computeProjectHealth(p).health;
    return h === 'Desfasado' || h === 'En riesgo' || h === 'Bloqueado';
  }).length;
  const avgProgress = activeProjects.length
    ? Math.round(activeProjects.reduce((acc, p) => acc + calculateProgress(p), 0) / activeProjects.length)
    : 0;

  // Pending logistics across active projects
  const pendingLogistics = useMemo(
    () =>
      activeProjects
        .flatMap((p) =>
          (p.prerequisites || [])
            .filter((r) => !r.isFulfilled)
            .map((r) => ({ ...r, projectName: p.name, projectId: p.id, color: p.color }))
        )
        .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999')),
    [activeProjects]
  );

  const openNewProject = () => {
    setEditProjectData(undefined);
    setIsModalOpen(true);
  };

  const openEditProject = (id: string) => {
    const found = projects.find((p) => p.id === id);
    if (!found) return;
    setEditProjectData(found);
    setSelectedProjectId(null);
    setIsModalOpen(true);
  };

  const handleQuickAdvance = async (proj: Project) => {
    const active = getCurrentPhase(proj);
    if (!active) return;
    const updatedPhases = proj.phases.map((ph) =>
      ph.id === active.id ? { ...ph, status: 'Terminada' as const } : ph
    );
    await onUpdateProject({ ...proj, phases: updatedPhases });
  };

  const handleQuickDeliver = async (proj: Project) => {
    const allDone = proj.phases.map((ph) => ({ ...ph, status: 'Terminada' as const }));
    await onUpdateProject({
      ...proj,
      lifecycle: 'Entregado',
      deliveredAt: todayIso(),
      phases: allDone,
    });
  };

  const handleReactivate = async (proj: Project) => {
    await onUpdateProject({
      ...proj,
      lifecycle: 'Activo',
      deliveredAt: '',
    });
  };

  const selectedProject = selectedProjectId ? projects.find((p) => p.id === selectedProjectId) : null;

  return (
    <div className="flex h-full gap-4">
      {/* LEFT SIDEBAR */}
      <div className="w-64 shrink-0 flex flex-col gap-3">
        {/* KPI cards */}
        <div className="grid grid-cols-2 gap-2">
          <div className="kpi-card">
            <span className="kpi-label">Activas</span>
            <div className="flex items-end gap-1.5 mt-1">
              <span className="kpi-value">{totalActive}</span>
              <Layers className="w-3.5 h-3.5 text-slate-500 mb-0.5" />
            </div>
          </div>
          <div
            onClick={() => setHealthFilter((f) => (f === 'ALERTA' ? 'ALL' : 'ALERTA'))}
            className={`kpi-card cursor-pointer ${
              totalAlerts > 0 ? 'border-red-500/25 bg-red-950/20' : ''
            } ${healthFilter === 'ALERTA' ? 'ring-1 ring-red-400' : ''}`}
            title="Filtrar piezas en riesgo o desfasadas"
          >
            <span className="kpi-label">En Riesgo</span>
            <div className="flex items-end gap-1.5 mt-1">
              <span className={`kpi-value ${totalAlerts > 0 ? 'text-red-400' : ''}`}>{totalAlerts}</span>
              <AlertTriangle className={`w-3.5 h-3.5 mb-0.5 ${totalAlerts > 0 ? 'text-red-400' : 'text-slate-500'}`} />
            </div>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Avance prom.</span>
            <div className="flex items-end gap-1.5 mt-1">
              <span className="kpi-value">{avgProgress}%</span>
            </div>
          </div>
          <div
            onClick={() => setActiveTab('historial')}
            className="kpi-card cursor-pointer hover:border-cyan-500/30"
          >
            <span className="kpi-label">Entregadas</span>
            <div className="flex items-end gap-1.5 mt-1">
              <span className="kpi-value text-cyan-300">{deliveredProjects.length}</span>
              <PackageCheck className="w-3.5 h-3.5 text-cyan-400/70 mb-0.5" />
            </div>
          </div>
        </div>

        {/* Project list */}
        <div className="flex-1 glass-panel rounded-2xl flex flex-col overflow-hidden shadow-xl">
          <div className="px-3.5 pt-3.5 pb-2.5 border-b border-white/5 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-[9px] font-bold uppercase tracking-widest text-slate-500">
                Piezas Activas ({filteredActive.length})
              </h3>
              {(search || ownerFilter !== 'ALL' || healthFilter !== 'ALL') && (
                <button
                  onClick={() => {
                    setSearch('');
                    setOwnerFilter('ALL');
                    setHealthFilter('ALL');
                  }}
                  className="text-[9px] text-orange-400 hover:underline font-semibold"
                >
                  Limpiar
                </button>
              )}
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar pieza, hotel, ODP..."
                className="w-full bg-black/30 border border-white/10 rounded-lg pl-8 pr-2.5 py-1.5 text-[11px] text-slate-200 placeholder-slate-600 focus:outline-none focus:border-orange-500/60"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar py-2 px-2 space-y-1">
            {filteredActive.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center gap-2.5">
                <div className="w-11 h-11 rounded-xl bg-white/5 flex items-center justify-center">
                  <Package className="w-5 h-5 text-slate-600" />
                </div>
                <p className="text-xs text-slate-500">
                  {activeProjects.length === 0 ? 'Tablero limpio. Crea tu primera pieza.' : 'Sin coincidencias.'}
                </p>
              </div>
            ) : (
              filteredActive.map((proj) => {
                const prog = calculateProgress(proj);
                const { health } = computeProjectHealth(proj);
                const hs = HEALTH_STYLES[health];
                return (
                  <div
                    key={proj.id}
                    onClick={() => setSelectedProjectId(proj.id)}
                    className={`p-2.5 rounded-xl cursor-pointer transition-all group relative overflow-hidden ${
                      proj.projectType === 'Urgente'
                        ? 'bg-red-500/5 border border-red-500/15'
                        : 'hover:bg-white/5 border border-transparent hover:border-white/5'
                    }`}
                  >
                    <div className={`absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-gradient-to-b ${proj.color}`} />

                    <div className="pl-2.5 flex items-center gap-2.5">
                      <div className={`w-9 h-9 rounded-lg shrink-0 overflow-hidden bg-gradient-to-br ${proj.color} border border-white/10`}>
                        {proj.imageUrl && (
                          <img src={proj.imageUrl} alt={proj.name} className="w-full h-full object-cover" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1 mb-0.5">
                          {proj.projectType === 'Urgente' && (
                            <Star className="w-2.5 h-2.5 text-red-400 fill-red-400 shrink-0" />
                          )}
                          <p className="text-xs font-bold text-slate-200 group-hover:text-white truncate">
                            {proj.name}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className="flex-1 h-1 bg-black/50 rounded-full overflow-hidden border border-white/5">
                            <div
                              className={`h-full bg-gradient-to-r ${proj.color}`}
                              style={{ width: `${prog}%` }}
                            />
                          </div>
                          <span className="text-[9px] font-bold text-slate-500 w-6 text-right">{prog}%</span>
                        </div>
                      </div>

                      <span title={health} className={`w-2 h-2 rounded-full shrink-0 ${hs.dot}`} />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="p-3 border-t border-white/5">
            <button
              onClick={openNewProject}
              className="w-full py-2.5 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 text-white font-bold rounded-xl transition-all text-xs flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(249,115,22,0.2)]"
            >
              <Plus className="w-4 h-4" /> Nueva Pieza 3D
            </button>
          </div>
        </div>
      </div>

      {/* CENTER: VIEWS */}
      <div className="flex-1 flex flex-col gap-3 min-w-0">
        {/* Tabs + Filters */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex bg-slate-900/70 border border-white/5 p-1 rounded-xl backdrop-blur-md">
            {(
              [
                { id: 'kanban', label: 'Tablero Rápido', icon: Kanban },
                { id: 'gantt', label: 'Línea de Tiempo', icon: LayoutList },
                { id: 'recursos', label: 'Por Proceso', icon: Layers },
                { id: 'historial', label: `Entregados (${deliveredProjects.length})`, icon: PackageCheck },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === id
                    ? 'bg-white/10 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {label}
              </button>
            ))}
          </div>

          {activeOwners.length > 0 && activeTab !== 'historial' && (
            <div className="flex items-center gap-1.5 ml-auto bg-slate-900/60 border border-white/5 px-2.5 py-1.5 rounded-xl">
              <Filter className="w-3.5 h-3.5 text-slate-500" />
              <select
                value={ownerFilter}
                onChange={(e) => setOwnerFilter(e.target.value)}
                className="bg-transparent text-xs text-slate-300 font-semibold focus:outline-none cursor-pointer"
              >
                <option value="ALL" className="bg-slate-900">Todos los responsables</option>
                {activeOwners.map((ow) => (
                  <option key={ow} value={ow} className="bg-slate-900">
                    {ow}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Active View */}
        <div className="flex-1 min-h-0">
          {activeTab === 'kanban' && (
            <KanbanView
              projects={filteredActive}
              onProjectClick={setSelectedProjectId}
              onQuickAdvance={handleQuickAdvance}
              onQuickDeliver={handleQuickDeliver}
            />
          )}
          {activeTab === 'gantt' && (
            <HorizontalGanttView projects={filteredActive} onProjectClick={setSelectedProjectId} />
          )}
          {activeTab === 'recursos' && (
            <ResourceTimelineView projects={filteredActive} onProjectClick={setSelectedProjectId} />
          )}
          {activeTab === 'historial' && (
            <HistoryView
              deliveredProjects={deliveredProjects}
              onProjectClick={setSelectedProjectId}
              onReactivate={handleReactivate}
              onDelete={onDeleteProject}
            />
          )}
        </div>
      </div>

      {/* RIGHT: LOGISTICS */}
      <div className="w-56 shrink-0 hidden xl:flex flex-col glass-panel rounded-2xl overflow-hidden shadow-xl">
        <div className="px-4 pt-4 pb-3 border-b border-white/5">
          <div className="flex items-center gap-2 mb-0.5">
            <AlertTriangle className="w-3.5 h-3.5 text-orange-400" />
            <h2 className="text-[9px] font-bold uppercase tracking-widest text-slate-400">
              Logística Crítica ({pendingLogistics.length})
            </h2>
          </div>
          <p className="text-[10px] text-slate-500">Suministros y aprobaciones pendientes</p>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-2">
          {pendingLogistics.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center gap-2.5">
              <CheckCircle2 className="w-8 h-8 text-emerald-500/30" />
              <p className="text-xs text-slate-500 leading-relaxed">
                Todo cubierto. Sin bloqueos de suministros.
              </p>
            </div>
          ) : (
            pendingLogistics.map((req) => {
              const { label, urgent } = urgencyLabel(req.dueDate);
              return (
                <div
                  key={req.id}
                  onClick={() => setSelectedProjectId(req.projectId)}
                  className="p-2.5 bg-black/30 border border-white/[0.06] rounded-xl hover:bg-black/50 cursor-pointer transition-colors relative overflow-hidden"
                >
                  <div className={`absolute left-0 top-0 bottom-0 w-[3px] bg-gradient-to-b ${req.color}`} />
                  <div className="pl-2">
                    <div className="flex items-start justify-between gap-1 mb-1">
                      <span className="text-[9px] uppercase font-bold text-slate-500 truncate">
                        {req.projectName}
                      </span>
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                          urgent
                            ? 'bg-red-500/15 text-red-400 border border-red-500/20'
                            : 'bg-slate-800 text-slate-400 border border-white/5'
                        }`}
                      >
                        {label}
                      </span>
                    </div>
                    <h4 className="text-xs font-bold text-slate-200 leading-tight mb-0.5">{req.name}</h4>
                    <p className="text-[9px] text-slate-500">
                      {req.type} · <span className="text-slate-400">{req.owner}</span>
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* MODALS */}
      {isModalOpen && (
        <ProjectModal
          existingProjects={projects}
          initialData={editProjectData}
          onClose={() => {
            setIsModalOpen(false);
            setEditProjectData(undefined);
          }}
          onSave={async (projectToSave) => {
            if (editProjectData) {
              await onUpdateProject(projectToSave);
            } else {
              await onCreateProject(projectToSave);
            }
            setIsModalOpen(false);
            setEditProjectData(undefined);
          }}
        />
      )}

      {selectedProject && !isModalOpen && (
        <ProjectDetailsModal
          project={selectedProject}
          onClose={() => setSelectedProjectId(null)}
          onUpdateProject={onUpdateProject}
          onDeleteProject={async (id) => {
            await onDeleteProject(id);
            setSelectedProjectId(null);
          }}
          onEdit={() => openEditProject(selectedProject.id)}
        />
      )}
    </div>
  );
}
