import React, { useMemo, useState } from 'react';
import {
  ComputedTask,
  ProjectSettings,
  ReportSubTab,
  Resource,
} from '../types/project';
import {
  addCalendarDays,
  diffCalendarDays,
  formatCurrencyINR,
  formatDateShort,
  formatDuration,
  getCalendarLabel,
} from '../engine/scheduler';

interface ReportViewProps {
  subTab: ReportSubTab;
  setSubTab: (t: ReportSubTab) => void;
  tasks: ComputedTask[];
  projectSummary: ComputedTask;
  resources: Resource[];
  settings: ProjectSettings;
}

interface SCurvePoint {
  date: string;
  label: string;
  plannedPct: number;
  actualPct: number;
}

export function ReportView({
  subTab,
  setSubTab,
  tasks,
  projectSummary,
  resources,
  settings,
}: ReportViewProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const leaves = useMemo(() => tasks.filter((t) => !t.isSummary), [tasks]);
  const topSummaries = useMemo(
    () => tasks.filter((t) => t.isSummary && t.outlineLevel === 1),
    [tasks]
  );
  const milestones = useMemo(() => leaves.filter((t) => t.isMilestone), [leaves]);
  const criticalTasks = useMemo(() => leaves.filter((t) => t.isCritical), [leaves]);
  const delayedTasks = useMemo(() => leaves.filter((t) => t.isDelayed), [leaves]);

  const hoursPerDay = settings.calendar === 'twentyFour' ? 24 : settings.hoursPerDay || 8;

  const costByResource = useMemo(() => {
    return resources
      .map((res) => {
        let cost = 0;
        let hrs = 0;
        leaves.forEach((t) => {
          t.assignments.forEach((a) => {
            if (a.resourceId !== res.id) return;
            if (res.type === 'Work') {
              const h = (t.isMilestone ? 0 : t.duration) * hoursPerDay * (a.units / 100);
              hrs += h;
              cost += h * res.stdRate + (res.costPerUse || 0);
            } else if (res.type === 'Material') {
              cost += a.units * res.stdRate + (res.costPerUse || 0);
            } else {
              cost += a.units;
            }
          });
        });
        return { res, cost, hrs };
      })
      .sort((a, b) => b.cost - a.cost);
  }, [resources, leaves, hoursPerDay]);

  // Build Planned (Baseline) vs Actual/Forecast Cumulative S-Curve
  const sCurveData = useMemo((): { points: SCurvePoint[]; statusRatio: number } => {
    const start =
      projectSummary.baselineStart && projectSummary.baselineStart < projectSummary.start
        ? projectSummary.baselineStart
        : projectSummary.start;
    const end =
      projectSummary.baselineFinish && projectSummary.baselineFinish > projectSummary.finish
        ? projectSummary.baselineFinish
        : projectSummary.finish;

    const totalSpan = Math.max(7, diffCalendarDays(start, end));
    const steps = Math.min(18, Math.max(8, Math.ceil(totalSpan / 4)));

    const totalPlanWeight = leaves.reduce((acc, t) => acc + Math.max(1, t.baselineDuration ?? t.duration), 0) || 1;
    const totalActualWeight = leaves.reduce((acc, t) => acc + Math.max(1, t.duration), 0) || 1;

    const progressBetween = (dateStr: string, s: string, f: string): number => {
      if (dateStr < s) return 0;
      if (dateStr >= f) return 1;
      const span = Math.max(1, diffCalendarDays(s, f) + 1);
      const done = diffCalendarDays(s, dateStr) + 1;
      return Math.max(0, Math.min(1, done / span));
    };

    const points: SCurvePoint[] = [];
    for (let i = 0; i <= steps; i++) {
      const offset = Math.round((totalSpan * i) / steps);
      const dStr = addCalendarDays(start, offset);

      let plannedSum = 0;
      let actualSum = 0;

      for (const t of leaves) {
        const pw = Math.max(1, t.baselineDuration ?? t.duration);
        const ps = t.baselineStart || t.start;
        const pf = t.baselineFinish || t.finish;
        plannedSum += pw * progressBetween(dStr, ps, pf);

        const aw = Math.max(1, t.duration);
        if (dStr <= settings.statusDate) {
          // Real reported completion scaled up to date
          const taskRatio = progressBetween(dStr, t.start, t.finish);
          const reported = t.percentComplete / 100;
          actualSum += aw * Math.min(taskRatio, reported);
        } else {
          // Forecast curve after Status Date reflecting current schedule slips
          actualSum += aw * progressBetween(dStr, t.start, t.finish);
        }
      }

      points.push({
        date: dStr,
        label: formatDateShort(dStr).slice(0, 6),
        plannedPct: Math.round((plannedSum / totalPlanWeight) * 100),
        actualPct: Math.round((actualSum / totalActualWeight) * 100),
      });
    }

    const statusDiff = diffCalendarDays(start, settings.statusDate);
    const statusRatio = Math.max(0, Math.min(1, statusDiff / totalSpan));

    return { points, statusRatio };
  }, [leaves, projectSummary, settings.statusDate]);

  const maxPhaseCost = Math.max(1, ...topSummaries.map((s) => s.cost));
  const maxResCost = Math.max(1, ...costByResource.map((c) => c.cost));
  const costVariance =
    projectSummary.baselineCost !== undefined
      ? projectSummary.cost - projectSummary.baselineCost
      : null;

  // S-Curve SVG coordinates
  const svgW = 680;
  const svgH = 220;
  const padL = 38;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const toX = (i: number) =>
    padL + (sCurveData.points.length <= 1 ? 0 : (i / (sCurveData.points.length - 1)) * plotW);
  const toY = (pct: number) => padT + plotH - (Math.max(0, Math.min(100, pct)) / 100) * plotH;

  const plannedPath = sCurveData.points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(pt.plannedPct).toFixed(1)}`)
    .join(' ');
  const actualPath = sCurveData.points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(pt.actualPct).toFixed(1)}`)
    .join(' ');
  const actualAreaPath =
    sCurveData.points.length > 0
      ? `${actualPath} L ${toX(sCurveData.points.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${padL} ${(padT + plotH).toFixed(1)} Z`
      : '';
  const statusX = padL + sCurveData.statusRatio * plotW;

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#F3F2F1] overflow-hidden">
      {/* Report Sub-tab bar */}
      <div className="bg-white border-b border-[#E1DFDD] px-3 py-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
        {[
          { id: 'overview' as const, label: 'Project Overview & S-Curve' },
          { id: 'cost' as const, label: 'Cost Overview' },
          { id: 'variance' as const, label: 'Progress & Variance' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-3 py-1.5 text-[12px] rounded-[3px] whitespace-nowrap cursor-pointer transition-colors ${
              subTab === t.id
                ? 'bg-[#107C41] text-white font-semibold'
                : 'text-[#323130] hover:bg-[#EDEBE9]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Report Canvas */}
      <div className="flex-1 overflow-auto p-3 sm:p-5">
        <div className="max-w-5xl mx-auto bg-white border border-[#E1DFDD] p-4 sm:p-6 space-y-6">
          {/* Header */}
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#E6E6E6]">
            <div>
              <h1 className="text-[20px] sm:text-[22px] font-bold text-[#201F1E] tracking-tight">
                {subTab === 'overview'
                  ? 'Project Overview'
                  : subTab === 'cost'
                  ? 'Cost Overview'
                  : 'Progress & Variance'}
              </h1>
              <p className="text-[12px] text-[#605E5C] mt-0.5">
                {settings.title} · {getCalendarLabel(settings.calendar)} · Status Date {formatDateShort(settings.statusDate)}
              </p>
            </div>
            <div className="text-[12px] font-mono text-[#605E5C] tabular-nums">
              {formatDateShort(projectSummary.start)} → {formatDateShort(projectSummary.finish)}
            </div>
          </div>

          {/* Top 4 KPI Cards (Always visible on Overview, crisp MS Project style) */}
          {subTab === 'overview' && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 border-b border-[#E6E6E6] pb-5">
                <div>
                  <div className="text-[11px] text-[#605E5C] font-medium">% Complete</div>
                  <div className="text-[28px] font-bold text-[#107C41] font-mono tabular-nums leading-tight mt-0.5">
                    {projectSummary.percentComplete}%
                  </div>
                  <div className="h-1.5 bg-[#E6E6E6] rounded-full mt-2 overflow-hidden">
                    <div
                      className="h-full bg-[#107C41]"
                      style={{ width: `${projectSummary.percentComplete}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#605E5C] font-medium">Total Cost (₹)</div>
                  <div className="text-[24px] sm:text-[26px] font-bold text-[#201F1E] font-mono tabular-nums leading-tight mt-0.5">
                    {formatCurrencyINR(projectSummary.cost)}
                  </div>
                  <div className="text-[11px] text-[#605E5C] mt-1 tabular-nums">
                    {Math.round(projectSummary.workHours)} total work hrs
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#605E5C] font-medium">Baseline Variance</div>
                  <div
                    className={`text-[28px] font-bold font-mono tabular-nums leading-tight mt-0.5 ${
                      projectSummary.varianceDays === null
                        ? 'text-[#605E5C]'
                        : projectSummary.varianceDays > 0
                        ? 'text-[#C4314B]'
                        : 'text-[#107C41]'
                    }`}
                  >
                    {projectSummary.varianceDays === null
                      ? '—'
                      : projectSummary.varianceDays > 0
                      ? `+${projectSummary.varianceDays}d`
                      : `${projectSummary.varianceDays}d`}
                  </div>
                  <div className="text-[11px] text-[#605E5C] mt-1">
                    {projectSummary.baselineFinish
                      ? `vs ${formatDateShort(projectSummary.baselineFinish)}`
                      : 'No baseline set'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#605E5C] font-medium">Critical Tasks</div>
                  <div className="text-[28px] font-bold text-[#C4314B] font-mono tabular-nums leading-tight mt-0.5">
                    {criticalTasks.length}
                  </div>
                  <div className="text-[11px] text-[#605E5C] mt-1">
                    Float = 0d · {milestones.length} milestones
                  </div>
                </div>
              </div>

              {/* Planned vs Actual Progress S-Curve */}
              <div className="border-b border-[#E6E6E6] pb-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <h2 className="text-[14px] font-semibold text-[#201F1E]">
                      Planned vs. Actual Progress S-Curve
                    </h2>
                    <p className="text-[11px] text-[#605E5C]">
                      Cumulative baseline plan compared against reported actuals & forecast finish
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-[11px] font-medium">
                    <span className="flex items-center gap-1.5 text-[#605E5C]">
                      <span className="inline-block w-4 h-[2px] border-t-2 border-dashed border-[#605E5C]" />
                      <span>Planned (Baseline)</span>
                    </span>
                    <span className="flex items-center gap-1.5 text-[#107C41]">
                      <span className="inline-block w-4 h-[2.5px] bg-[#107C41]" />
                      <span>Actual / Forecast</span>
                    </span>
                    <span className="flex items-center gap-1.5 text-[#C4314B]">
                      <span className="inline-block w-0.5 h-3 bg-[#C4314B]" />
                      <span>Status Date</span>
                    </span>
                  </div>
                </div>

                <div className="w-full overflow-x-auto bg-[#FAF9F8] border border-[#E6E6E6] rounded-[2px] p-2">
                  <svg
                    viewBox={`0 0 ${svgW} ${svgH}`}
                    className="w-full min-w-[460px] h-auto select-none"
                    onMouseLeave={() => setHoverIdx(null)}
                  >
                    {/* Horizontal percentage gridlines */}
                    {[0, 25, 50, 75, 100].map((pct) => (
                      <g key={pct}>
                        <line
                          x1={padL}
                          x2={svgW - padR}
                          y1={toY(pct)}
                          y2={toY(pct)}
                          stroke="#E1DFDD"
                          strokeWidth="1"
                        />
                        <text
                          x={padL - 6}
                          y={toY(pct) + 3.5}
                          textAnchor="end"
                          fontSize="10"
                          fill="#605E5C"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {pct}%
                        </text>
                      </g>
                    ))}

                    {/* X-axis tick labels */}
                    {sCurveData.points.map((pt, i) => {
                      const show =
                        i === 0 ||
                        i === sCurveData.points.length - 1 ||
                        i % Math.max(1, Math.floor(sCurveData.points.length / 6)) === 0;
                      if (!show) return null;
                      return (
                        <text
                          key={`xl-${i}`}
                          x={toX(i)}
                          y={svgH - 12}
                          textAnchor="middle"
                          fontSize="9.5"
                          fill="#605E5C"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {pt.label}
                        </text>
                      );
                    })}

                    {/* Status date vertical line */}
                    <line
                      x1={statusX}
                      x2={statusX}
                      y1={padT}
                      y2={padT + plotH}
                      stroke="#C4314B"
                      strokeWidth="1.2"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={Math.min(svgW - 60, Math.max(padL + 4, statusX + 4))}
                      y={padT + 10}
                      fontSize="9"
                      fill="#C4314B"
                      fontWeight="600"
                    >
                      Status
                    </text>

                    {/* Actual area fill */}
                    <path d={actualAreaPath} fill="#107C41" fillOpacity="0.09" />

                    {/* Planned Baseline dashed curve */}
                    <path
                      d={plannedPath}
                      fill="none"
                      stroke="#605E5C"
                      strokeWidth="2"
                      strokeDasharray="5 4"
                    />

                    {/* Actual / Forecast solid curve */}
                    <path d={actualPath} fill="none" stroke="#107C41" strokeWidth="2.5" />

                    {/* Interactive hover targets */}
                    {sCurveData.points.map((pt, i) => (
                      <g key={`pt-${i}`}>
                        <circle
                          cx={toX(i)}
                          cy={toY(pt.plannedPct)}
                          r={hoverIdx === i ? 4 : 2.2}
                          fill="#605E5C"
                        />
                        <circle
                          cx={toX(i)}
                          cy={toY(pt.actualPct)}
                          r={hoverIdx === i ? 4.5 : 2.5}
                          fill="#107C41"
                        />
                        <rect
                          x={toX(i) - plotW / (sCurveData.points.length * 2)}
                          y={padT}
                          width={plotW / sCurveData.points.length}
                          height={plotH}
                          fill="transparent"
                          onMouseEnter={() => setHoverIdx(i)}
                        />
                      </g>
                    ))}

                    {/* Hover crosshair + tooltip box */}
                    {hoverIdx !== null && sCurveData.points[hoverIdx] && (() => {
                      const pt = sCurveData.points[hoverIdx];
                      const cx = toX(hoverIdx);
                      const boxX = cx > svgW - 150 ? cx - 128 : cx + 8;
                      return (
                        <g pointerEvents="none">
                          <line
                            x1={cx}
                            x2={cx}
                            y1={padT}
                            y2={padT + plotH}
                            stroke="#A19F9D"
                            strokeWidth="1"
                          />
                          <rect
                            x={boxX}
                            y={padT + 8}
                            width={120}
                            height={52}
                            rx="3"
                            fill="#201F1E"
                            fillOpacity="0.92"
                          />
                          <text x={boxX + 8} y={padT + 23} fontSize="9.5" fill="#FFFFFF" fontWeight="600">
                            {formatDateShort(pt.date)}
                          </text>
                          <text x={boxX + 8} y={padT + 38} fontSize="9.5" fill="#D2D0CE" fontFamily="IBM Plex Mono, monospace">
                            Plan: {pt.plannedPct}%
                          </text>
                          <text x={boxX + 8} y={padT + 52} fontSize="9.5" fill="#7CE0A6" fontFamily="IBM Plex Mono, monospace">
                            Act:  {pt.actualPct}%
                          </text>
                        </g>
                      );
                    })()}
                  </svg>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Phase Progress */}
                <div>
                  <h2 className="text-[13px] font-semibold text-[#201F1E] mb-3">
                    Phase Progress (Summary Rollup)
                  </h2>
                  <div className="space-y-3">
                    {topSummaries.map((s) => (
                      <div key={s.uid}>
                        <div className="flex items-center justify-between text-[12px] mb-1 gap-2">
                          <span className="font-medium text-[#323130] truncate">{s.name}</span>
                          <span className="font-mono text-[11px] text-[#605E5C] tabular-nums shrink-0">
                            {s.percentComplete}% · {formatDuration(s.duration)}
                          </span>
                        </div>
                        <div className="h-2 bg-[#EDEBE9] rounded-[2px] overflow-hidden">
                          <div
                            className="h-full bg-[#107C41]"
                            style={{ width: `${s.percentComplete}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Milestones Due */}
                <div>
                  <h2 className="text-[13px] font-semibold text-[#201F1E] mb-3">
                    Key Milestones
                  </h2>
                  <table className="w-full text-[12px] border-collapse">
                    <thead>
                      <tr className="border-b border-[#E1DFDD] text-[#605E5C] text-[11px]">
                        <th className="py-1.5 text-left font-medium">Milestone</th>
                        <th className="py-1.5 text-left font-medium w-[86px]">Finish</th>
                        <th className="py-1.5 text-right font-medium w-[64px]">Var.</th>
                      </tr>
                    </thead>
                    <tbody>
                      {milestones.map((m) => (
                        <tr key={m.uid} className="border-b border-[#F3F2F1]">
                          <td className="py-2 pr-2 font-medium text-[#201F1E] truncate max-w-[200px]">
                            {m.name.replace(/^Milestone:\s*/i, '')}
                          </td>
                          <td className="py-2 font-mono text-[11px] tabular-nums text-[#323130]">
                            {formatDateShort(m.finish)}
                          </td>
                          <td className="py-2 text-right font-mono text-[11px] tabular-nums">
                            {m.varianceDays === null ? (
                              '—'
                            ) : m.varianceDays > 0 ? (
                              <span className="text-[#C4314B] font-semibold">+{m.varianceDays}d</span>
                            ) : (
                              <span className="text-[#107C41]">{m.varianceDays}d</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* COST OVERVIEW */}
          {subTab === 'cost' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-[#E6E6E6] pb-5">
                <div>
                  <div className="text-[11px] text-[#605E5C] font-medium">Scheduled Total Cost</div>
                  <div className="text-[26px] font-bold text-[#201F1E] font-mono tabular-nums mt-0.5">
                    {formatCurrencyINR(projectSummary.cost)}
                  </div>
                  <div className="text-[11px] text-[#605E5C] mt-1 font-mono">
                    Fixed: {formatCurrencyINR(projectSummary.fixedCostResolved)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#605E5C] font-medium">Actual vs Remaining</div>
                  <div className="text-[22px] font-bold text-[#107C41] font-mono tabular-nums mt-0.5">
                    {formatCurrencyINR(projectSummary.actualCost)}
                  </div>
                  <div className="text-[11px] text-[#605E5C] mt-1 font-mono">
                    Rem: {formatCurrencyINR(projectSummary.remainingCost)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#605E5C] font-medium">Cost Variance vs Baseline</div>
                  <div
                    className={`text-[26px] font-bold font-mono tabular-nums mt-0.5 ${
                      costVariance === null
                        ? 'text-[#605E5C]'
                        : costVariance > 0
                        ? 'text-[#C4314B]'
                        : 'text-[#107C41]'
                    }`}
                  >
                    {costVariance === null
                      ? '—'
                      : `${costVariance > 0 ? '+' : ''}${formatCurrencyINR(costVariance)}`}
                  </div>
                  <div className="text-[11px] text-[#605E5C] mt-1 font-mono">
                    Base: {projectSummary.baselineCost !== undefined ? formatCurrencyINR(projectSummary.baselineCost) : 'Not Set'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div>
                  <h2 className="text-[13px] font-semibold text-[#201F1E] mb-3">
                    Cost by Phase (₹)
                  </h2>
                  <div className="space-y-3">
                    {topSummaries.map((s) => (
                      <div key={s.uid}>
                        <div className="flex items-center justify-between text-[12px] mb-1 gap-2">
                          <span className="truncate font-medium text-[#323130]">{s.name}</span>
                          <span className="font-mono text-[11px] tabular-nums shrink-0">
                            {formatCurrencyINR(s.cost)}
                          </span>
                        </div>
                        <div className="h-3 bg-[#EDEBE9] rounded-[2px] overflow-hidden">
                          <div
                            className="h-full bg-[#2B7DE9]"
                            style={{ width: `${(s.cost / maxPhaseCost) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h2 className="text-[13px] font-semibold text-[#201F1E] mb-3">
                    Cost by Resource (₹)
                  </h2>
                  <div className="space-y-3">
                    {costByResource.map(({ res, cost, hrs }) => (
                      <div key={res.id}>
                        <div className="flex items-center justify-between text-[12px] mb-1 gap-2">
                          <span className="font-medium text-[#323130]">
                            {res.name}{' '}
                            <span className="text-[11px] text-[#605E5C] font-normal">
                              ({res.type}
                              {res.type === 'Work' ? ` · ${Math.round(hrs)}h` : ''})
                            </span>
                          </span>
                          <span className="font-mono text-[11px] tabular-nums shrink-0">
                            {formatCurrencyINR(cost)}
                          </span>
                        </div>
                        <div className="h-3 bg-[#EDEBE9] rounded-[2px] overflow-hidden">
                          <div
                            className="h-full bg-[#107C41]"
                            style={{ width: `${(cost / maxResCost) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* PROGRESS & VARIANCE */}
          {subTab === 'variance' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-[#E6E6E6] pb-5">
                <div>
                  <div className="text-[11px] text-[#605E5C] font-medium">Baseline Finish</div>
                  <div className="text-[22px] font-bold text-[#605E5C] font-mono tabular-nums mt-0.5">
                    {projectSummary.baselineFinish
                      ? formatDateShort(projectSummary.baselineFinish)
                      : 'Not Set'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#605E5C] font-medium">Forecast Finish</div>
                  <div className="text-[22px] font-bold text-[#201F1E] font-mono tabular-nums mt-0.5">
                    {formatDateShort(projectSummary.finish)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#605E5C] font-medium">Finish Variance</div>
                  <div
                    className={`text-[22px] font-bold font-mono tabular-nums mt-0.5 ${
                      projectSummary.varianceDays === null
                        ? 'text-[#605E5C]'
                        : projectSummary.varianceDays > 0
                        ? 'text-[#C4314B]'
                        : 'text-[#107C41]'
                    }`}
                  >
                    {projectSummary.varianceDays === null
                      ? '—'
                      : projectSummary.varianceDays > 0
                      ? `+${projectSummary.varianceDays}d Delayed`
                      : projectSummary.varianceDays < 0
                      ? `${projectSummary.varianceDays}d Ahead`
                      : '0d On Time'}
                  </div>
                </div>
              </div>

              <div>
                <h2 className="text-[13px] font-semibold text-[#201F1E] mb-2">
                  Delayed Tasks vs Baseline ({delayedTasks.length})
                </h2>
                {delayedTasks.length === 0 ? (
                  <p className="text-[12px] text-[#605E5C] py-4 border border-[#E6E6E6] rounded-[3px] text-center">
                    No tasks are currently delayed relative to the saved baseline.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-[12px] border-collapse min-w-[540px]">
                      <thead>
                        <tr className="bg-[#F3F2F1] border-y border-[#E1DFDD] text-[#323130] text-[11px]">
                          <th className="py-2 px-2 text-center w-[42px]">ID</th>
                          <th className="py-2 px-2 text-left">Task Name</th>
                          <th className="py-2 px-2 text-left w-[90px]">Baseline Fin.</th>
                          <th className="py-2 px-2 text-left w-[90px]">Forecast Fin.</th>
                          <th className="py-2 px-2 text-right w-[76px]">Variance</th>
                          <th className="py-2 px-2 text-right w-[64px]">% Done</th>
                        </tr>
                      </thead>
                      <tbody>
                        {delayedTasks.map((t) => (
                          <tr key={t.uid} className="border-b border-[#E6E6E6]">
                            <td className="py-2 px-2 text-center font-mono text-[11px] text-[#605E5C]">
                              {t.id}
                            </td>
                            <td className="py-2 px-2 font-medium text-[#201F1E]">{t.name}</td>
                            <td className="py-2 px-2 font-mono text-[11px] text-[#605E5C]">
                              {formatDateShort(t.baselineFinish)}
                            </td>
                            <td className="py-2 px-2 font-mono text-[11px] text-[#C4314B] font-semibold">
                              {formatDateShort(t.finish)}
                            </td>
                            <td className="py-2 px-2 text-right font-mono text-[11px] text-[#C4314B] font-semibold">
                              +{t.varianceDays}d
                            </td>
                            <td className="py-2 px-2 text-right font-mono text-[11px] tabular-nums">
                              {t.percentComplete}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
