import React, { useMemo, useState } from 'react';
import {
  Search, Plus, Warehouse, Wrench, Building2, Package, ArrowRightLeft,
  X, ImagePlus, Trash2, Calendar, ExternalLink, Clock, AlertTriangle, CheckCircle2
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import {
  PALACE_PROPERTIES,
  PIECE_STATUS_LABELS,
  RESGUARDO_CATEGORIES,
  type Piece,
  type PieceStatus,
} from '../types';
import { getPieceImageUrl, getStoredUser, uploadPieceImageApi } from '../lib/api';
import { todayIso } from '../lib/yieldLogic';

interface ResguardoViewProps {
  pieces: Piece[];
  onCreatePiece: (piece: Piece) => Promise<void>;
  onUpdatePiece: (piece: Piece) => Promise<void>;
  onDeletePiece: (id: string) => Promise<void>;
}

const STATUS_BADGE: Record<PieceStatus, string> = {
  almacen: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  taller: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  propiedad: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
};

export default function ResguardoView({
  pieces,
  onCreatePiece,
  onUpdatePiece,
  onDeletePiece,
}: ResguardoViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PieceStatus>('ALL');
  const [catFilter, setCatFilter] = useState('ALL');
  const [selectedPiece, setSelectedPiece] = useState<Piece | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const categories = useMemo(() => {
    const s = new Set<string>(RESGUARDO_CATEGORIES);
    pieces.forEach((p) => {
      if (p.category) s.add(p.category);
    });
    return Array.from(s);
  }, [pieces]);

  const counts = useMemo(() => {
    const c = { total: pieces.length, almacen: 0, taller: 0, propiedad: 0, alerts: 0 };
    const today = todayIso();
    pieces.forEach((p) => {
      c[p.status] = (c[p.status] || 0) + 1;
      const rep = p.dates?.repair;
      const due = p.dates?.propertyDue;
      if ((rep && rep <= today) || (due && due <= today)) c.alerts++;
    });
    return c;
  }, [pieces]);

  const filtered = useMemo(() => {
    return pieces
      .filter((p) => {
        if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
        if (catFilter !== 'ALL' && p.category !== catFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          const hay = `${p.name} ${p.warehouseId} ${p.location} ${p.category} ${p.property || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [pieces, statusFilter, catFilter, search]);

  return (
    <div className="h-full flex flex-col gap-4 overflow-hidden">
      {/* Top KPI + Filters bar */}
      <div className="flex flex-wrap items-center gap-3 shrink-0">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setStatusFilter('ALL')}
            className={`kpi-card px-3.5 py-2 text-left transition-all ${statusFilter === 'ALL' ? 'ring-1 ring-orange-400' : ''}`}
          >
            <span className="kpi-label">Total Resguardo</span>
            <span className="kpi-value text-lg">{counts.total}</span>
          </button>
          <button
            onClick={() => setStatusFilter('almacen')}
            className={`kpi-card px-3.5 py-2 text-left transition-all ${statusFilter === 'almacen' ? 'ring-1 ring-indigo-400' : ''}`}
          >
            <span className="kpi-label flex items-center gap-1"><Warehouse className="w-3 h-3 text-indigo-400" /> SOLULOGIS</span>
            <span className="kpi-value text-lg text-indigo-300">{counts.almacen}</span>
          </button>
          <button
            onClick={() => setStatusFilter('propiedad')}
            className={`kpi-card px-3.5 py-2 text-left transition-all ${statusFilter === 'propiedad' ? 'ring-1 ring-emerald-400' : ''}`}
          >
            <span className="kpi-label flex items-center gap-1"><Building2 className="w-3 h-3 text-emerald-400" /> Propiedad</span>
            <span className="kpi-value text-lg text-emerald-300">{counts.propiedad}</span>
          </button>
          <button
            onClick={() => setStatusFilter('taller')}
            className={`kpi-card px-3.5 py-2 text-left transition-all ${statusFilter === 'taller' ? 'ring-1 ring-amber-400' : ''}`}
          >
            <span className="kpi-label flex items-center gap-1"><Wrench className="w-3 h-3 text-amber-400" /> Taller</span>
            <span className="kpi-value text-lg text-amber-300">{counts.taller}</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5 ml-auto flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar pieza, ID SOLULOGIS..."
              className="w-56 bg-slate-900/80 border border-white/10 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-orange-500"
            />
          </div>

          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="bg-slate-900/80 border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-orange-500"
          >
            <option value="ALL">Todas las categorías</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <button
            onClick={() => setIsCreating(true)}
            className="px-4 py-2 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-[0_0_18px_rgba(249,115,22,0.25)]"
          >
            <Plus className="w-4 h-4" /> Alta en Resguardo
          </button>
        </div>
      </div>

      {/* Grid of Pieces */}
      <div className="flex-1 overflow-y-auto custom-scrollbar pr-1">
        {filtered.length === 0 ? (
          <div className="h-64 glass-panel rounded-2xl flex flex-col items-center justify-center text-slate-500 gap-2">
            <Package className="w-10 h-10 text-slate-700" />
            <p className="text-sm font-semibold">No hay piezas que coincidan con el filtro.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 pb-4">
            {filtered.map((piece) => {
              const imgUrl = getPieceImageUrl(piece.imageId);
              const today = todayIso();
              const hasRepairDue = piece.dates?.repair && piece.dates.repair <= today;
              const lastNote = [...(piece.history || [])].reverse().find((h) => h.text || h.notes);

              return (
                <div
                  key={piece.id}
                  onClick={() => setSelectedPiece(piece)}
                  className="glass-panel rounded-2xl overflow-hidden hover:border-orange-500/40 cursor-pointer transition-all flex flex-col group shadow-lg"
                >
                  <div className="relative h-44 bg-slate-950 overflow-hidden">
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={piece.name}
                        loading="lazy"
                        className="w-full h-full object-contain bg-slate-950/90 group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-700">
                        <Package className="w-10 h-10" />
                      </div>
                    )}
                    <span
                      className={`absolute top-2.5 left-2.5 text-[10px] font-bold px-2 py-0.5 rounded-md border backdrop-blur-md ${STATUS_BADGE[piece.status]}`}
                    >
                      {PIECE_STATUS_LABELS[piece.status]}
                    </span>
                    <span className="absolute top-2.5 right-2.5 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-black/70 text-slate-300 border border-white/10">
                      {piece.category}
                    </span>
                    {hasRepairDue && (
                      <span className="absolute bottom-2 right-2 text-[9px] font-bold px-2 py-0.5 rounded bg-red-500/90 text-white flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" /> Reparación
                      </span>
                    )}
                  </div>

                  <div className="p-3.5 flex-1 flex flex-col gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-100 group-hover:text-white leading-snug line-clamp-1">
                        {piece.name}
                      </h3>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {piece.location} {piece.property ? `· ${piece.property}` : ''}
                      </p>
                    </div>

                    <div className="text-[11px] text-slate-500 space-y-0.5">
                      {(piece.dimensions || piece.weight) && (
                        <p className="truncate">
                          {[piece.dimensions, piece.weight].filter(Boolean).join(' · ')}
                        </p>
                      )}
                      {lastNote && (lastNote.text || lastNote.notes) && (
                        <p className="text-[10px] text-slate-400 italic truncate">
                          “{lastNote.text || lastNote.notes}”
                        </p>
                      )}
                    </div>

                    <div className="mt-auto pt-2 border-t border-white/5 flex items-center justify-between text-[10px]">
                      <span className="font-mono text-slate-400 bg-black/40 px-2 py-0.5 rounded border border-white/5">
                        ID: {piece.warehouseId || 'Sin ID'}
                      </span>
                      <span className="text-slate-500 font-semibold">{piece.quantity || '1 pza'}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit / Move Modal */}
      {(selectedPiece || isCreating) && (
        <PieceDetailModal
          piece={selectedPiece}
          categories={categories}
          onClose={() => {
            setSelectedPiece(null);
            setIsCreating(false);
          }}
          onSave={async (saved, isNew) => {
            if (isNew) await onCreatePiece(saved);
            else await onUpdatePiece(saved);
            setSelectedPiece(null);
            setIsCreating(false);
          }}
          onDelete={async (id) => {
            await onDeletePiece(id);
            setSelectedPiece(null);
          }}
        />
      )}
    </div>
  );
}

interface PieceDetailModalProps {
  piece: Piece | null;
  categories: string[];
  onClose: () => void;
  onSave: (piece: Piece, isNew: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

function PieceDetailModal({ piece, categories, onClose, onSave, onDelete }: PieceDetailModalProps) {
  const isNew = !piece;
  const [name, setName] = useState(piece?.name || '');
  const [warehouseId, setWarehouseId] = useState(piece?.warehouseId || '');
  const [category, setCategory] = useState(piece?.category || 'General');
  const [status, setStatus] = useState<PieceStatus>(piece?.status || 'almacen');
  const [location, setLocation] = useState(piece?.location || 'SOLULOGIS');
  const [property, setProperty] = useState(piece?.property || '');
  const [dimensions, setDimensions] = useState(piece?.dimensions || '');
  const [weight, setWeight] = useState(piece?.weight || '');
  const [quantity, setQuantity] = useState(piece?.quantity || '1 pza');
  const [modelUrl, setModelUrl] = useState(piece?.modelUrl || '');
  const [repairDate, setRepairDate] = useState(piece?.dates?.repair || '');
  const [propertyDue, setPropertyDue] = useState(piece?.dates?.propertyDue || '');
  const [imageId, setImageId] = useState(piece?.imageId || '');
  const [pendingBase64, setPendingBase64] = useState<string>('');
  const [saving, setSaving] = useState(false);

  // Movement quick form
  const [moveTo, setMoveTo] = useState<PieceStatus>(piece?.status || 'almacen');
  const [moveLoc, setMoveLoc] = useState(piece?.location || '');
  const [moveNote, setMoveNote] = useState('');

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX = 800;
        let w = img.width;
        let h = img.height;
        if (w > h && w > MAX) { h *= MAX / w; w = MAX; }
        else if (h >= w && h > MAX) { w *= MAX / h; h = MAX; }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          setPendingBase64(canvas.toDataURL('image/webp', 0.82));
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveData = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const id = piece?.id || `SC-${Date.now()}`;
      let finalImgId = imageId;
      if (pendingBase64) {
        finalImgId = `${id}_img`;
        await uploadPieceImageApi(finalImgId, pendingBase64);
      }
      const now = new Date().toISOString();
      const user = getStoredUser();
      const history = piece?.history ? [...piece.history] : [
        { type: 'new' as const, person: user, date: now, notes: `Alta en ${PIECE_STATUS_LABELS[status]} (${location})` },
      ];
      await onSave(
        {
          id,
          name: name.trim(),
          warehouseId: warehouseId.trim() || 'Sin ID',
          category,
          status,
          location: location.trim() || PIECE_STATUS_LABELS[status],
          property,
          projectId: piece?.projectId || '',
          dimensions: dimensions.trim(),
          weight: weight.trim(),
          quantity: quantity.trim() || '1 pza',
          modelUrl: modelUrl.trim(),
          imageId: finalImgId,
          dates: {
            repair: repairDate,
            workshopReq: piece?.dates?.workshopReq || '',
            warehouseRet: piece?.dates?.warehouseRet || '',
            propertyDue,
          },
          history,
        },
        isNew
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRegisterMovement = async () => {
    if (!piece) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const user = getStoredUser();
      const loc = moveLoc.trim() || PIECE_STATUS_LABELS[moveTo];
      const nextHistory = [
        ...(piece.history || []),
        {
          type: 'move' as const,
          from: piece.status,
          to: moveTo,
          location: loc,
          person: user,
          date: now,
          notes: moveNote.trim() || `Movimiento a ${PIECE_STATUS_LABELS[moveTo]}`,
        },
      ];
      await onSave(
        {
          ...piece,
          status: moveTo,
          location: loc,
          history: nextHistory,
        },
        false
      );
    } finally {
      setSaving(false);
    }
  };

  const previewUrl = pendingBase64 || getPieceImageUrl(imageId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-4xl bg-slate-900 border border-white/10 shadow-2xl rounded-2xl flex flex-col max-h-[92vh] overflow-hidden">
        <div className="px-6 py-4 bg-slate-950/70 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">{isNew ? 'Alta de Pieza en Resguardo' : piece.name}</h2>
            {!isNew && (
              <p className="text-[11px] text-slate-400 font-mono">
                {piece.id} · ID SOLULOGIS: {piece.warehouseId}
              </p>
            )}
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 grid grid-cols-1 md:grid-cols-5 gap-6">
          {/* Left: Form */}
          <form onSubmit={handleSaveData} className="md:col-span-3 space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-24 h-24 rounded-xl bg-slate-950 border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                {previewUrl ? (
                  <img src={previewUrl} alt="Preview" className="w-full h-full object-contain" />
                ) : (
                  <Package className="w-8 h-8 text-slate-700" />
                )}
              </div>
              <div className="flex-1 space-y-2">
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nombre de la pieza *"
                  className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-orange-500"
                />
                <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300 cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5 text-orange-400" />
                  {previewUrl ? 'Cambiar foto' : 'Subir foto'}
                  <input type="file" accept="image/*" onChange={handlePhotoSelect} className="hidden" />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">ID SOLULOGIS</label>
                <input
                  type="text"
                  value={warehouseId}
                  onChange={(e) => setWarehouseId(e.target.value)}
                  placeholder="Ej. 8522864"
                  className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Categoría</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                >
                  {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Medidas</label>
                <input
                  type="text"
                  value={dimensions}
                  onChange={(e) => setDimensions(e.target.value)}
                  placeholder="120cm x 150cm x 130cm"
                  className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Peso</label>
                  <input
                    type="text"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    placeholder="30 kg"
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Cantidad</label>
                  <input
                    type="text"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="1 pza"
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Propiedad asociada</label>
                <select
                  value={property}
                  onChange={(e) => setProperty(e.target.value)}
                  className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                >
                  <option value="">Sin propiedad fija</option>
                  {PALACE_PROPERTIES.map((pr) => <option key={pr} value={pr}>{pr}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Ubicación detalle</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="SOLULOGIS / Rack / Lobby..."
                  className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Reparación prog.</label>
                <input
                  type="date"
                  value={repairDate}
                  onChange={(e) => setRepairDate(e.target.value)}
                  className="w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white [color-scheme:dark]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Entrega a propiedad</label>
                <input
                  type="date"
                  value={propertyDue}
                  onChange={(e) => setPropertyDue(e.target.value)}
                  className="w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white [color-scheme:dark]"
                />
              </div>
            </div>

            {isNew && (
              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Ubicación inicial</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['almacen', 'taller', 'propiedad'] as PieceStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatus(st)}
                      className={`py-2 rounded-lg text-xs font-bold border ${
                        status === st ? STATUS_BADGE[st] : 'border-white/10 text-slate-400 bg-black/30'
                      }`}
                    >
                      {PIECE_STATUS_LABELS[st]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Enlace Modelo 3D (opcional)</label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={modelUrl}
                  onChange={(e) => setModelUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                />
                {modelUrl && (
                  <a
                    href={modelUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-cyan-300 border border-white/10 flex items-center"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-white/10">
              {!isNew ? (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`¿Eliminar "${piece.name}" del resguardo?`)) {
                      onDelete(piece.id);
                    }
                  }}
                  className="px-3 py-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/25 text-xs font-bold flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Eliminar
                </button>
              ) : (
                <span />
              )}
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white font-bold text-xs flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" /> {saving ? 'Guardando...' : isNew ? 'Crear Pieza' : 'Guardar Ficha'}
              </button>
            </div>
          </form>

          {/* Right: Movement & History */}
          <div className="md:col-span-2 space-y-4">
            {!isNew && (
              <div className="bg-black/35 border border-white/10 rounded-xl p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
                  <ArrowRightLeft className="w-3.5 h-3.5" /> Registrar Movimiento
                </h3>
                <select
                  value={moveTo}
                  onChange={(e) => setMoveTo(e.target.value as PieceStatus)}
                  className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                >
                  <option value="almacen">Almacén SOLULOGIS</option>
                  <option value="taller">En Taller (Reparación / Ajuste)</option>
                  <option value="propiedad">En Propiedad / Evento</option>
                </select>
                <input
                  type="text"
                  value={moveLoc}
                  onChange={(e) => setMoveLoc(e.target.value)}
                  placeholder="Ubicación exacta (ej. Moon Cancún Lobby)"
                  className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={moveNote}
                  onChange={(e) => setMoveNote(e.target.value)}
                  placeholder="Nota opcional..."
                  className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                />
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleRegisterMovement}
                  className="w-full py-2 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/35 text-indigo-200 font-bold text-xs transition-all"
                >
                  Confirmar Movimiento
                </button>
              </div>
            )}

            <div className="bg-black/25 border border-white/5 rounded-xl p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> Bitácora ({piece?.history?.length || 0})
              </h3>
              <div className="space-y-2.5 max-h-64 overflow-y-auto custom-scrollbar pr-1">
                {!piece?.history?.length ? (
                  <p className="text-xs text-slate-600 italic">Sin movimientos registrados aún.</p>
                ) : (
                  [...piece.history].reverse().map((ev, i) => (
                    <div key={i} className="p-2.5 rounded-lg bg-white/[0.03] border border-white/5 text-xs">
                      <p className="text-slate-200 font-medium leading-snug">
                        {ev.text || ev.notes || `${ev.from || ''} → ${ev.to || ''}`}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-1 flex items-center gap-1.5">
                        <Calendar className="w-2.5 h-2.5" />
                        {ev.date ? format(parseISO(ev.date), "d MMM yyyy, HH:mm", { locale: es }) : ''}
                        {ev.person ? ` · ${ev.person}` : ''}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
