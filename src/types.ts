export const STANDARD_PROCESSES = [
  'Bocetaje',
  'Modelado en 3D',
  'Impresión',
  'Lijado / Preparación',
  'Ensamble',
  'Pintura',
  'Acabados',
] as const;

export type StandardProcess = (typeof STANDARD_PROCESSES)[number] | string;

export const TEAM_MEMBERS = [
  'Rufino',
  'Homero',
  'Mitchell',
  'Esther',
  'Roberto',
  'Taller',
] as const;

export const PALACE_PROPERTIES = [
  'Moon Palace Cancún',
  'Moon Palace The Grand',
  'Moon Palace Punta Cana',
  'Moon Palace Jamaica',
  'Beach Palace',
  'Sun Palace',
  'Playacar Palace',
  'Cozumel Palace',
  'Le Blanc Cancún',
  'Le Blanc Los Cabos',
  'Corporativo / Otro',
] as const;

export const PREREQUISITE_TYPES = ['Material', 'Archivo 3D', 'Herramienta', 'Aprobación', 'Otro'] as const;

export const ALL_COLORS = [
  'from-orange-400 to-red-500',
  'from-amber-400 to-orange-600',
  'from-emerald-400 to-teal-600',
  'from-cyan-400 to-blue-600',
  'from-indigo-500 to-purple-700',
  'from-purple-500 to-fuchsia-500',
  'from-rose-400 to-red-600',
  'from-sky-400 to-indigo-500',
  'from-lime-400 to-green-600',
  'from-pink-500 to-rose-600',
] as const;

export type ProjectLifecycle = 'Activo' | 'En pausa' | 'Bloqueado' | 'Entregado';
export type ComputedHealth = 'En tiempo' | 'En riesgo' | 'Desfasado' | 'En pausa' | 'Bloqueado' | 'Entregado';

export interface Prerequisite {
  id: string;
  name: string;
  type: 'Material' | 'Herramienta' | 'Archivo 3D' | 'Aprobación' | 'Otro';
  dueDate: string;
  isFulfilled: boolean;
  owner: string;
  linkedPhaseId?: string;
}

export interface Phase {
  id: string;
  name: string;
  process: string;
  startDate: string;
  endDate: string;
  notes?: string;
  status: 'Pendiente' | 'En proceso' | 'Terminada';
}

export interface Project {
  id: string;
  name: string;
  color: string;
  imageUrl?: string;
  property?: string;
  owner?: string;
  folioPulse?: string;
  deadline?: string;
  printHours?: number;
  dimensions?: string;
  isMain: boolean;
  projectType: 'Principal' | 'Comodín' | 'Urgente';
  lifecycle: ProjectLifecycle;
  blockedReason?: string;
  deliveredAt?: string;
  updatedAt?: string;
  updatedBy?: string;
  // Legacy field kept optional for backward compatibility
  status?: 'En tiempo' | 'Desfasado' | 'En pausa';
  phases: Phase[];
  prerequisites: Prerequisite[];
}

export type PieceStatus = 'almacen' | 'taller' | 'propiedad';

export const PIECE_STATUS_LABELS: Record<PieceStatus, string> = {
  almacen: 'Almacén SOLULOGIS',
  taller: 'En Taller',
  propiedad: 'En Propiedad',
};

export const RESGUARDO_CATEGORIES = [
  'Villa Navideña',
  'Halloween',
  'Pascua',
  'San Patricio',
  'San Valentín',
  'Super Bowl',
  'Vaca Loca',
  'General',
] as const;

export interface PieceMovement {
  type: 'new' | 'move' | 'note';
  from?: string;
  to?: string;
  location?: string;
  person: string;
  date: string;
  notes?: string;
  text?: string;
}

export interface Piece {
  id: string;
  warehouseId: string;
  name: string;
  imageId?: string;
  status: PieceStatus;
  location: string;
  property?: string;
  projectId?: string;
  category: string;
  dimensions?: string;
  weight?: string;
  quantity?: string;
  modelUrl?: string;
  dates?: {
    repair?: string;
    workshopReq?: string;
    warehouseRet?: string;
    propertyDue?: string;
  };
  history: PieceMovement[];
  updatedAt?: string;
  updatedBy?: string;
}
