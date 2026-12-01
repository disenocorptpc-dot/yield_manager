import React, { useState, useRef, useEffect } from 'react';
import {
  format, addDays, subDays, startOfWeek,
  eachDayOfInterval, parseISO, isToday, differenceInCalendarDays,
  startOfDay, endOfDay
} from 'date-fns';
import { es } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, AlertTriangle } from 'lucide-react';
import { STANDARD_PROCESSES, type Phase, type Project } from '../types';

interface ResourceTimelineViewProps {
  projects: Project[];
  onProjectClick: (id: string) => void;
}

const LEFT_COL_WIDTH = 192;
const PX_PER_DAY = 54;
const ROW_MIN_HEIGHT = 76;
const BAR_HEIGHT = 28;
const BAR_GAP = 5;

export default function ResourceTimelineView({ projects, onProjectClick }: ResourceTimelineViewProps) {
  const [anchorDate, setAnchorDate] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const WINDOW_DAYS = 28;

  const startDate = anchorDate;
  const endDate = addDays(anchorDate, WINDOW_DAYS - 1);
  const days = eachDayOfInterval({ start: startDate, end: endDate });
  const timelineWidth = WINDOW_DAYS * PX_PER_DAY;

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!scrollRef.current) return;
    const todayOffset = differenceInCalendarDays(new Date(), startDate) * PX_PER_DAY;
    scrollRef.current.scrollLeft = Math.max(0, todayOffset - 120);
  }, [anchorDate, startDate]);

  const prevWindow = () => setAnchorDate((d) => subDays(d, 14));
  const nextWindow = () => setAnchorDate((d) => addDays(d, 14));
  const goToday = () => setAnchorDate(startOfWeek(new Date(), { weekStartsOn: 1 }));

  function getBar(startDateStr: string, endDateStr: string) {
    if (!startDateStr || !endDateStr) return null;
    const s = startOfDay(parseISO(startDateStr));
    const e = endOfDay(parseISO(endDateStr));
    const cs = s < startDate ? startDate : s;
    const ce = e > endDate ? endDate : e;
    if (cs > endDate || ce < startDate) return null;

    const offset = differenceInCalendarDays(cs, startDate);
    const duration = differenceInCalendarDays(ce, cs) + 1;
    return {
      left: offset * PX_PER_DAY,
      width: Math.max(duration * PX_PER_DAY - 4, 24),
      isClipLeft: s < startDate,
      isClipRight: e > endDate,
    };
  }

  return (
    <div className="h-full flex flex-col rounded-xl overflow-hidden border border-white/5 bg-slate-950/40">
      {/* Toolbar */}
      <div className="flex-shrink-0 flex items-center justify-between px-5 py-3 bg-slate-900/70 border-b border-white/5 backdrop-blur-md gap-4 flex-wrap">
        <div>
          <span className="text-sm font-bold text-white capitalize">
            {format(startDate, "d 'de' MMMM", { locale: es })}
            <span className="text-slate-500 mx-2">→</span>
            {format(endDate, "d 'de' MMMM yyyy", { locale: es })}
          </span>
          <span className="hidden md:inline text-[11px] text-slate-400 ml-3">
            Detecta automáticamente saturación cuando 2+ piezas coinciden en el mismo proceso
          </span>
        </div>

        <div className="flex items-center gap-1 bg-black/40 border border-white/5 p-0.5 rounded-lg">
          <button onClick={prevWindow} className="p-1.5 rounded-md hover:bg-white/10 text-slate-400 hover:text-white transition-colors">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button onClick={goToday} className="px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white rounded-md hover:bg-white/10 transition-colors">
            Hoy
          </button>
          <button onClick={nextWindow} className="p-1.5 rounded-md hover:bg-white/10 text-slate-400 hover:text-white transition-colors">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Unified Scroll Container (fixes both row height alignment and vertical overflow clipping) */}
      <div ref={scrollRef} className="flex-1 overflow-auto custom-scrollbar relative">
        <div style={{ width: LEFT_COL_WIDTH + timelineWidth }} className="min-h-full flex flex-col">
          {/* Sticky Header */}
          <div className="flex sticky top-0 z-30 bg-slate-900/95 backdrop-blur-md border-b border-white/10 h-[52px]">
            <div
              style={{ width: LEFT_COL_WIDTH }}
              className="sticky left-0 z-40 shrink-0 bg-slate-950/95 border-r border-white/10 flex items-end pb-2 px-4"
            >
              <span className="text-[9px] uppercase font-bold tracking-widest text-slate-500">
                Proceso / Capacidad
              </span>
            </div>

            <div className="flex shrink-0" style={{ width: timelineWidth }}>
              {days.map((d, i) => {
                const isMon = d.getDay() === 1;
                const isSun = d.getDay() === 0;
                const isTd = isToday(d);
                return (
                  <div
                    key={i}
                    style={{ width: PX_PER_DAY }}
                    className={`shrink-0 flex flex-col items-center justify-center border-r border-white/[0.04] ${
                      isMon ? 'border-l border-white/10' : ''
                    } ${isTd ? 'bg-orange-500/15' : isSun ? 'bg-slate-950/50' : ''}`}
                  >
                    <span className={`text-[9px] uppercase font-bold ${isTd ? 'text-orange-400' : 'text-slate-600'}`}>
                      {format(d, 'EEE', { locale: es })}
                    </span>
                    <span className={`text-sm font-bold leading-none mt-0.5 ${isTd ? 'text-orange-300' : isSun ? 'text-slate-700' : 'text-slate-400'}`}>
                      {format(d, 'd')}
                    </span>
                    {isMon && (
                      <span className="text-[7px] text-slate-500 capitalize">{format(d, 'MMM', { locale: es })}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Resource rows */}
          {STANDARD_PROCESSES.map((res) => {
            const phases = projects
              .flatMap((proj) =>
                proj.phases
                  .filter((ph) => ph.process === res)
                  .map((ph) => ({ proj, phase: ph }))
              )
              .sort((a, b) => a.phase.startDate.localeCompare(b.phase.startDate));

            const tracks: { end: Date }[] = [];
            const barsWithTrack: {
              proj: Project;
              phase: Phase;
              bar: NonNullable<ReturnType<typeof getBar>>;
              track: number;
            }[] = [];

            phases.forEach(({ proj, phase }) => {
              const bar = getBar(phase.startDate, phase.endDate);
              if (!bar) return;
              const phaseStart = startOfDay(parseISO(phase.startDate));
              const phaseEnd = endOfDay(parseISO(phase.endDate));
              let assignedTrack = -1;
              for (let t = 0; t < tracks.length; t++) {
                if (tracks[t].end < phaseStart) {
                  tracks[t].end = phaseEnd;
                  assignedTrack = t;
                  break;
                }
              }
              if (assignedTrack === -1) {
                tracks.push({ end: phaseEnd });
                assignedTrack = tracks.length - 1;
              }
              barsWithTrack.push({ proj, phase, bar, track: assignedTrack });
            });

            const numTracks = Math.max(tracks.length, 1);
            const hasOverlap = tracks.length > 1;
            const dynamicHeight = Math.max(numTracks * (BAR_HEIGHT + BAR_GAP) + 22, ROW_MIN_HEIGHT);

            return (
              <div
                key={res}
                style={{ height: dynamicHeight }}
                className="flex border-b border-white/[0.04] hover:bg-white/[0.015] transition-colors"
              >
                {/* Sticky left resource label (same exact height!) */}
                <div
                  style={{ width: LEFT_COL_WIDTH }}
                  className="sticky left-0 z-20 shrink-0 bg-slate-950/95 border-r border-white/10 px-3.5 flex flex-col justify-center gap-1"
                >
                  <p className="text-xs font-bold text-slate-200 leading-tight">{res}</p>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[9px] font-semibold text-slate-400 bg-white/5 px-1.5 py-0.5 rounded">
                      {barsWithTrack.length} en ventana
                    </span>
                    {hasOverlap && (
                      <span className="text-[9px] font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.5 rounded flex items-center gap-1">
                        <AlertTriangle className="w-2.5 h-2.5" /> {tracks.length} en paralelo
                      </span>
                    )}
                  </div>
                </div>

                {/* Right timeline strip */}
                <div style={{ width: timelineWidth }} className="relative shrink-0">
                  {days.map((d, i) =>
                    d.getDay() === 0 ? (
                      <div
                        key={i}
                        className="absolute top-0 bottom-0 bg-slate-950/35 pointer-events-none"
                        style={{ left: i * PX_PER_DAY, width: PX_PER_DAY }}
                      />
                    ) : null
                  )}

                  {days.map((d, i) =>
                    isToday(d) ? (
                      <div
                        key={`t${i}`}
                        className="absolute top-0 bottom-0 bg-orange-500/5 pointer-events-none"
                        style={{ left: i * PX_PER_DAY, width: PX_PER_DAY }}
                      >
                        <div className="absolute top-0 bottom-0 left-0 w-[2px] bg-orange-500/45" />
                      </div>
                    ) : null
                  )}

                  {barsWithTrack.map((item, idx) => {
                    const isDone = item.phase.status === 'Terminada';
                    const trackY = 11 + item.track * (BAR_HEIGHT + BAR_GAP);
                    return (
                      <div
                        key={`${item.proj.id}-${item.phase.id}-${idx}`}
                        onClick={() => onProjectClick(item.proj.id)}
                        title={`${item.proj.name} — ${item.phase.process}\n${item.phase.startDate} → ${item.phase.endDate}`}
                        className={`gantt-bar absolute cursor-pointer hover:z-20 ${isDone ? 'opacity-40 grayscale' : ''}`}
                        style={{
                          left: item.bar.left + 2,
                          width: item.bar.width,
                          top: trackY,
                          height: BAR_HEIGHT,
                          borderTopLeftRadius: item.bar.isClipLeft ? 0 : 7,
                          borderBottomLeftRadius: item.bar.isClipLeft ? 0 : 7,
                          borderTopRightRadius: item.bar.isClipRight ? 0 : 7,
                          borderBottomRightRadius: item.bar.isClipRight ? 0 : 7,
                        }}
                      >
                        <div className={`absolute inset-0 bg-gradient-to-r ${item.proj.color} rounded-[inherit]`} />
                        <div
                          className="absolute inset-[1.5px] bg-slate-950 flex items-center overflow-hidden"
                          style={{
                            borderTopLeftRadius: item.bar.isClipLeft ? 0 : 6,
                            borderBottomLeftRadius: item.bar.isClipLeft ? 0 : 6,
                            borderTopRightRadius: item.bar.isClipRight ? 0 : 6,
                            borderBottomRightRadius: item.bar.isClipRight ? 0 : 6,
                          }}
                        >
                          <div className={`absolute inset-0 bg-gradient-to-r ${item.proj.color} opacity-[0.14]`} />
                          {item.proj.imageUrl && (
                            <div className="w-5 h-full shrink-0 overflow-hidden">
                              <img src={item.proj.imageUrl} className="h-full w-auto object-cover opacity-60" alt="" />
                            </div>
                          )}
                          {item.bar.width > 30 && (
                            <span className="relative z-10 px-2 text-[10px] font-bold text-slate-100 truncate">
                              {item.proj.name}
                              {item.proj.owner && item.bar.width > 120 && (
                                <span className="text-white/50 font-normal ml-1.5">· {item.proj.owner}</span>
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {barsWithTrack.length === 0 && (
                    <div className="absolute inset-0 flex items-center">
                      <span className="text-[10px] text-slate-700 italic ml-3">Sin carga en estas 4 semanas</span>
                    </div>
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
