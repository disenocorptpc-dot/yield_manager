import { differenceInCalendarDays, parseISO } from 'date-fns';
import type { ComputedHealth, Phase, Project, ProjectLifecycle } from '../types';

export const uid = () => Math.random().toString(36).slice(2, 11);

export function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function normalizeProject(raw: any): Project {
  let lifecycle: ProjectLifecycle = raw.lifecycle;
  if (!lifecycle) {
    if (raw.status === 'En pausa') lifecycle = 'En pausa';
    else lifecycle = 'Activo';
  }
  return {
    id: raw.id || uid(),
    name: raw.name || 'Sin nombre',
    color: raw.color || 'from-orange-400 to-red-500',
    imageUrl: raw.imageUrl || '',
    property: raw.property || '',
    owner: raw.owner || '',
    folioPulse: raw.folioPulse || '',
    deadline: raw.deadline || '',
    printHours: typeof raw.printHours === 'number' ? raw.printHours : undefined,
    dimensions: raw.dimensions || '',
    isMain: Boolean(raw.isMain),
    projectType: raw.projectType || 'Principal',
    lifecycle,
    blockedReason: raw.blockedReason || '',
    deliveredAt: raw.deliveredAt || '',
    updatedAt: raw.updatedAt || '',
    updatedBy: raw.updatedBy || '',
    phases: Array.isArray(raw.phases) ? raw.phases : [],
    prerequisites: Array.isArray(raw.prerequisites) ? raw.prerequisites : [],
  };
}

export function calculateProgress(project: Project): number {
  if (project.lifecycle === 'Entregado') return 100;
  const total = project.phases.length + (project.prerequisites?.length || 0);
  if (total === 0) return 0;
  const done =
    project.phases.filter((ph) => ph.status === 'Terminada').length +
    (project.prerequisites || []).filter((r) => r.isFulfilled).length;
  return Math.round((done / total) * 100);
}

export interface HealthReport {
  health: ComputedHealth;
  reason: string;
}

export function computeProjectHealth(project: Project): HealthReport {
  if (project.lifecycle === 'Entregado') {
    return { health: 'Entregado', reason: project.deliveredAt ? `Entregado el ${project.deliveredAt}` : 'Pieza entregada' };
  }
  if (project.lifecycle === 'En pausa') {
    return { health: 'En pausa', reason: 'Pausado manualmente' };
  }
  if (project.lifecycle === 'Bloqueado') {
    return { health: 'Bloqueado', reason: project.blockedReason || 'Bloqueado en espera de definición' };
  }

  const today = todayIso();
  const incompletePhases = project.phases.filter((p) => p.status !== 'Terminada');
  const pendingReqs = (project.prerequisites || []).filter((r) => !r.isFulfilled);

  // 1. Check if any incomplete phase already passed its endDate
  const overduePhase = incompletePhases.find((p) => p.endDate && p.endDate < today);
  if (overduePhase) {
    const days = Math.abs(differenceInCalendarDays(parseISO(overduePhase.endDate), parseISO(today)));
    return {
      health: 'Desfasado',
      reason: `${overduePhase.process} venció hace ${days}d`,
    };
  }

  // 2. Check if deadline passed or estimated end exceeds deadline
  if (project.deadline) {
    if (project.deadline < today && incompletePhases.length > 0) {
      const days = Math.abs(differenceInCalendarDays(parseISO(project.deadline), parseISO(today)));
      return {
        health: 'Desfasado',
        reason: `Entrega vencida hace ${days}d`,
      };
    }

    const lastEndDate = project.phases
      .map((p) => p.endDate)
      .filter(Boolean)
      .sort()
      .at(-1);

    if (lastEndDate && lastEndDate > project.deadline && incompletePhases.length > 0) {
      const overDays = differenceInCalendarDays(parseISO(lastEndDate), parseISO(project.deadline));
      return {
        health: 'Desfasado',
        reason: `Rebasa la entrega por ${overDays}d`,
      };
    }
  }

  // 3. Check overdue prerequisites -> En riesgo
  const overdueReq = pendingReqs.find((r) => r.dueDate && r.dueDate < today);
  if (overdueReq) {
    return {
      health: 'En riesgo',
      reason: `Requisito vencido: ${overdueReq.name}`,
    };
  }

  // 4. Tight deadline (<= 3 days) with incomplete phases -> En riesgo
  if (project.deadline && incompletePhases.length > 0) {
    const daysLeft = differenceInCalendarDays(parseISO(project.deadline), parseISO(today));
    if (daysLeft <= 3) {
      return {
        health: 'En riesgo',
        reason: daysLeft === 0 ? 'Entrega HOY' : `Entrega en ${daysLeft}d`,
      };
    }
  }

  return { health: 'En tiempo', reason: 'En calendario' };
}

export function getCurrentPhase(project: Project): Phase | null {
  const today = todayIso();
  const inProgress = project.phases.find((p) => p.status === 'En proceso');
  if (inProgress) return inProgress;
  const activeToday = project.phases.find(
    (p) => p.status !== 'Terminada' && p.startDate <= today && p.endDate >= today
  );
  if (activeToday) return activeToday;
  const firstPending = project.phases.find((p) => p.status !== 'Terminada');
  return firstPending || null;
}

export function getPhaseLegend(project: Project): string {
  if (project.lifecycle === 'Entregado') return 'Entregada';
  if (project.lifecycle === 'Bloqueado') return project.blockedReason ? `Bloqueado: ${project.blockedReason}` : 'Bloqueado';
  if (project.lifecycle === 'En pausa') return 'En pausa';

  const today = todayIso();
  const active = project.phases.find(
    (p) => (p.status === 'En proceso' || (p.startDate <= today && p.endDate >= today)) && p.status !== 'Terminada'
  );
  if (active) return `En proceso: ${active.process}`;

  const upcoming = project.phases
    .filter((p) => p.startDate > today && p.status !== 'Terminada')
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  if (upcoming.length > 0) {
    const diff = differenceInCalendarDays(parseISO(upcoming[0].startDate), parseISO(today));
    if (diff === 1) return `Mañana: ${upcoming[0].process}`;
    return `En ${diff}d: ${upcoming[0].process}`;
  }

  const hasPending = project.phases.some((p) => p.status !== 'Terminada');
  return hasPending ? 'Fases atrasadas pendientes' : 'Listo para entrega';
}

export function cascadePhaseDates(
  phases: Phase[],
  phaseId: string,
  field: keyof Phase,
  value: string
): Phase[] {
  const phaseIndex = phases.findIndex((p) => p.id === phaseId);
  if (phaseIndex === -1) return phases;

  const updatedPhases = [...phases];
  const oldPhase = updatedPhases[phaseIndex];
  updatedPhases[phaseIndex] = { ...oldPhase, [field]: value };

  if ((field === 'startDate' || field === 'endDate') && oldPhase[field] && value) {
    const oldDate = new Date(oldPhase[field] + 'T12:00:00Z');
    const newDate = new Date(value + 'T12:00:00Z');
    const diffDays = Math.round((newDate.getTime() - oldDate.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays !== 0 && Number.isFinite(diffDays)) {
      if (field === 'startDate' && updatedPhases[phaseIndex].endDate) {
        const ownEnd = new Date(updatedPhases[phaseIndex].endDate + 'T12:00:00Z');
        ownEnd.setDate(ownEnd.getDate() + diffDays);
        updatedPhases[phaseIndex].endDate = ownEnd.toISOString().split('T')[0];
      }

      for (let j = phaseIndex + 1; j < updatedPhases.length; j++) {
        const nextPhase = updatedPhases[j];
        if (!nextPhase.startDate || !nextPhase.endDate) continue;
        const nextStart = new Date(nextPhase.startDate + 'T12:00:00Z');
        nextStart.setDate(nextStart.getDate() + diffDays);
        const nextEnd = new Date(nextPhase.endDate + 'T12:00:00Z');
        nextEnd.setDate(nextEnd.getDate() + diffDays);

        updatedPhases[j] = {
          ...nextPhase,
          startDate: nextStart.toISOString().split('T')[0],
          endDate: nextEnd.toISOString().split('T')[0],
        };
      }
    }
  }

  return updatedPhases;
}

export const HEALTH_STYLES: Record<
  ComputedHealth,
  { dot: string; badge: string; border: string }
> = {
  'En tiempo': {
    dot: 'bg-emerald-400',
    badge: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
    border: 'border-emerald-500/20',
  },
  'En riesgo': {
    dot: 'bg-amber-400',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    border: 'border-amber-500/25',
  },
  Desfasado: {
    dot: 'bg-red-500',
    badge: 'bg-red-500/15 text-red-400 border-red-500/30',
    border: 'border-red-500/30',
  },
  Bloqueado: {
    dot: 'bg-fuchsia-400',
    badge: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30',
    border: 'border-fuchsia-500/25',
  },
  'En pausa': {
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
    border: 'border-slate-500/20',
  },
  Entregado: {
    dot: 'bg-cyan-400',
    badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    border: 'border-cyan-500/20',
  },
};

export interface ParsedOdp3d {
  name?: string;
  folioPulse?: string;
  property?: string;
  dimensions?: string;
  printHours?: number;
  imageUrl?: string;
}

export function parseOdp3dJson(rawText: string): ParsedOdp3d | null {
  try {
    const obj = JSON.parse(rawText);
    const out: ParsedOdp3d = {};
    out.name = obj.proyecto || obj.nombre || obj.name || obj.pieceName || obj.titulo || undefined;
    out.folioPulse = obj.folio || obj.folioPulse || obj.odp || undefined;
    out.property = obj.propiedad || obj.hotel || obj.property || undefined;

    // Dimensions from X/Y/Z if available
    const x = obj.dimX ?? obj.x ?? obj.width ?? obj.medidas?.x;
    const y = obj.dimY ?? obj.y ?? obj.depth ?? obj.medidas?.y;
    const z = obj.dimZ ?? obj.z ?? obj.height ?? obj.medidas?.z;
    if (x && y && z) {
      out.dimensions = `${x} × ${y} × ${z} cm`;
    } else if (typeof obj.medidas === 'string') {
      out.dimensions = obj.medidas;
    }

    // Print hours
    const hrs = obj.tiempoHoras ?? obj.printHours ?? obj.horas;
    if (typeof hrs === 'number' && Number.isFinite(hrs)) {
      out.printHours = hrs;
    } else if (typeof obj.tiempo === 'string') {
      const m = obj.tiempo.match(/(\d+(?:\.\d+)?)\s*h/i);
      if (m) out.printHours = parseFloat(m[1]);
    }

    // Preview image (first available base64 view)
    const imgCandidate =
      obj.vistaIso || obj.vistaFrontal || obj.preview || obj.imagen || obj.images?.[0];
    if (typeof imgCandidate === 'string' && imgCandidate.startsWith('data:image/')) {
      out.imageUrl = imgCandidate;
    }

    return out;
  } catch {
    return null;
  }
}
