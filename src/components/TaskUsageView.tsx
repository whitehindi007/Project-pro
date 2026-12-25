import React, { useMemo } from 'react';
import { ComputedTask, ProjectSettings, Resource } from '../types/project';
import {
  addCalendarDays,
  diffCalendarDays,
  formatCurrencyINR,
  formatDateShort,
  isWorkingDay,
} from '../engine/scheduler';

interface TaskUsageViewProps {
  tasks: ComputedTask[];
  resources: Resource[];
  settings: ProjectSettings;
}

export function TaskUsageView({ tasks, resources, settings }: TaskUsageViewProps) {
  const resourceMap = useMemo(() => {
    const m = new Map<number, Resource>();
    resources.forEach((r) => m.set(r.id, r));
    return m;
  }, [resources]);

  const hoursPerDay = settings.calendar === 'twentyFour' ? 24 : settings.hoursPerDay || 8;

  // Build weekly buckets across project span
  const weeks = useMemo(() => {
    const leaves = tasks.filter((t) => !t.isSummary);
    if (leaves.length === 0) return [];
    let minD = settings.startDate;
    let maxD = settings.startDate;
    leaves.forEach((t) => {
      if (t.start < minD) minD = t.start;
      if (t.finish > maxD) maxD = t.finish;
    });
    const list: Array<{ label: string; start: string; end: string }> = [];
    let cursor = minD;
    let guard = 0;
    while (cursor <= maxD && guard < 40) {
      const end = addCalendarDays(cursor, 6);
      list.push({
        label: formatDateShort(cursor).slice(0, 6),
        start: cursor,
        end,
      });
      cursor = addCalendarDays(cursor, 7);
      guard++;
    }
    return list;
  }, [tasks, settings.startDate]);

  const calcTaskWeekHours = (task: ComputedTask, weekStart: string, weekEnd: string, unitsPct: number) => {
    if (task.isMilestone) return 0;
    const overlapStart = task.start > weekStart ? task.start : weekStart;
    const overlapEnd = task.finish < weekEnd ? task.finish : weekEnd;
    if (overlapStart > overlapEnd) return 0;
    const span = diffCalendarDays(overlapStart, overlapEnd) + 1;
    let workDays = 0;
    for (let i = 0; i < span; i++) {
      if (isWorkingDay(addCalendarDays(overlapStart, i), settings)) workDays++;
    }
    return workDays * hoursPerDay * (unitsPct / 100);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white overflow-hidden">
      <div className="px-3 py-2 bg-[#FAF9F8] border-b border-[#E1DFDD] flex items-center gap-2 text-[12px] shrink-0">
        <span className="font-semibold text-[#107C41]">Task Usage</span>
        <span aria-hidden="true" className="text-[#A19F9D]">·</span>
        <span className="text-[#605E5C]">
          Weekly work-hour distribution & assignment costs
        </span>
      </div>

      <div className="flex-1 overflow-auto touch-scroll">
        <table className="border-collapse table-fixed w-max min-w-full text-[12px]">
          <thead className="sticky top-0 z-10 bg-[#F3F2F1] text-[#323130]">
            <tr className="h-[40px]">
              <th className="w-[42px] border-b border-r border-[#D2D0CE] px-1 text-center font-semibold text-[11px]">
                ID
              </th>
              <th className="w-[260px] border-b border-r border-[#D2D0CE] px-2 text-left font-semibold text-[11px]">
                Task / Assigned Resource
              </th>
              <th className="w-[82px] border-b border-r border-[#D2D0CE] px-2 text-right font-semibold text-[11px]">
                Work (hrs)
              </th>
              <th className="w-[96px] border-b border-r border-[#D2D0CE] px-2 text-right font-semibold text-[11px]">
                Cost (₹)
              </th>
              <th className="w-[74px] border-b border-r border-[#D2D0CE] px-2 text-right font-semibold text-[11px]">
                Baseline
              </th>
              {weeks.map((w, i) => (
                <th
                  key={`wk-${i}`}
                  className="w-[68px] border-b border-r border-[#D2D0CE] px-1 text-center font-mono text-[10px] font-semibold"
                >
                  {w.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tasks.map((task) => {
              const indent = (task.outlineLevel - 1) * 14;
              const taskWorkUnitsSum = task.assignments.reduce((acc, a) => {
                const res = resourceMap.get(a.resourceId);
                return res?.type === 'Work' ? acc + a.units : acc;
              }, 0);

              return (
                <React.Fragment key={task.uid}>
                  <tr
                    className={`h-[32px] ${
                      task.isSummary ? 'bg-[#F3F2F1] font-semibold' : 'bg-[#FAF9F8]/60 font-medium'
                    }`}
                  >
                    <td className="border-b border-r border-[#E1DFDD] text-center font-mono text-[11px] text-[#605E5C] tabular-nums">
                      {task.id}
                    </td>
                    <td className="border-b border-r border-[#E1DFDD] px-2 truncate" style={{ paddingLeft: 8 + indent }}>
                      {task.name}
                    </td>
                    <td className="border-b border-r border-[#E1DFDD] px-2 text-right font-mono text-[11px] tabular-nums">
                      {task.workHours > 0 ? `${Math.round(task.workHours)}h` : '—'}
                    </td>
                    <td className="border-b border-r border-[#E1DFDD] px-2 text-right font-mono text-[11px] tabular-nums">
                      {formatCurrencyINR(task.cost)}
                    </td>
                    <td className="border-b border-r border-[#E1DFDD] px-2 text-right font-mono text-[10px] tabular-nums text-[#605E5C]">
                      {task.baselineCost !== undefined ? formatCurrencyINR(task.baselineCost) : '—'}
                    </td>
                    {weeks.map((w, wi) => {
                      const hrs = task.isSummary ? 0 : calcTaskWeekHours(task, w.start, w.end, taskWorkUnitsSum);
                      return (
                        <td
                          key={`tw-${wi}`}
                          className="border-b border-r border-[#E1DFDD] px-1 text-right font-mono text-[10px] tabular-nums text-[#323130]"
                        >
                          {hrs > 0 ? `${Math.round(hrs)}h` : ''}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Child Assignment Rows */}
                  {!task.isSummary &&
                    task.assignments.map((asn) => {
                      const res = resourceMap.get(asn.resourceId);
                      if (!res) return null;
                      const resHrs =
                        res.type === 'Work'
                          ? (task.isMilestone ? 0 : task.duration) * hoursPerDay * (asn.units / 100)
                          : 0;
                      const resCost =
                        res.type === 'Work'
                          ? resHrs * res.stdRate + (res.costPerUse || 0)
                          : res.type === 'Material'
                          ? asn.units * res.stdRate + (res.costPerUse || 0)
                          : asn.units;

                      return (
                        <tr key={`${task.uid}-${res.id}`} className="h-[28px] bg-white hover:bg-[#F5F9F6]">
                          <td className="border-b border-r border-[#E1DFDD]" />
                          <td
                            className="border-b border-r border-[#E1DFDD] px-2 text-[11px] text-[#605E5C] truncate italic"
                            style={{ paddingLeft: 26 + indent }}
                          >
                            {res.name}{' '}
                            <span className="not-italic font-mono text-[10px]">
                              ({res.type === 'Work' ? `${asn.units}%` : res.type === 'Material' ? `${asn.units} ${res.unitLabel || 'u'}` : 'Cost'})
                            </span>
                          </td>
                          <td className="border-b border-r border-[#E1DFDD] px-2 text-right font-mono text-[10px] tabular-nums text-[#605E5C]">
                            {res.type === 'Work' ? `${Math.round(resHrs)}h` : '—'}
                          </td>
                          <td className="border-b border-r border-[#E1DFDD] px-2 text-right font-mono text-[10px] tabular-nums text-[#605E5C]">
                            {formatCurrencyINR(resCost)}
                          </td>
                          <td className="border-b border-r border-[#E1DFDD]" />
                          {weeks.map((w, wi) => {
                            const hrs = res.type === 'Work' ? calcTaskWeekHours(task, w.start, w.end, asn.units) : 0;
                            return (
                              <td
                                key={`aw-${wi}`}
                                className="border-b border-r border-[#E1DFDD] px-1 text-right font-mono text-[10px] tabular-nums text-[#107C41]"
                              >
                                {hrs > 0 ? `${Math.round(hrs)}h` : ''}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
