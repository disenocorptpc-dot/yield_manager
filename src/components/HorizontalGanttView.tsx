import React, { useRef, useEffect, useState } from 'react';
import {
  format, addMonths, subMonths, startOfMonth, endOfMonth,
  eachDayOfInterval, parseISO, isToday, differenceInCalendarDays,
  startOfDay, endOfDay, isSameDay
} from 'date-fns';
import { es } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Calendar, Flag } from 'lucide-react';
import type { Project } from '../types';
import { computeProjectHealth, HEALTH_STYLES } from '../lib/yieldLogic';

interface HorizontalGanttViewProps {
  projects: Project[];
  onProjectClick: (projectId: string) => void;
}

type ViewMode = 1 | 3 | 4;

const VIEW_CONFIG: Record<ViewMode, { label: string; pxPerDay: number }> = {
  1: { label: 'Mes', pxPerDay: 38 },
  3: { label: 'Trimestre', pxPerDay: 16 },
  4: { label: 'Cuatrimestre', pxPerDay: 12 },
};

const LEFT_COL_WIDTH = 224;

export default function HorizontalGanttView({ projects, onProjectClick }: HorizontalGanttViewProps) {
  const [viewMode, setViewMode] = useState<ViewMode>(1);
  const [currentDate, setCurrentDate] = useState(() => startOfMonth(new Date()));
  const scrollRef = useRef<HTMLDivElement>(null);
  const { pxPerDay } = VIEW_CONFIG[viewMode];

  const periodStart = startOfMonth(currentDate);
  const periodEnd = endOfMonth(addMonths(periodStart, viewMode - 1));
  const days = eachDayOfInterval({ start: periodStart, end: periodEnd });
  const timelineWidth = days.length * pxPerDay;

  const monthGroups: { label: string; dayCount: number }[] = [];
  let lastMonth = -1;
  days.forEach((d) => {
    if (d.getMonth() !== lastMonth) {
      monthGroups.push({ label: format(d, 'MMMM yyyy', { locale: es }), dayCount: 0 });
      lastMonth = d.getMonth();
    }
    monthGroups[monthGroups.length - 1].dayCount++;
  });

  useEffect(() => {
    if (!scrollRef.current) return;
    const todayOffset = differenceInCalendarDays(new Date(), periodStart) * pxPerDay;
    const containerWidth = scrollRef.current.clientWidth - LEFT_COL_WIDTH;
    scrollRef.current.scrollLeft = Math.max(0, todayOffset - containerWidth / 2);
  }, [viewMode, currentDate, periodStart, pxPerDay]);

  const prevPeriod = () => setCurrentDate((d) => subMonths(d, viewMode));
  const nextPeriod = () => setCurrentDate((d) => addMonths(d, viewMode));
  const goToToday = () => setCurrentDate(startOfMonth(new Date()));

  function getBarStyle(startDate: string, endDate: string) {
    if (!startDate || !endDate) return null;
    const s = startOfDay(parseISO(startDate));
    const e = endOfDay(parseISO(endDate));
    const clampedStart = s < periodStart ? periodStart : s;
    const clampedEnd = e > periodEnd ? periodEnd : e;

    if (clampedStart > periodEnd || clampedEnd < periodStart) return null;

    const offsetDays = differenceInCalendarDays(clampedStart, periodStart);
    const durationDays = differenceInCalendarDays(clampedEnd, clampedStart) + 1;

    return {
      left: offsetDays * pxPerDay,
      width: Math.max(durationDays * pxPerDay - 4, 24),
      isClippedLeft: s < periodStart,
      isClippedRight: e > periodEnd,
    };
  }

  function getDeadlineX(deadline?: string): number | null {
    if (!deadline) return null;
    const d = startOfDay(parseISO(deadline));
    if (d < periodStart || d > periodEnd) return null;
    return differenceInCalendarDays(d, periodStart) * pxPerDay + pxPerDay / 2;
  }

  const todayOffset = differenceInCalendarDays(new Date(), periodStart) * pxPerDay;
  const isTodayInRange = new Date() >= periodStart && new Date() <= periodEnd;

  const weekSeps = days
    .filter((d) => d.getDay() === 1 && !isSameDay(d, periodStart))
    .map((d) => differenceInCalendarDays(d, periodStart) * pxPerDay);

  return (
    <div className="h-full flex flex-col rounded-xl overflow-hidden border border-white/5 bg-slate-950/40">
      {/* Toolbar */}
      <div className="flex-shrink-0 flex items-center justify-between px-5 py-3 bg-slate-900/70 border-b border-white/5 backdrop-blur-md gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <Calendar className="w-4 h-4 text-orange-400 shrink-0" />
          <span className="text-base font-bold text-white capitalize tracking-tight">
            {viewMode === 1
              ? format(periodStart, 'MMMM yyyy', { locale: es })
              : `${format(periodStart, 'MMM', { locale: es })} – ${format(periodEnd, 'MMM yyyy', { locale: es })}`}
          </span>
          <span className="hidden md:flex items-center gap-1.5 text-[10px] text-slate-400 ml-2 bg-black/30 px-2 py-1 rounded-md border border-white/5">
            <Flag className="w-3 h-3 text-red-400" /> Bandera roja = Fecha de entrega
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex bg-black/40 border border-white/5 p-0.5 rounded-lg">
            {([1, 3, 4] as ViewMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setViewMode(m)}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${
                  viewMode === m
                    ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {VIEW_CONFIG[m].label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-black/40 border border-white/5 p-0.5 rounded-lg">
            <button onClick={prevPeriod} className="p-1.5 rounded-md hover:bg-white/10 text-slate-400 hover:text-white transition-colors">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button onClick={goToToday} className="px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white rounded-md hover:bg-white/10 transition-colors">
              Hoy
            </button>
            <button onClick={nextPeriod} className="p-1.5 rounded-md hover:bg-white/10 text-slate-400 hover:text-white transition-colors">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Unified Scroll Area (guarantees perfect vertical sync between names and bars) */}
      <div ref={scrollRef} className="flex-1 overflow-auto custom-scrollbar relative">
        <div style={{ width: LEFT_COL_WIDTH + timelineWidth }} className="min-h-full flex flex-col">
          {/* Sticky Header Row */}
          <div className="flex sticky top-0 z-30 bg-slate-900/95 backdrop-blur-md border-b border-white/10 h-[52px]">
            {/* Top-left corner */}
            <div
              style={{ width: LEFT_COL_WIDTH }}
              className="sticky left-0 z-40 shrink-0 bg-slate-950/95 border-r border-white/10 flex items-end pb-2 px-4"
            >
              <span className="text-[9px] uppercase font-bold tracking-widest text-slate-500">
                Pieza / Responsable
              </span>
            </div>

            {/* Month + Day headers */}
            <div style={{ width: timelineWidth }} className="flex flex-col shrink-0">
              <div className="flex h-7 border-b border-white/5">
                {monthGroups.map((mg, i) => (
                  <div
                    key={i}
                    className="border-r border-white/5 px-2 flex items-center"
                    style={{ width: mg.dayCount * pxPerDay }}
                  >
                    <span className="text-[9px] font-bold uppercase tracking-widest text-orange-400/80 capitalize truncate">
                      {mg.label}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex h-[25px]">
                {days.map((d, i) => {
                  const isMon = d.getDay() === 1;
                  const isSun = d.getDay() === 0;
                  const isTd = isToday(d);
                  return (
                    <div
                      key={i}
                      style={{ width: pxPerDay }}
                      className={`shrink-0 flex items-center justify-center border-r border-white/[0.03] ${
                        isTd ? 'bg-orange-500/15' : isSun ? 'bg-slate-950/50' : ''
                      } ${isMon ? 'border-l border-white/10' : ''}`}
                    >
                      <span
                        className={`text-[8px] font-bold ${
                          isTd ? 'text-orange-400' : isSun ? 'text-slate-700' : 'text-slate-500'
                        }`}
                      >
                        {format(d, 'd')}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Body rows */}
          <div className="flex-1 relative">
            {projects.length === 0 ? (
              <div className="flex items-center justify-center h-44 text-slate-500 text-sm italic">
                No hay piezas activas. Crea un nuevo proyecto o importa un .odp3d.
              </div>
            ) : (
              projects.map((proj) => {
                const { health } = computeProjectHealth(proj);
                const hs = HEALTH_STYLES[health];
                const deadlineX = getDeadlineX(proj.deadline);

                return (
                  <div key={proj.id} className="flex h-16 border-b border-white/[0.04] group/row">
                    {/* Sticky left label */}
                    <div
                      style={{ width: LEFT_COL_WIDTH }}
                      onClick={() => onProjectClick(proj.id)}
                      className="sticky left-0 z-20 shrink-0 bg-slate-950/95 group-hover/row:bg-slate-900/95 border-r border-white/10 px-3 flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <div className={`w-9 h-9 rounded-lg shrink-0 overflow-hidden bg-gradient-to-br ${proj.color} border border-white/10`}>
                        {proj.imageUrl && (
                          <img src={proj.imageUrl} alt={proj.name} className="w-full h-full object-cover" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-slate-200 group-hover/row:text-white truncate leading-tight">
                          {proj.name}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${hs.dot}`} />
                          <span className="text-[9px] text-slate-400 font-semibold truncate">
                            {health} {proj.owner ? `· ${proj.owner}` : ''}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Timeline strip */}
                    <div style={{ width: timelineWidth }} className="relative shrink-0 flex items-center">
                      {/* Week separators */}
                      {weekSeps.map((x, i) => (
                        <div
                          key={i}
                          className="absolute top-0 bottom-0 w-px bg-white/[0.04] pointer-events-none"
                          style={{ left: x }}
                        />
                      ))}

                      {/* Sundays */}
                      {days.map((d, i) =>
                        d.getDay() === 0 ? (
                          <div
                            key={i}
                            className="absolute top-0 bottom-0 bg-slate-950/35 pointer-events-none"
                            style={{ left: i * pxPerDay, width: pxPerDay }}
                          />
                        ) : null
                      )}

                      {/* Today line */}
                      {isTodayInRange && (
                        <div
                          className="absolute top-0 bottom-0 w-[2px] bg-orange-500/60 pointer-events-none z-10"
                          style={{ left: todayOffset + pxPerDay / 2 }}
                        />
                      )}

                      {/* Deadline flag */}
                      {deadlineX !== null && (
                        <div
                          title={`Fecha de entrega: ${proj.deadline}`}
                          className="absolute top-0 bottom-0 w-[2px] bg-red-500/70 pointer-events-none z-10"
                          style={{ left: deadlineX }}
                        >
                          <div className="absolute top-1 -left-[7px] bg-red-500 text-white rounded-sm p-[2px] shadow">
                            <Flag className="w-2.5 h-2.5" />
                          </div>
                        </div>
                      )}

                      {/* Phase bars */}
                      {proj.phases.map((phase) => {
                        const bar = getBarStyle(phase.startDate, phase.endDate);
                        if (!bar) return null;
                        const isDone = phase.status === 'Terminada';

                        return (
                          <div
                            key={phase.id}
                            onClick={() => onProjectClick(proj.id)}
                            title={`${proj.name} — ${phase.process}\n${phase.startDate} → ${phase.endDate} (${phase.status})`}
                            className={`gantt-bar absolute h-8 cursor-pointer hover:z-20 ${isDone ? 'opacity-40 grayscale' : ''}`}
                            style={{
                              left: bar.left + 2,
                              width: bar.width,
                              borderTopLeftRadius: bar.isClippedLeft ? 0 : 8,
                              borderBottomLeftRadius: bar.isClippedLeft ? 0 : 8,
                              borderTopRightRadius: bar.isClippedRight ? 0 : 8,
                              borderBottomRightRadius: bar.isClippedRight ? 0 : 8,
                            }}
                          >
                            <div
                              className={`absolute inset-0 bg-gradient-to-r ${proj.color} opacity-90 pointer-events-none rounded-[inherit]`}
                            />
                            <div
                              className="absolute inset-[1.5px] bg-slate-950 flex items-center overflow-hidden"
                              style={{
                                borderTopLeftRadius: bar.isClippedLeft ? 0 : 7,
                                borderBottomLeftRadius: bar.isClippedLeft ? 0 : 7,
                                borderTopRightRadius: bar.isClippedRight ? 0 : 7,
                                borderBottomRightRadius: bar.isClippedRight ? 0 : 7,
                              }}
                            >
                              <div className={`absolute inset-0 bg-gradient-to-r ${proj.color} opacity-[0.14]`} />
                              {bar.width > 36 && (
                                <span className="relative z-10 px-2 text-[10px] font-bold text-slate-100 truncate leading-none">
                                  {phase.process}
                                  {bar.width > 96 && (
                                    <span className="text-white/50 font-normal ml-1.5">{proj.name}</span>
                                  )}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
