import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  Columns2,
  Diamond,
  GanttChartSquare,
  Pin,
  Table2,
} from 'lucide-react';
import {
  ComputedTask,
  FormatOptions,
  MobilePane,
  ProjectSettings,
  TableType,
  ZoomLevel,
} from '../types/project';
import {
  addCalendarDays,
  diffCalendarDays,
  formatCurrencyINR,
  formatDateShort,
  formatDuration,
  getVisibleTaskIndices,
  isWorkingDay,
  parseDate,
} from '../engine/scheduler';

interface SplitGanttViewProps {
  tasks: ComputedTask[];
  projectSummary: ComputedTask;
  settings: ProjectSettings;
  format: FormatOptions;
  isTracking: boolean;
  tableType: TableType;
  setTableType: (t: TableType) => void;
  zoomLevel: ZoomLevel;
  mobilePane: MobilePane;
  setMobilePane: (p: MobilePane) => void;
  selectedUids: string[];
  onSelectTask: (uid: string, additive: boolean) => void;
  onToggleSelectUid: (uid: string) => void;
  onToggleCollapse: (uid: string) => void;
  onUpdateTaskField: (
    uid: string,
    field:
      | 'name'
      | 'duration'
      | 'start'
      | 'finish'
      | 'predecessors'
      | 'percentComplete'
      | 'mode'
      | 'fixedCost',
    value: string | number
  ) => void;
  onOpenTaskInfo: (uid: string) => void;
  onOpenAssignResources: (uid: string) => void;
  fitTrigger: number;
}

const ROW_HEIGHT = 36;
const HEADER_HEIGHT = 48;

const ZOOM_DAY_WIDTH: Record<ZoomLevel, number> = {
  day: 32,
  week: 18,
  month: 9,
  quarter: 4.5,
};

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function SplitGanttView({
  tasks,
  projectSummary,
  settings,
  format,
  isTracking,
  tableType,
  setTableType,
  zoomLevel,
  mobilePane,
  setMobilePane,
  selectedUids,
  onSelectTask,
  onToggleSelectUid,
  onToggleCollapse,
  onUpdateTaskField,
  onOpenTaskInfo,
  onOpenAssignResources,
  fitTrigger,
}: SplitGanttViewProps) {
  const [splitPct, setSplitPct] = useState(50);
  const [editingCell, setEditingCell] = useState<{ uid: string; field: string } | null>(null);
  const [editValue, setEditValue] = useState('');
  const [customDayWidth, setCustomDayWidth] = useState<number | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const leftBodyRef = useRef<HTMLDivElement>(null);
  const rightBodyRef = useRef<HTMLDivElement>(null);
  const rightHeaderRef = useRef<HTMLDivElement>(null);
  const syncingRef = useRef<'left' | 'right' | null>(null);

  useEffect(() => {
    setCustomDayWidth(null);
  }, [zoomLevel]);

  const visibleTasks = useMemo(() => {
    const indices = getVisibleTaskIndices(tasks);
    const list = indices.map((i) => tasks[i]);
    if (format.showProjectSummaryTask) {
      return [projectSummary, ...list];
    }
    return list;
  }, [tasks, projectSummary, format.showProjectSummaryTask]);

  const { timelineStart, totalDays } = useMemo(() => {
    let minD = settings.startDate;
    let maxD = addCalendarDays(settings.startDate, 30);

    const check = (d?: string) => {
      if (!d) return;
      if (d < minD) minD = d;
      if (d > maxD) maxD = d;
    };

    check(settings.statusDate);
    check(settings.currentDate);
    tasks.forEach((t) => {
      check(t.start);
      check(t.finish);
      check(t.baselineStart);
      check(t.baselineFinish);
      check(t.deadlineDate);
      if (format.showSlack) check(t.lateFinish);
    });

    const start = addCalendarDays(minD, -3);
    const end = addCalendarDays(maxD, 10);
    return {
      timelineStart: start,
      totalDays: Math.max(35, diffCalendarDays(start, end) + 1),
    };
  }, [tasks, settings, format.showSlack]);

  useEffect(() => {
    if (fitTrigger === 0) return;
    const ganttWidth = rightBodyRef.current?.clientWidth || 600;
    const target = Math.max(4, Math.min(36, (ganttWidth - 32) / totalDays));
    setCustomDayWidth(target);
  }, [fitTrigger, totalDays]);

  const dayWidth = customDayWidth ?? ZOOM_DAY_WIDTH[zoomLevel];
  const chartWidth = Math.ceil(totalDays * dayWidth);
  const chartHeight = visibleTasks.length * ROW_HEIGHT;

  const handleLeftScroll = () => {
    if (syncingRef.current === 'right') return;
    syncingRef.current = 'left';
    if (rightBodyRef.current && leftBodyRef.current) {
      rightBodyRef.current.scrollTop = leftBodyRef.current.scrollTop;
    }
    requestAnimationFrame(() => {
      syncingRef.current = null;
    });
  };

  const handleRightScroll = () => {
    if (rightHeaderRef.current && rightBodyRef.current) {
      rightHeaderRef.current.scrollLeft = rightBodyRef.current.scrollLeft;
    }
    if (syncingRef.current === 'left') return;
    syncingRef.current = 'right';
    if (leftBodyRef.current && rightBodyRef.current) {
      leftBodyRef.current.scrollTop = rightBodyRef.current.scrollTop;
    }
    requestAnimationFrame(() => {
      syncingRef.current = null;
    });
  };

  const startResize = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();

    const onMove = (clientX: number) => {
      const pct = ((clientX - rect.left) / rect.width) * 100;
      setSplitPct(Math.max(22, Math.min(78, pct)));
    };

    const handleMouseMove = (ev: MouseEvent) => onMove(ev.clientX);
    const handleTouchMove = (ev: TouchEvent) => {
      if (ev.touches[0]) onMove(ev.touches[0].clientX);
    };
    const cleanup = () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', cleanup);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', cleanup);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', cleanup);
    window.addEventListener('touchmove', handleTouchMove);
    window.addEventListener('touchend', cleanup);
  };

  const beginEdit = (task: ComputedTask, field: string, initial: string) => {
    if (task.id === 0) return;
    if (task.isSummary && field !== 'name') return;
    if (task.mode === 'auto' && (field === 'start' || field === 'finish')) return;
    setEditingCell({ uid: task.uid, field });
    setEditValue(initial);
  };

  const commitEdit = () => {
    if (!editingCell) return;
    const { uid, field } = editingCell;
    if (field === 'duration') {
      const num = parseFloat(editValue.replace(/[^\d.]/g, ''));
      if (!Number.isNaN(num) && num >= 0) {
        onUpdateTaskField(uid, 'duration', num);
      }
    } else if (field === 'percentComplete') {
      const num = parseInt(editValue.replace(/[^\d]/g, ''), 10);
      if (!Number.isNaN(num)) {
        onUpdateTaskField(uid, 'percentComplete', Math.max(0, Math.min(100, num)));
      }
    } else if (field === 'fixedCost') {
      const num = parseFloat(editValue.replace(/[^\d.]/g, ''));
      if (!Number.isNaN(num) && num >= 0) {
        onUpdateTaskField(uid, 'fixedCost', num);
      }
    } else if (
      field === 'name' ||
      field === 'predecessors' ||
      field === 'start' ||
      field === 'finish'
    ) {
      onUpdateTaskField(uid, field, editValue.trim());
    }
    setEditingCell(null);
  };

  const { monthSegments, subSegments, nonWorkingCols } = useMemo(() => {
    const months: Array<{ label: string; x: number; width: number }> = [];
    const subs: Array<{ label: string; x: number; width: number; isWeekend?: boolean }> = [];
    const nonWork: Array<{ x: number; width: number; isHoliday: boolean; name?: string }> = [];

    let curMonthKey = '';
    let curMonthStart = 0;

    for (let i = 0; i < totalDays; i++) {
      const dateStr = addCalendarDays(timelineStart, i);
      const d = parseDate(dateStr);
      const mKey = `${d.getUTCFullYear()}-${d.getUTCMonth()}`;
      const mLabel = `${MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
      if (mKey !== curMonthKey) {
        if (curMonthKey) {
          months[months.length - 1].width = (i - curMonthStart) * dayWidth;
        }
        curMonthKey = mKey;
        curMonthStart = i;
        months.push({ label: mLabel, x: i * dayWidth, width: dayWidth });
      } else if (i === totalDays - 1) {
        months[months.length - 1].width = (i - curMonthStart + 1) * dayWidth;
      }

      const ex = settings.exceptions.find((e) => {
        if (e.isWorking) return false;
        const s = e.startDate || e.date || '';
        const f = e.finishDate || e.startDate || e.date || '';
        return s && dateStr >= s && dateStr <= f;
      });
      const working = isWorkingDay(dateStr, settings);
      if (!working) {
        nonWork.push({
          x: i * dayWidth,
          width: dayWidth,
          isHoliday: !!ex,
          name: ex?.name,
        });
      }

      if (dayWidth >= 16) {
        const dayNames = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
        const label =
          dayWidth >= 28 ? `${dayNames[d.getUTCDay()]} ${d.getUTCDate()}` : `${d.getUTCDate()}`;
        subs.push({
          label,
          x: i * dayWidth,
          width: dayWidth,
          isWeekend: !working,
        });
      } else if (d.getUTCDay() === 1 || i === 0) {
        const wEnd = Math.min(totalDays, i + (7 - ((d.getUTCDay() + 6) % 7)));
        const span = Math.max(1, wEnd - i);
        subs.push({
          label: `${d.getUTCDate()} ${MONTHS_SHORT[d.getUTCMonth()]}`,
          x: i * dayWidth,
          width: span * dayWidth,
        });
      }
    }

    return { monthSegments: months, subSegments: subs, nonWorkingCols: nonWork };
  }, [timelineStart, totalDays, dayWidth, settings]);

  const dateToX = (dateStr: string) => diffCalendarDays(timelineStart, dateStr) * dayWidth;

  const rowIndexById = useMemo(() => {
    const map = new Map<number, number>();
    visibleTasks.forEach((t, i) => map.set(t.id, i));
    return map;
  }, [visibleTasks]);

  const dependencyPaths = useMemo(() => {
    if (!format.showDependencyLines) return [];
    const paths: Array<{ key: string; d: string; critical: boolean; arrowPoints: string }> = [];

    const getBar = (t: ComputedTask) => {
      const startX = dateToX(t.start);
      const endX = t.isMilestone ? startX : startX + Math.max(1, diffCalendarDays(t.start, t.finish) + 1) * dayWidth;
      return { startX, endX };
    };

    visibleTasks.forEach((succ, succRow) => {
      if (succ.id === 0 || succ.isSummary) return;
      const succBar = getBar(succ);
      const succY = succRow * ROW_HEIGHT + ROW_HEIGHT / 2 - (isTracking || format.showBaselineBars ? 2 : 0);

      succ.parsedPredecessors.forEach((link, li) => {
        const predRow = rowIndexById.get(link.id);
        if (predRow === undefined) return;
        const pred = visibleTasks[predRow];
        const predBar = getBar(pred);
        const predY = predRow * ROW_HEIGHT + ROW_HEIGHT / 2 - (isTracking || format.showBaselineBars ? 2 : 0);

        const isCrit = format.showCriticalTasks && pred.isCritical && succ.isCritical;
        const dir = succRow > predRow ? 1 : -1;

        let d = '';
        let arrowPoints = '';

        if (link.type === 'FS') {
          const sx = predBar.endX;
          const ex = succBar.startX;
          if (ex >= sx + 8) {
            const turnX = Math.max(sx + 8, ex - 6);
            d = `M ${sx} ${predY} L ${turnX} ${predY} L ${turnX} ${succY} L ${ex} ${succY}`;
            arrowPoints = `${ex},${succY} ${ex - 5},${succY - 3.5} ${ex - 5},${succY + 3.5}`;
          } else {
            const midY = predY + dir * (ROW_HEIGHT / 2);
            const dropX = sx + 8;
            const entryX = ex - 8;
            d = `M ${sx} ${predY} L ${dropX} ${predY} L ${dropX} ${midY} L ${entryX} ${midY} L ${entryX} ${succY} L ${ex} ${succY}`;
            arrowPoints = `${ex},${succY} ${ex - 5},${succY - 3.5} ${ex - 5},${succY + 3.5}`;
          }
        } else if (link.type === 'SS') {
          const sx = predBar.startX;
          const ex = succBar.startX;
          const leftX = Math.min(sx, ex) - 10;
          d = `M ${sx} ${predY} L ${leftX} ${predY} L ${leftX} ${succY} L ${ex} ${succY}`;
          arrowPoints = `${ex},${succY} ${ex - 5},${succY - 3.5} ${ex - 5},${succY + 3.5}`;
        } else if (link.type === 'FF') {
          const sx = predBar.endX;
          const ex = succBar.endX;
          const rightX = Math.max(sx, ex) + 10;
          d = `M ${sx} ${predY} L ${rightX} ${predY} L ${rightX} ${succY} L ${ex} ${succY}`;
          arrowPoints = `${ex},${succY} ${ex + 5},${succY - 3.5} ${ex + 5},${succY + 3.5}`;
        } else {
          const sx = predBar.startX;
          const ex = succBar.endX;
          const leftX = sx - 8;
          const midY = predY + dir * (ROW_HEIGHT / 2);
          const rightX = ex + 8;
          d = `M ${sx} ${predY} L ${leftX} ${predY} L ${leftX} ${midY} L ${rightX} ${midY} L ${rightX} ${succY} L ${ex} ${succY}`;
          arrowPoints = `${ex},${succY} ${ex + 5},${succY - 3.5} ${ex + 5},${succY + 3.5}`;
        }

        paths.push({
          key: `${pred.id}-${succ.id}-${li}-${link.type}`,
          d,
          critical: isCrit,
          arrowPoints,
        });
      });
    });

    return paths;
  }, [visibleTasks, rowIndexById, dayWidth, timelineStart, format.showDependencyLines, format.showCriticalTasks, format.showBaselineBars, isTracking]);

  const statusDateX = settings.statusDate ? dateToX(settings.statusDate) : null;
  const startDateX = dateToX(settings.startDate);
  const showTablePane = mobilePane !== 'gantt';
  const showGanttPane = mobilePane !== 'table';
  const hasBaselineShown = isTracking || format.showBaselineBars;

  const formatVarDays = (val: number | null) => {
    if (val === null) return <span className="text-[#8A8886]">—</span>;
    if (val > 0) return <span className="text-[#C4314B] font-semibold">+{val}d</span>;
    if (val < 0) return <span className="text-[#107C41] font-semibold">{val}d</span>;
    return <span className="text-[#605E5C]">0d</span>;
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white overflow-hidden">
      {/* Compact Table & Mobile Pane Switcher Strip */}
      <div className="flex items-center justify-between px-2.5 py-1 bg-[#FAF9F8] border-b border-[#E1DFDD] shrink-0 gap-2 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-semibold text-[#107C41] whitespace-nowrap">
            {isTracking ? 'Tracking Gantt' : 'Gantt Chart'}
          </span>
          {/* Quick Table Switcher: Entry | Tracking | Cost */}
          <div className="flex items-center bg-[#EDEBE9] p-0.5 rounded-[3px]">
            {(['entry', 'tracking', 'cost'] as TableType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTableType(t)}
                className={`px-2 py-0.5 text-[10px] font-medium rounded-[2px] cursor-pointer capitalize whitespace-nowrap ${
                  tableType === t ? 'bg-white text-[#107C41] shadow-sm font-semibold' : 'text-[#605E5C] hover:text-[#201F1E]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-[#605E5C] hidden lg:inline truncate">
            {selectedUids.length > 0
              ? `${selectedUids.length} selected · Double-click row for Task Info`
              : 'Double-click any row for full Task Information'}
          </span>
        </div>

        {/* Mobile pane switcher */}
        <div className="flex items-center bg-[#EDEBE9] p-0.5 rounded-[3px] shrink-0">
          <button
            type="button"
            onClick={() => setMobilePane('table')}
            className={`flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded-[2px] cursor-pointer whitespace-nowrap ${
              mobilePane === 'table' ? 'bg-white text-[#107C41] shadow-sm' : 'text-[#605E5C]'
            }`}
          >
            <Table2 className="w-3 h-3" />
            <span>Table</span>
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('split')}
            className={`flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded-[2px] cursor-pointer whitespace-nowrap ${
              mobilePane === 'split' ? 'bg-white text-[#107C41] shadow-sm' : 'text-[#605E5C]'
            }`}
          >
            <Columns2 className="w-3 h-3" />
            <span>Split</span>
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('gantt')}
            className={`flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded-[2px] cursor-pointer whitespace-nowrap ${
              mobilePane === 'gantt' ? 'bg-white text-[#107C41] shadow-sm' : 'text-[#605E5C]'
            }`}
          >
            <GanttChartSquare className="w-3 h-3" />
            <span>Gantt</span>
          </button>
        </div>
      </div>

      {/* Main Split Container */}
      <div ref={containerRef} className="flex-1 flex min-h-0 overflow-hidden relative bg-white">
        {/* LEFT PANE: ENTRY / TRACKING / COST TABLE */}
        {showTablePane && (
          <div
            className="flex flex-col min-h-0 bg-white overflow-hidden"
            style={{
              width: showGanttPane ? `${splitPct}%` : '100%',
            }}
          >
            <div
              ref={leftBodyRef}
              onScroll={handleLeftScroll}
              className="flex-1 overflow-auto touch-scroll relative"
            >
              <table className="border-collapse table-fixed w-max min-w-full text-[12px]">
                <thead className="sticky top-0 z-20 bg-[#F3F2F1] text-[#323130]">
                  <tr style={{ height: HEADER_HEIGHT }}>
                    <th className="w-[30px] border-b border-r border-[#E1DFDD] px-1 text-center font-medium text-[10px]">
                      Sel
                    </th>
                    <th className="w-[36px] border-b border-r border-[#E1DFDD] px-1 text-center font-semibold text-[11px]">
                      ID
                    </th>
                    <th className="w-[44px] border-b border-r border-[#E1DFDD] px-1 text-center font-semibold text-[10px] leading-tight">
                      Task Mode
                    </th>
                    <th className="w-[235px] border-b border-r border-[#E1DFDD] px-2 text-left font-semibold text-[11px]">
                      Task Name
                    </th>

                    {tableType === 'entry' && (
                      <>
                        <th className="w-[62px] border-b border-r border-[#E1DFDD] px-1.5 text-right font-semibold text-[11px]">
                          Duration
                        </th>
                        <th className="w-[82px] border-b border-r border-[#E1DFDD] px-1.5 text-left font-semibold text-[11px]">
                          Start
                        </th>
                        <th className="w-[82px] border-b border-r border-[#E1DFDD] px-1.5 text-left font-semibold text-[11px]">
                          Finish
                        </th>
                        <th className="w-[96px] border-b border-r border-[#E1DFDD] px-1.5 text-left font-semibold text-[11px]">
                          Predecessors
                        </th>
                        <th className="w-[152px] border-b border-r border-[#E1DFDD] px-1.5 text-left font-semibold text-[11px]">
                          Resource Names
                        </th>
                        <th className="w-[56px] border-b border-r border-[#E1DFDD] px-1.5 text-right font-semibold text-[11px]">
                          % Done
                        </th>
                        <th className="w-[62px] border-b border-r border-[#E1DFDD] px-1.5 text-right font-semibold text-[10px] leading-tight" title="Total Slack / Float">
                          Total Float
                        </th>
                        <th className="w-[94px] border-b border-r border-[#E1DFDD] px-1.5 text-right font-semibold text-[11px]">
                          Total Cost
                        </th>
                      </>
                    )}

                    {tableType === 'tracking' && (
                      <>
                        <th className="w-[80px] border-b border-r border-[#E1DFDD] px-1.5 text-left font-semibold text-[10px] leading-tight bg-[#EBF3FC]">
                          Baseline Start
                        </th>
                        <th className="w-[80px] border-b border-r border-[#E1DFDD] px-1.5 text-left font-semibold text-[10px] leading-tight bg-[#EBF3FC]">
                          Baseline Finish
                        </th>
                        <th className="w-[80px] border-b border-r border-[#E1DFDD] px-1.5 text-left font-semibold text-[10px] leading-tight">
                          Actual Start
                        </th>
                        <th className="w-[80px] border-b border-r border-[#E1DFDD] px-1.5 text-left font-semibold text-[10px] leading-tight">
                          Actual Finish
                        </th>
                        <th className="w-[68px] border-b border-r border-[#E1DFDD] px-1.5 text-right font-semibold text-[10px] leading-tight bg-[#FFF6F2]">
                          Start Var.
                        </th>
                        <th className="w-[68px] border-b border-r border-[#E1DFDD] px-1.5 text-right font-semibold text-[10px] leading-tight bg-[#FFF6F2]">
                          Finish Var.
                        </th>
                        <th className="w-[58px] border-b border-r border-[#E1DFDD] px-1.5 text-right font-semibold text-[10px] leading-tight">
                          % Done
                        </th>
                        <th className="w-[74px] border-b border-r border-[#E1DFDD] px-1.5 text-right font-semibold text-[10px] leading-tight">
                          Rem. Dur.
                        </th>
                      </>
                    )}

                    {tableType === 'cost' && (
                      <>
                        <th className="w-[92px] border-b border-r border-[#E1DFDD] px-1.5 text-right font-semibold text-[11px]">
                          Fixed Cost
                        </th>
                        <th className="w-[96px] border-b border-r border-[#E1DFDD] px-1.5 text-right font-semibold text-[11px]">
                          Total Cost
                        </th>
                        <th className="w-[96px] border-b border-r border-[#E1DFDD] px-1.5 text-right font-semibold text-[10px] leading-tight bg-[#EBF3FC]">
                          Baseline Cost
                        </th>
                        <th className="w-[88px] border-b border-r border-[#E1DFDD] px-1.5 text-right font-semibold text-[11px] bg-[#FFF6F2]">
                          Variance
                        </th>
                        <th className="w-[92px] border-b border-r border-[#E1DFDD] px-1.5 text-right font-semibold text-[10px] leading-tight">
                          Actual Cost
                        </th>
                        <th className="w-[96px] border-b border-r border-[#E1DFDD] px-1.5 text-right font-semibold text-[10px] leading-tight">
                          Rem. Cost
                        </th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {visibleTasks.map((task) => {
                    const isSelected = selectedUids.includes(task.uid);
                    const isProjSummary = task.id === 0;
                    const isDelayed = (isTracking || tableType === 'tracking') && task.isDelayed && !isProjSummary;
                    const isCritHighlight = format.showCriticalTasks && task.isCritical && !task.isSummary;
                    const indentPx = isProjSummary ? 0 : (task.outlineLevel - 1) * 14;

                    return (
                      <tr
                        key={task.uid}
                        style={{ height: ROW_HEIGHT }}
                        onClick={(e) => {
                          if (isProjSummary) return;
                          onSelectTask(task.uid, e.ctrlKey || e.metaKey || e.shiftKey);
                        }}
                        onDoubleClick={() => {
                          if (!isProjSummary) onOpenTaskInfo(task.uid);
                        }}
                        className={`transition-colors ${
                          isSelected
                            ? 'bg-[#E6F4EA]'
                            : isProjSummary
                            ? 'bg-[#F3F2F1] font-semibold'
                            : task.isSummary
                            ? 'bg-[#FAF9F8] hover:bg-[#DCE6F1]/55'
                            : 'bg-white hover:bg-[#DCE6F1]/45'
                        }`}
                      >
                        {/* Select Checkbox */}
                        <td
                          className="border-b border-r border-[#E6E6E6] text-center align-middle"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!isProjSummary) onToggleSelectUid(task.uid);
                          }}
                        >
                          {!isProjSummary && (
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => {}}
                              className="w-3.5 h-3.5 accent-[#107C41] cursor-pointer align-middle"
                              aria-label={`Select task ${task.id}`}
                            />
                          )}
                        </td>

                        {/* ID */}
                        <td className="border-b border-r border-[#E6E6E6] text-center font-mono text-[11px] text-[#605E5C] bg-[#FAF9F8] tabular-nums">
                          {task.id}
                        </td>

                        {/* Task Mode */}
                        <td
                          className="border-b border-r border-[#E6E6E6] text-center cursor-pointer"
                          title={
                            task.isSummary
                              ? 'Summary (Auto Rolled-Up)'
                              : task.mode === 'auto'
                              ? 'Auto Scheduled (click to toggle)'
                              : 'Manually Scheduled (click to toggle)'
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!isProjSummary && !task.isSummary) {
                              onUpdateTaskField(
                                task.uid,
                                'mode',
                                task.mode === 'auto' ? 'manual' : 'auto'
                              );
                            }
                          }}
                        >
                          <div className="flex items-center justify-center">
                            {task.mode === 'auto' || task.isSummary ? (
                              <Clock className="w-3.5 h-3.5 text-[#107C41]" />
                            ) : (
                              <Pin className="w-3.5 h-3.5 text-[#0078D4]" />
                            )}
                          </div>
                        </td>

                        {/* Task Name */}
                        <td
                          className="border-b border-r border-[#E6E6E6] px-1.5 overflow-hidden"
                          onClick={(e) => {
                            if (editingCell?.uid === task.uid && editingCell.field === 'name') {
                              e.stopPropagation();
                            }
                          }}
                        >
                          {editingCell?.uid === task.uid && editingCell.field === 'name' ? (
                            <input
                              type="text"
                              autoFocus
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              onBlur={commitEdit}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitEdit();
                                if (e.key === 'Escape') setEditingCell(null);
                              }}
                              className="w-full h-[26px] px-1 text-[12px] border border-[#107C41] bg-white rounded-[2px] outline-none"
                            />
                          ) : (
                            <div
                              className="flex items-center gap-1 min-w-0"
                              style={{ paddingLeft: indentPx }}
                            >
                              {task.isSummary ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (!isProjSummary) onToggleCollapse(task.uid);
                                  }}
                                  className="p-0.5 rounded hover:bg-[#E1DFDD] shrink-0 cursor-pointer"
                                  aria-label={task.collapsed ? 'Expand summary' : 'Collapse summary'}
                                >
                                  {task.collapsed ? (
                                    <ChevronRight className="w-3.5 h-3.5 text-[#323130]" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5 text-[#323130]" />
                                  )}
                                </button>
                              ) : task.isMilestone ? (
                                <Diamond className="w-3 h-3 text-[#201F1E] fill-[#201F1E] shrink-0 mx-0.5" />
                              ) : (
                                <span className="w-3.5 shrink-0" />
                              )}
                              <span
                                title={`${task.name}${task.notes ? ` — ${task.notes}` : ''}`}
                                className={`truncate text-[12px] ${
                                  task.isSummary || isProjSummary
                                    ? 'font-bold text-[#201F1E]'
                                    : isCritHighlight
                                    ? 'font-semibold text-[#C4314B]'
                                    : isDelayed
                                    ? 'text-[#A4262C] font-medium'
                                    : 'text-[#201F1E]'
                                }`}
                              >
                                {task.name}
                              </span>
                            </div>
                          )}
                        </td>

                        {/* ENTRY TABLE COLUMNS */}
                        {tableType === 'entry' && (
                          <>
                            <td
                              className="border-b border-r border-[#E6E6E6] px-1.5 text-right font-mono text-[11px] tabular-nums cursor-pointer"
                              onClick={(e) => {
                                if (!isProjSummary && !task.isSummary) {
                                  e.stopPropagation();
                                  beginEdit(task, 'duration', String(task.duration));
                                }
                              }}
                            >
                              {editingCell?.uid === task.uid && editingCell.field === 'duration' ? (
                                <input
                                  type="text"
                                  autoFocus
                                  value={editValue}
                                  onChange={(e) => setEditValue(e.target.value)}
                                  onBlur={commitEdit}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') commitEdit();
                                    if (e.key === 'Escape') setEditingCell(null);
                                  }}
                                  className="w-full h-[26px] px-1 text-right font-mono text-[11px] border border-[#107C41] bg-white rounded-[2px] outline-none"
                                />
                              ) : (
                                <span className={task.isSummary ? 'font-semibold' : ''}>
                                  {formatDuration(task.duration)}
                                </span>
                              )}
                            </td>

                            <td
                              className="border-b border-r border-[#E6E6E6] px-1.5 font-mono text-[11px] tabular-nums text-[#323130]"
                              onClick={(e) => {
                                if (!isProjSummary && !task.isSummary && task.mode === 'manual') {
                                  e.stopPropagation();
                                  beginEdit(task, 'start', task.start);
                                }
                              }}
                            >
                              {editingCell?.uid === task.uid && editingCell.field === 'start' ? (
                                <input
                                  type="date"
                                  autoFocus
                                  value={editValue}
                                  onChange={(e) => setEditValue(e.target.value)}
                                  onBlur={commitEdit}
                                  className="w-full h-[26px] text-[10px] border border-[#107C41] bg-white rounded-[2px] outline-none"
                                />
                              ) : (
                                formatDateShort(task.start)
                              )}
                            </td>

                            <td
                              className="border-b border-r border-[#E6E6E6] px-1.5 font-mono text-[11px] tabular-nums text-[#323130]"
                              onClick={(e) => {
                                if (!isProjSummary && !task.isSummary && task.mode === 'manual') {
                                  e.stopPropagation();
                                  beginEdit(task, 'finish', task.finish);
                                }
                              }}
                            >
                              {editingCell?.uid === task.uid && editingCell.field === 'finish' ? (
                                <input
                                  type="date"
                                  autoFocus
                                  value={editValue}
                                  onChange={(e) => setEditValue(e.target.value)}
                                  onBlur={commitEdit}
                                  className="w-full h-[26px] text-[10px] border border-[#107C41] bg-white rounded-[2px] outline-none"
                                />
                              ) : (
                                <span className={task.isDelayed ? 'text-[#C4314B] font-semibold' : ''}>
                                  {formatDateShort(task.finish)}
                                </span>
                              )}
                            </td>

                            <td
                              className="border-b border-r border-[#E6E6E6] px-1.5 font-mono text-[11px] text-[#323130] truncate cursor-pointer"
                              title={task.predecessors || 'Click to add (e.g. 2FS+2d, 3SS)'}
                              onClick={(e) => {
                                if (!isProjSummary && !task.isSummary) {
                                  e.stopPropagation();
                                  beginEdit(task, 'predecessors', task.predecessors);
                                }
                              }}
                            >
                              {editingCell?.uid === task.uid && editingCell.field === 'predecessors' ? (
                                <input
                                  type="text"
                                  autoFocus
                                  placeholder="2FS+2d"
                                  value={editValue}
                                  onChange={(e) => setEditValue(e.target.value)}
                                  onBlur={commitEdit}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') commitEdit();
                                    if (e.key === 'Escape') setEditingCell(null);
                                  }}
                                  className="w-full h-[26px] px-1 font-mono text-[11px] border border-[#107C41] bg-white rounded-[2px] outline-none"
                                />
                              ) : (
                                <span className={task.hasCircularError ? 'text-[#C4314B] font-semibold' : ''}>
                                  {task.predecessors}
                                </span>
                              )}
                            </td>

                            <td
                              className="border-b border-r border-[#E6E6E6] px-1.5 text-[11px] text-[#323130] truncate cursor-pointer"
                              title={task.resourceNames || 'Click to assign resources'}
                              onClick={(e) => {
                                if (!isProjSummary && !task.isSummary) {
                                  e.stopPropagation();
                                  onOpenAssignResources(task.uid);
                                }
                              }}
                            >
                              {task.resourceNames}
                            </td>

                            <td
                              className="border-b border-r border-[#E6E6E6] px-1.5 text-right font-mono text-[11px] tabular-nums cursor-pointer"
                              onClick={(e) => {
                                if (!isProjSummary && !task.isSummary) {
                                  e.stopPropagation();
                                  beginEdit(task, 'percentComplete', String(task.percentComplete));
                                }
                              }}
                            >
                              {editingCell?.uid === task.uid && editingCell.field === 'percentComplete' ? (
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  autoFocus
                                  value={editValue}
                                  onChange={(e) => setEditValue(e.target.value)}
                                  onBlur={commitEdit}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') commitEdit();
                                    if (e.key === 'Escape') setEditingCell(null);
                                  }}
                                  className="w-full h-[26px] px-1 text-right font-mono text-[11px] border border-[#107C41] bg-white rounded-[2px] outline-none"
                                />
                              ) : (
                                <span className={task.percentComplete === 100 ? 'text-[#107C41] font-semibold' : ''}>
                                  {task.percentComplete}%
                                </span>
                              )}
                            </td>

                            <td className="border-b border-r border-[#E6E6E6] px-1.5 text-right font-mono text-[11px] tabular-nums">
                              {isProjSummary ? (
                                <span className="text-[#8A8886]">—</span>
                              ) : task.totalSlack <= 0 ? (
                                <span className="text-[#C4314B] font-semibold">0d</span>
                              ) : (
                                <span className="text-[#605E5C]">{task.totalSlack}d</span>
                              )}
                            </td>

                            <td className="border-b border-r border-[#E6E6E6] px-1.5 text-right font-mono text-[11px] tabular-nums text-[#201F1E]">
                              {formatCurrencyINR(task.cost)}
                            </td>
                          </>
                        )}

                        {/* TRACKING TABLE COLUMNS */}
                        {tableType === 'tracking' && (
                          <>
                            <td className="border-b border-r border-[#E6E6E6] px-1.5 font-mono text-[11px] tabular-nums text-[#605E5C] bg-[#F6FAFE]">
                              {formatDateShort(task.baselineStart)}
                            </td>
                            <td className="border-b border-r border-[#E6E6E6] px-1.5 font-mono text-[11px] tabular-nums text-[#605E5C] bg-[#F6FAFE]">
                              {formatDateShort(task.baselineFinish)}
                            </td>
                            <td className="border-b border-r border-[#E6E6E6] px-1.5 font-mono text-[11px] tabular-nums text-[#323130]">
                              {task.actualStartResolved ? formatDateShort(task.actualStartResolved) : 'NA'}
                            </td>
                            <td className="border-b border-r border-[#E6E6E6] px-1.5 font-mono text-[11px] tabular-nums text-[#323130]">
                              {task.actualFinishResolved ? formatDateShort(task.actualFinishResolved) : 'NA'}
                            </td>
                            <td className="border-b border-r border-[#E6E6E6] px-1.5 text-right font-mono text-[11px] tabular-nums bg-[#FFFBF9]">
                              {formatVarDays(task.startVarianceDays)}
                            </td>
                            <td className="border-b border-r border-[#E6E6E6] px-1.5 text-right font-mono text-[11px] tabular-nums bg-[#FFFBF9]">
                              {formatVarDays(task.varianceDays)}
                            </td>
                            <td
                              className="border-b border-r border-[#E6E6E6] px-1.5 text-right font-mono text-[11px] tabular-nums cursor-pointer"
                              onClick={(e) => {
                                if (!isProjSummary && !task.isSummary) {
                                  e.stopPropagation();
                                  beginEdit(task, 'percentComplete', String(task.percentComplete));
                                }
                              }}
                            >
                              {editingCell?.uid === task.uid && editingCell.field === 'percentComplete' ? (
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  autoFocus
                                  value={editValue}
                                  onChange={(e) => setEditValue(e.target.value)}
                                  onBlur={commitEdit}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') commitEdit();
                                    if (e.key === 'Escape') setEditingCell(null);
                                  }}
                                  className="w-full h-[26px] px-1 text-right font-mono text-[11px] border border-[#107C41] bg-white rounded-[2px] outline-none"
                                />
                              ) : (
                                <span className={task.percentComplete === 100 ? 'text-[#107C41] font-semibold' : ''}>
                                  {task.percentComplete}%
                                </span>
                              )}
                            </td>
                            <td className="border-b border-r border-[#E6E6E6] px-1.5 text-right font-mono text-[11px] tabular-nums text-[#323130]">
                              {formatDuration(task.remainingDuration)}
                            </td>
                          </>
                        )}

                        {/* COST TABLE COLUMNS */}
                        {tableType === 'cost' && (
                          <>
                            <td
                              className="border-b border-r border-[#E6E6E6] px-1.5 text-right font-mono text-[11px] tabular-nums cursor-pointer"
                              onClick={(e) => {
                                if (!isProjSummary && !task.isSummary) {
                                  e.stopPropagation();
                                  beginEdit(task, 'fixedCost', String(task.fixedCost ?? 0));
                                }
                              }}
                            >
                              {editingCell?.uid === task.uid && editingCell.field === 'fixedCost' ? (
                                <input
                                  type="number"
                                  min={0}
                                  autoFocus
                                  value={editValue}
                                  onChange={(e) => setEditValue(e.target.value)}
                                  onBlur={commitEdit}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') commitEdit();
                                    if (e.key === 'Escape') setEditingCell(null);
                                  }}
                                  className="w-full h-[26px] px-1 text-right font-mono text-[11px] border border-[#107C41] bg-white rounded-[2px] outline-none"
                                />
                              ) : (
                                formatCurrencyINR(task.fixedCostResolved)
                              )}
                            </td>
                            <td className="border-b border-r border-[#E6E6E6] px-1.5 text-right font-mono text-[11px] tabular-nums font-medium">
                              {formatCurrencyINR(task.cost)}
                            </td>
                            <td className="border-b border-r border-[#E6E6E6] px-1.5 text-right font-mono text-[11px] tabular-nums text-[#605E5C] bg-[#F6FAFE]">
                              {task.baselineCost !== undefined ? formatCurrencyINR(task.baselineCost) : '—'}
                            </td>
                            <td className="border-b border-r border-[#E6E6E6] px-1.5 text-right font-mono text-[11px] tabular-nums bg-[#FFFBF9]">
                              {task.costVariance === null ? (
                                <span className="text-[#8A8886]">—</span>
                              ) : task.costVariance > 0 ? (
                                <span className="text-[#C4314B] font-semibold">
                                  +{formatCurrencyINR(task.costVariance)}
                                </span>
                              ) : task.costVariance < 0 ? (
                                <span className="text-[#107C41] font-semibold">
                                  -{formatCurrencyINR(Math.abs(task.costVariance))}
                                </span>
                              ) : (
                                <span className="text-[#605E5C]">₹0</span>
                              )}
                            </td>
                            <td className="border-b border-r border-[#E6E6E6] px-1.5 text-right font-mono text-[11px] tabular-nums text-[#107C41]">
                              {formatCurrencyINR(task.actualCost)}
                            </td>
                            <td className="border-b border-r border-[#E6E6E6] px-1.5 text-right font-mono text-[11px] tabular-nums text-[#323130]">
                              {formatCurrencyINR(task.remainingCost)}
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Draggable Split Divider */}
        {showTablePane && showGanttPane && (
          <div
            onMouseDown={startResize}
            onTouchStart={startResize}
            role="separator"
            aria-orientation="vertical"
            title="Drag to resize Table / Gantt split"
            className="w-[6px] shrink-0 bg-[#E1DFDD] hover:bg-[#107C41]/50 active:bg-[#107C41] cursor-col-resize flex items-center justify-center z-20 transition-colors"
          >
            <div className="w-[2px] h-8 bg-[#A19F9D] rounded-full" />
          </div>
        )}

        {/* RIGHT PANE: INTERACTIVE GANTT CHART */}
        {showGanttPane && (
          <div
            className="flex flex-col min-h-0 bg-white overflow-hidden"
            style={{
              width: showTablePane ? `calc(${100 - splitPct}% - 6px)` : '100%',
            }}
          >
            <div
              ref={rightHeaderRef}
              className="overflow-hidden border-b border-[#E1DFDD] bg-[#F3F2F1] shrink-0 relative"
              style={{ height: HEADER_HEIGHT }}
            >
              <div style={{ width: chartWidth, height: HEADER_HEIGHT }} className="relative">
                <div className="h-[24px] relative border-b border-[#E1DFDD]">
                  {monthSegments.map((m, i) => (
                    <div
                      key={`${m.label}-${i}`}
                      style={{ left: m.x, width: m.width }}
                      className="absolute top-0 bottom-0 border-r border-[#E1DFDD] px-1.5 flex items-center text-[11px] font-semibold text-[#323130] whitespace-nowrap overflow-hidden"
                    >
                      {m.label}
                    </div>
                  ))}
                </div>
                <div className="h-[24px] relative">
                  {subSegments.map((s, i) => (
                    <div
                      key={`sub-${i}`}
                      style={{ left: s.x, width: s.width }}
                      className={`absolute top-0 bottom-0 border-r border-[#E6E6E6] flex items-center justify-center text-[10px] font-mono tabular-nums whitespace-nowrap overflow-hidden ${
                        s.isWeekend ? 'bg-[#E6E3E0] text-[#8A8886]' : 'text-[#605E5C]'
                      }`}
                    >
                      {s.label}
                    </div>
                  ))}
                </div>
                {statusDateX !== null && statusDateX >= 0 && statusDateX <= chartWidth && (
                  <div
                    style={{ left: statusDateX }}
                    className="absolute bottom-0 w-px h-2 bg-[#C4314B]"
                    title={`Status Date: ${formatDateShort(settings.statusDate)}`}
                  />
                )}
              </div>
            </div>

            <div
              ref={rightBodyRef}
              onScroll={handleRightScroll}
              className="flex-1 overflow-auto touch-scroll relative bg-white"
            >
              <div style={{ width: chartWidth, height: Math.max(chartHeight, 240) }} className="relative">
                {nonWorkingCols.map((nw, i) => (
                  <div
                    key={`nw-${i}`}
                    title={nw.isHoliday ? `Holiday: ${nw.name}` : 'Non-working day'}
                    style={{ left: nw.x, width: nw.width, height: Math.max(chartHeight, 240) }}
                    className={`absolute top-0 pointer-events-none ${
                      nw.isHoliday ? 'bg-[#FCE8E6]/75' : 'bg-[#F3F2F1]/90'
                    }`}
                  />
                ))}

                {startDateX >= 0 && (
                  <div
                    style={{ left: startDateX, height: Math.max(chartHeight, 240) }}
                    className="absolute top-0 border-l border-dashed border-[#107C41]/50 pointer-events-none z-10"
                    title={`Project Start: ${formatDateShort(settings.startDate)}`}
                  />
                )}

                {statusDateX !== null && statusDateX >= 0 && (
                  <div
                    style={{ left: statusDateX, height: Math.max(chartHeight, 240) }}
                    className="absolute top-0 border-l border-[#C4314B] pointer-events-none z-10"
                    title={`Status Date: ${formatDateShort(settings.statusDate)}`}
                  />
                )}

                {visibleTasks.map((task, rowIdx) => {
                  const isSelected = selectedUids.includes(task.uid);
                  const isProjSummary = task.id === 0;
                  const topY = rowIdx * ROW_HEIGHT;

                  const startX = dateToX(task.start);
                  const spanDays = Math.max(1, diffCalendarDays(task.start, task.finish) + 1);
                  const barW = task.isMilestone ? 0 : Math.max(6, spanDays * dayWidth);

                  const hasBL = hasBaselineShown && !!task.baselineStart && !!task.baselineFinish;
                  const blStartX = hasBL ? dateToX(task.baselineStart!) : 0;
                  const blSpanDays = hasBL
                    ? Math.max(1, diffCalendarDays(task.baselineStart!, task.baselineFinish!) + 1)
                    : 0;
                  const blW = hasBL ? Math.max(6, blSpanDays * dayWidth) : 0;

                  const showTaskSlack =
                    format.showSlack && !task.isSummary && task.totalSlack > 0 && task.lateFinish > task.finish;
                  const slackEndX = showTaskSlack ? dateToX(task.lateFinish) + dayWidth : 0;

                  const isCritical = format.showCriticalTasks && task.isCritical && !task.isSummary;
                  const isDelayedTracking = isTracking && task.isDelayed && !task.isSummary;

                  const barBg = isCritical
                    ? '#C4314B'
                    : isDelayedTracking
                    ? '#D83B01'
                    : '#2B7DE9';
                  const progressBg = isCritical
                    ? '#7F1D2E'
                    : isDelayedTracking
                    ? '#8E2500'
                    : '#133D75';

                  const deadlineX = task.deadlineDate ? dateToX(task.deadlineDate) + dayWidth : null;

                  return (
                    <div
                      key={task.uid}
                      style={{ top: topY, height: ROW_HEIGHT, width: chartWidth }}
                      onClick={(e) => {
                        if (!isProjSummary) onSelectTask(task.uid, e.ctrlKey || e.metaKey || e.shiftKey);
                      }}
                      onDoubleClick={() => {
                        if (!isProjSummary) onOpenTaskInfo(task.uid);
                      }}
                      className={`absolute left-0 border-b border-[#E6E6E6] transition-colors ${
                        isSelected ? 'bg-[#E6F4EA]/65' : ''
                      }`}
                    >
                      {showTaskSlack && (
                        <div
                          style={{
                            left: startX + barW,
                            width: Math.max(0, slackEndX - (startX + barW)),
                            top: ROW_HEIGHT / 2 - 1,
                          }}
                          title={`Total Float / Slack: ${task.totalSlack}d`}
                          className="absolute h-[2px] border-t-2 border-dotted border-[#2B7DE9] pointer-events-none"
                        />
                      )}

                      {/* MS Project Deadline Arrow Marker */}
                      {deadlineX !== null && (
                        <div
                          style={{ left: deadlineX - 5, top: 8 }}
                          title={`Deadline: ${formatDateShort(task.deadlineDate)}${task.isPastDeadline ? ' (MISSED)' : ''}`}
                          className="absolute pointer-events-none z-10"
                        >
                          <svg width="10" height="16" viewBox="0 0 10 16">
                            <path
                              d="M 5 1 L 5 11 M 1 7 L 5 13 L 9 7"
                              fill="none"
                              stroke={task.isPastDeadline ? '#C4314B' : '#107C41'}
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </div>
                      )}

                      {task.isSummary ? (
                        <>
                          <div
                            style={{ left: startX, width: barW, top: hasBL ? 7 : 11 }}
                            title={`${task.name}: ${formatDateShort(task.start)} → ${formatDateShort(task.finish)} (${task.percentComplete}%)`}
                            className="absolute h-[8px] cursor-pointer"
                          >
                            <div
                              className={`w-full h-[6px] relative ${
                                isProjSummary ? 'bg-[#605E5C]' : 'bg-[#201F1E]'
                              }`}
                            >
                              {task.percentComplete > 0 && (
                                <div
                                  style={{ width: `${task.percentComplete}%` }}
                                  className="h-full bg-[#107C41]"
                                />
                              )}
                              <div
                                className="absolute left-0 top-[6px] w-0 h-0 border-t-[5px] border-r-[5px] border-r-transparent"
                                style={{ borderTopColor: isProjSummary ? '#605E5C' : '#201F1E' }}
                              />
                              <div
                                className="absolute right-0 top-[6px] w-0 h-0 border-t-[5px] border-l-[5px] border-l-transparent"
                                style={{ borderTopColor: isProjSummary ? '#605E5C' : '#201F1E' }}
                              />
                            </div>
                          </div>
                          {hasBL && (
                            <div
                              style={{ left: blStartX, width: blW, top: 22 }}
                              title={`Baseline: ${formatDateShort(task.baselineStart)} → ${formatDateShort(task.baselineFinish)}`}
                              className="absolute h-[5px] bg-[#8A8886]/80 rounded-[1px]"
                            />
                          )}
                        </>
                      ) : task.isMilestone ? (
                        <>
                          {hasBL && (
                            <div
                              style={{ left: blStartX - 5, top: 19 }}
                              title={`Baseline Milestone: ${formatDateShort(task.baselineStart)}`}
                              className="absolute w-[10px] h-[10px] rotate-45 border-2 border-[#8A8886] bg-white"
                            />
                          )}
                          <div
                            style={{
                              left: startX - 6,
                              top: hasBL ? 7 : 12,
                              backgroundColor: isCritical ? '#C4314B' : isDelayedTracking ? '#D83B01' : '#201F1E',
                            }}
                            title={`${task.name} (${formatDateShort(task.start)})`}
                            className="absolute w-[12px] h-[12px] rotate-45 cursor-pointer shadow-xs"
                          />
                          <div
                            style={{ left: startX + 12, top: 9 }}
                            className="absolute text-[10px] font-medium text-[#323130] whitespace-nowrap pointer-events-none"
                          >
                            {formatDateShort(task.start)}
                          </div>
                        </>
                      ) : (
                        <>
                          <div
                            style={{
                              left: startX,
                              width: barW,
                              top: hasBL ? 6 : 9,
                              height: hasBL ? 13 : 18,
                              backgroundColor: barBg,
                            }}
                            title={`${task.name} · ${formatDuration(task.duration)} · ${formatDateShort(task.start)} to ${formatDateShort(task.finish)} · ${task.percentComplete}% Complete · Float: ${task.totalSlack}d`}
                            className="absolute rounded-[2px] overflow-hidden cursor-pointer shadow-[0_1px_1px_rgba(0,0,0,0.12)]"
                          >
                            {task.percentComplete > 0 && (
                              <div
                                style={{
                                  width: `${task.percentComplete}%`,
                                  backgroundColor: progressBg,
                                  height: '44%',
                                  top: '28%',
                                }}
                                className="absolute left-0"
                              />
                            )}
                          </div>
                          {hasBL && (
                            <div
                              style={{ left: blStartX, width: blW, top: 22, height: 6 }}
                              title={`Baseline: ${formatDateShort(task.baselineStart)} → ${formatDateShort(task.baselineFinish)} (${formatDuration(task.baselineDuration ?? 0)})`}
                              className="absolute bg-[#8A8886]/85 rounded-[1px]"
                            />
                          )}
                          <div
                            style={{
                              left: (showTaskSlack ? slackEndX : startX + barW) + 6,
                              top: hasBL ? 5 : 10,
                            }}
                            className="absolute text-[10px] text-[#484644] whitespace-nowrap pointer-events-none"
                          >
                            {isTracking
                              ? `${task.percentComplete}%${task.varianceDays && task.varianceDays > 0 ? ` (+${task.varianceDays}d)` : ''}`
                              : task.resourceNames}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}

                {format.showDependencyLines && dependencyPaths.length > 0 && (
                  <svg
                    width={chartWidth}
                    height={Math.max(chartHeight, 240)}
                    className="absolute top-0 left-0 pointer-events-none z-10"
                  >
                    {dependencyPaths.map((p) => (
                      <g key={p.key}>
                        <path
                          d={p.d}
                          fill="none"
                          stroke={p.critical ? '#C4314B' : '#605E5C'}
                          strokeWidth={p.critical ? 1.4 : 1}
                          strokeLinejoin="round"
                        />
                        <polygon points={p.arrowPoints} fill={p.critical ? '#C4314B' : '#605E5C'} />
                      </g>
                    ))}
                  </svg>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
