import React, { useState } from 'react';
import {
  X, Plus, Trash2, ImagePlus, AlertCircle, Upload, Flag, PauseCircle, Ban, CheckCircle2, PlayCircle
} from 'lucide-react';
import {
  ALL_COLORS,
  PALACE_PROPERTIES,
  PREREQUISITE_TYPES,
  STANDARD_PROCESSES,
  TEAM_MEMBERS,
  type Phase,
  type Prerequisite,
  type Project,
  type ProjectLifecycle,
} from '../types';
import { cascadePhaseDates, parseOdp3dJson, todayIso, uid } from '../lib/yieldLogic';

interface ProjectModalProps {
  existingProjects: Project[];
  initialData?: Project;
  onClose: () => void;
  onSave: (project: Project) => void;
}

export default function ProjectModal({ existingProjects, initialData, onClose, onSave }: ProjectModalProps) {
  const otherProjects = initialData ? existingProjects.filter((p) => p.id !== initialData.id) : existingProjects;
  const usedColors = otherProjects.map((p) => p.color);
  const availableColors = ALL_COLORS.filter((c) => !usedColors.includes(c));
  const selectableColors = availableColors.length > 0 ? availableColors : ALL_COLORS;

  const isEditing = !!initialData;
  const today = todayIso();

  const [name, setName] = useState(initialData?.name || '');
  const [property, setProperty] = useState(initialData?.property || '');
  const [owner, setOwner] = useState(initialData?.owner || TEAM_MEMBERS[1]);
  const [folioPulse, setFolioPulse] = useState(initialData?.folioPulse || '');
  const [deadline, setDeadline] = useState(initialData?.deadline || '');
  const [printHours, setPrintHours] = useState<string>(
    initialData?.printHours ? String(initialData.printHours) : ''
  );
  const [dimensions, setDimensions] = useState(initialData?.dimensions || '');
  const [imageUrl, setImageUrl] = useState(initialData?.imageUrl || '');
  const [color, setColor] = useState<string>(() => {
    if (initialData?.color) return initialData.color;
    return selectableColors[Math.floor(Math.random() * selectableColors.length)];
  });
  const [projectType, setProjectType] = useState<'Principal' | 'Comodín' | 'Urgente'>(
    initialData?.projectType || 'Principal'
  );
  const [lifecycle, setLifecycle] = useState<ProjectLifecycle>(initialData?.lifecycle || 'Activo');
  const [blockedReason, setBlockedReason] = useState(initialData?.blockedReason || '');
  const [importFeedback, setImportFeedback] = useState('');

  const [phases, setPhases] = useState<Phase[]>(
    initialData?.phases?.length
      ? initialData.phases
      : [
          {
            id: uid(),
            name: 'Fase 1',
            process: 'Bocetaje',
            startDate: today,
            endDate: today,
            notes: '',
            status: 'Pendiente',
          },
        ]
  );

  const [prerequisites, setPrerequisites] = useState<Prerequisite[]>(initialData?.prerequisites || []);

  const compressImageDataUrl = (dataUrl: string) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const MAX_SIZE = 400;
      let width = img.width;
      let height = img.height;
      if (width > height && width > MAX_SIZE) {
        height *= MAX_SIZE / width;
        width = MAX_SIZE;
      } else if (height >= width && height > MAX_SIZE) {
        width *= MAX_SIZE / height;
        height = MAX_SIZE;
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, width, height);
        setImageUrl(canvas.toDataURL('image/webp', 0.78));
      }
    };
    img.src = dataUrl;
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        compressImageDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleOdp3dImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseOdp3dJson(String(reader.result || ''));
      if (!parsed) {
        setImportFeedback('No se pudo leer el archivo .odp3d');
        return;
      }
      if (parsed.name) setName(parsed.name);
      if (parsed.folioPulse) setFolioPulse(parsed.folioPulse);
      if (parsed.property) setProperty(parsed.property);
      if (parsed.dimensions) setDimensions(parsed.dimensions);
      if (parsed.printHours) setPrintHours(String(parsed.printHours));
      if (parsed.imageUrl) compressImageDataUrl(parsed.imageUrl);
      setImportFeedback(`Importado desde ${file.name}`);
    };
    reader.readAsText(file);
  };

  const addPhase = () => {
    const prev = phases[phases.length - 1];
    const newStart = prev?.endDate || today;
    const nextProcIdx = prev
      ? Math.min(STANDARD_PROCESSES.indexOf(prev.process as any) + 1, STANDARD_PROCESSES.length - 1)
      : 0;
    const nextProc = STANDARD_PROCESSES[Math.max(0, nextProcIdx)] || 'Impresión';
    setPhases([
      ...phases,
      {
        id: uid(),
        name: `Fase ${phases.length + 1}`,
        process: nextProc,
        startDate: newStart,
        endDate: newStart,
        notes: '',
        status: 'Pendiente',
      },
    ]);
  };

  const updatePhase = (id: string, field: keyof Phase, value: string) => {
    setPhases((curr) => cascadePhaseDates(curr, id, field, value));
  };

  const removePhase = (id: string) => {
    setPhases(phases.filter((p) => p.id !== id));
  };

  const addPrerequisite = () => {
    setPrerequisites([
      ...prerequisites,
      { id: uid(), name: '', type: 'Material', dueDate: today, isFulfilled: false, owner: '' },
    ]);
  };

  const updatePrerequisite = (id: string, field: keyof Prerequisite, value: string | boolean) => {
    setPrerequisites(prerequisites.map((p) => (p.id === id ? { ...p, [field]: value } : p)));
  };

  const removePrerequisite = (id: string) => {
    setPrerequisites(prerequisites.filter((p) => p.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const parsedHours = printHours ? parseFloat(printHours) : undefined;
    onSave({
      id: initialData?.id || uid(),
      name: name.trim(),
      property: property.trim(),
      owner: owner.trim(),
      folioPulse: folioPulse.trim(),
      deadline,
      printHours: parsedHours && Number.isFinite(parsedHours) ? parsedHours : undefined,
      dimensions: dimensions.trim(),
      color,
      imageUrl: imageUrl || '',
      isMain: initialData ? initialData.isMain : false,
      projectType,
      lifecycle,
      blockedReason: lifecycle === 'Bloqueado' ? blockedReason.trim() : '',
      deliveredAt:
        lifecycle === 'Entregado' ? initialData?.deliveredAt || today : '',
      phases,
      prerequisites,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-4xl bg-slate-900 border border-white/10 shadow-2xl rounded-2xl flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-slate-950/60 rounded-t-2xl gap-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              {isEditing ? 'Editar Pieza 3D' : 'Nueva Pieza 3D'}
            </h2>
            {importFeedback && <p className="text-[11px] text-emerald-400 mt-0.5">{importFeedback}</p>}
          </div>
          <div className="flex items-center gap-2">
            <label className="px-3 py-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/25 text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-all">
              <Upload className="w-3.5 h-3.5" /> Importar .odp3d
              <input type="file" accept=".odp3d,.json" onChange={handleOdp3dImport} className="hidden" />
            </label>
            <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto custom-scrollbar flex-1 space-y-6">
          {/* Priority & Lifecycle */}
          <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-2 tracking-wider">
                Prioridad
              </label>
              <div className="flex bg-black/30 p-1 rounded-lg border border-white/5 gap-1">
                {(['Principal', 'Urgente', 'Comodín'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setProjectType(t)}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all ${
                      projectType === t
                        ? t === 'Urgente'
                          ? 'bg-red-500 text-white'
                          : t === 'Principal'
                          ? 'bg-orange-500 text-white'
                          : 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-2 tracking-wider">
                Estado Operativo (el semáforo se calcula solo)
              </label>
              <div className="flex bg-black/30 p-1 rounded-lg border border-white/5 gap-1">
                {(
                  [
                    { id: 'Activo', icon: PlayCircle, cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
                    { id: 'Bloqueado', icon: Ban, cls: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/30' },
                    { id: 'En pausa', icon: PauseCircle, cls: 'bg-slate-600/30 text-slate-200 border-slate-500/40' },
                    { id: 'Entregado', icon: CheckCircle2, cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30' },
                  ] as const
                ).map(({ id, icon: Icon, cls }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setLifecycle(id)}
                    className={`flex-1 py-1.5 text-[11px] font-semibold rounded-md border flex items-center justify-center gap-1 transition-all ${
                      lifecycle === id ? cls : 'border-transparent text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {id}
                  </button>
                ))}
              </div>
            </div>

            {lifecycle === 'Bloqueado' && (
              <div className="md:col-span-2">
                <label className="block text-[10px] font-bold uppercase text-fuchsia-300 mb-1">
                  Motivo del bloqueo
                </label>
                <input
                  type="text"
                  value={blockedReason}
                  onChange={(e) => setBlockedReason(e.target.value)}
                  placeholder="Ej. Falta VoBo de Operaciones / Esperando Dimengel..."
                  className="w-full bg-black/40 border border-fuchsia-500/30 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-fuchsia-400"
                />
              </div>
            )}
          </div>

          {/* Core Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3.5">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                  Nombre de la Pieza *
                </label>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-black/30 border border-white/10 rounded-lg px-3.5 py-2 text-sm text-white focus:outline-none focus:border-orange-500"
                  placeholder="Ej. Tótem Wonderwoods / Letrero Habibi"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Propiedad / Hotel
                  </label>
                  <select
                    value={property}
                    onChange={(e) => setProperty(e.target.value)}
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-orange-500"
                  >
                    <option value="">Seleccionar...</option>
                    {PALACE_PROPERTIES.map((prop) => (
                      <option key={prop} value={prop}>
                        {prop}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Responsable 3D
                  </label>
                  <select
                    value={owner}
                    onChange={(e) => setOwner(e.target.value)}
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-orange-500"
                  >
                    {TEAM_MEMBERS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-red-400 mb-1 flex items-center gap-1">
                    <Flag className="w-3 h-3" /> Entrega
                  </label>
                  <input
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-red-400 [color-scheme:dark]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Folio PULSE
                  </label>
                  <input
                    type="text"
                    value={folioPulse}
                    onChange={(e) => setFolioPulse(e.target.value)}
                    placeholder="ODP-..."
                    className="w-full bg-black/30 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Horas 3D
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={printHours}
                    onChange={(e) => setPrintHours(e.target.value)}
                    placeholder="Ej. 14"
                    className="w-full bg-black/30 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>
            </div>

            {/* Image + Color */}
            <div className="flex flex-col gap-3.5">
              <div className="flex gap-3 items-center">
                <div className="w-24 h-24 shrink-0 bg-black/30 rounded-xl border border-white/10 flex items-center justify-center overflow-hidden">
                  {imageUrl ? (
                    <img src={imageUrl} alt="Preview" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-[11px] text-slate-600">Sin foto</span>
                  )}
                </div>
                <div className="flex-1 space-y-2">
                  <label className="w-full h-11 bg-black/30 border border-white/10 border-dashed rounded-lg flex items-center justify-center gap-2 cursor-pointer hover:bg-black/50 hover:border-orange-500 transition-colors">
                    <ImagePlus className="w-4 h-4 text-slate-400" />
                    <span className="text-xs font-medium text-slate-300">
                      {imageUrl ? 'Cambiar foto (WebP auto)' : 'Subir foto de referencia'}
                    </span>
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                  </label>
                  <input
                    type="text"
                    value={dimensions}
                    onChange={(e) => setDimensions(e.target.value)}
                    placeholder="Medidas opcionales (ej. 120 × 80 × 180 cm)"
                    className="w-full bg-black/30 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5">
                  Color identificador
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {selectableColors.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`h-7 rounded-lg bg-gradient-to-br ${c} border-2 transition-all ${
                        color === c ? 'border-white scale-105 shadow-lg' : 'border-transparent opacity-60 hover:opacity-100'
                      }`}
                    />
                  ))}
                  {isEditing && !selectableColors.includes(color as any) && (
                    <button
                      type="button"
                      onClick={() => setColor(color)}
                      className={`h-7 rounded-lg bg-gradient-to-br ${color} border-2 border-white scale-105 shadow-lg`}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Phases & Prerequisites */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-5 border-t border-white/10">
            {/* Prerequisites */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-orange-400" /> Suministros & Pre-requisitos
                </h3>
                <button
                  type="button"
                  onClick={addPrerequisite}
                  className="px-2.5 py-1 bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 border border-orange-500/25 rounded-md text-xs font-semibold flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Requisito
                </button>
              </div>

              {prerequisites.length === 0 && (
                <div className="text-center p-5 bg-white/[0.02] border border-white/5 rounded-xl border-dashed">
                  <p className="text-xs text-slate-500">Sin bloqueos ni suministros pendientes.</p>
                </div>
              )}

              {prerequisites.map((req) => (
                <div key={req.id} className="p-3 bg-white/[0.03] border border-white/5 rounded-xl space-y-2.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[9px] uppercase text-slate-500 mb-1">Necesidad</label>
                      <input
                        type="text"
                        required
                        value={req.name}
                        onChange={(e) => updatePrerequisite(req.id, 'name', e.target.value)}
                        placeholder="Ej. Dimengel / VoBo..."
                        className="w-full bg-black/40 border border-white/10 rounded-md px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-orange-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] uppercase text-slate-500 mb-1">Tipo</label>
                      <select
                        value={req.type}
                        onChange={(e) => updatePrerequisite(req.id, 'type', e.target.value)}
                        className="w-full bg-black/40 border border-white/10 rounded-md px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-orange-500"
                      >
                        {PREREQUISITE_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[9px] uppercase text-slate-500 mb-1">Responsable</label>
                      <input
                        type="text"
                        required
                        value={req.owner}
                        onChange={(e) => updatePrerequisite(req.id, 'owner', e.target.value)}
                        placeholder="Ej. Compras / Diseño"
                        className="w-full bg-black/40 border border-white/10 rounded-md px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-orange-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] uppercase text-slate-500 mb-1">Fecha compromiso</label>
                      <input
                        type="date"
                        required
                        value={req.dueDate}
                        onChange={(e) => updatePrerequisite(req.id, 'dueDate', e.target.value)}
                        className="w-full bg-black/40 border border-white/10 rounded-md px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-orange-500 [color-scheme:dark]"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => removePrerequisite(req.id)}
                      className="px-2.5 py-1 bg-red-500/10 hover:bg-red-500/20 text-[10px] font-bold text-red-400 rounded-md flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" /> Quitar
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Phases */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                  Plan de Fases (cascada automática)
                </h3>
                <button
                  type="button"
                  onClick={addPhase}
                  className="px-2.5 py-1 bg-white/5 hover:bg-white/10 border border-white/10 rounded-md text-xs font-semibold text-slate-300 flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Fase
                </button>
              </div>

              {phases.map((phase) => (
                <div key={phase.id} className="p-3 bg-white/[0.03] border border-white/5 rounded-xl relative overflow-hidden">
                  <div className={`absolute top-0 left-0 w-1 h-full bg-gradient-to-b ${color} opacity-60`} />
                  <div className="pl-2 space-y-2.5">
                    <div className="flex gap-2">
                      <select
                        value={phase.process}
                        onChange={(e) => updatePhase(phase.id, 'process', e.target.value)}
                        className="flex-1 bg-black/40 border border-white/10 rounded-md px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-orange-500"
                      >
                        {STANDARD_PROCESSES.map((proc) => (
                          <option key={proc} value={proc}>
                            {proc}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => removePhase(phase.id)}
                        disabled={phases.length === 1}
                        className="p-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-md disabled:opacity-30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[9px] uppercase text-slate-500 mb-0.5">Inicio</label>
                        <input
                          type="date"
                          required
                          value={phase.startDate}
                          onChange={(e) => updatePhase(phase.id, 'startDate', e.target.value)}
                          className="w-full bg-black/40 border border-white/10 rounded-md px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-orange-500 [color-scheme:dark]"
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] uppercase text-slate-500 mb-0.5">Fin</label>
                        <input
                          type="date"
                          required
                          value={phase.endDate}
                          onChange={(e) => updatePhase(phase.id, 'endDate', e.target.value)}
                          className="w-full bg-black/40 border border-white/10 rounded-md px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-orange-500 [color-scheme:dark]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/10 bg-slate-950/60 rounded-b-2xl flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 hover:bg-white/5 text-slate-300 rounded-lg text-sm font-medium"
          >
            Cancelar
          </button>
          <button
            onClick={handleSubmit}
            type="submit"
            className="px-6 py-2 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 text-white rounded-lg text-sm font-bold shadow-[0_0_15px_rgba(249,115,22,0.3)]"
          >
            {isEditing ? 'Guardar Cambios' : 'Crear Pieza'}
          </button>
        </div>
      </div>
    </div>
  );
}
