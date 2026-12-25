import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Trash2, UserX } from 'lucide-react';
import {
  AccrueAt,
  CalendarType,
  ComputedTask,
  OverallocationIssue,
  ProjectSettings,
  Resource,
  ResourceType,
} from '../types/project';
import { formatCurrencyINR } from '../engine/scheduler';

interface ResourceSheetViewProps {
  resources: Resource[];
  tasks: ComputedTask[];
  settings: ProjectSettings;
  overallocations: OverallocationIssue[];
  onAddResource: (res: Omit<Resource, 'id'>) => void;
  onUpdateResource: (id: number, patch: Partial<Resource>) => void;
  onDeleteResource: (id: number) => void;
  onOpenLeveling: () => void;
}

function makeInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');
}

export function ResourceSheetView({
  resources,
  tasks,
  settings,
  overallocations,
  onAddResource,
  onUpdateResource,
  onDeleteResource,
  onOpenLeveling,
}: ResourceSheetViewProps) {
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<ResourceType>('Work');
  const [newGroup, setNewGroup] = useState('');
  const [newRate, setNewRate] = useState('200');
  const [newMaxUnits, setNewMaxUnits] = useState('100');

  const hoursPerDay = settings.calendar === 'twentyFour' ? 24 : settings.hoursPerDay || 8;

  const statsByRes = useMemo(() => {
    const map = new Map<number, { cost: number; workHours: number; taskCount: number }>();
    resources.forEach((r) => map.set(r.id, { cost: 0, workHours: 0, taskCount: 0 }));

    tasks.forEach((t) => {
      if (t.isSummary) return;
      t.assignments.forEach((a) => {
        const res = resources.find((r) => r.id === a.resourceId);
        if (!res) return;
        const entry = map.get(res.id)!;
        entry.taskCount += 1;
        if (res.type === 'Work') {
          const hrs = (t.isMilestone ? 0 : t.duration) * hoursPerDay * (a.units / 100);
          entry.workHours += hrs;
          entry.cost += hrs * res.stdRate + (res.costPerUse || 0);
        } else if (res.type === 'Material') {
          entry.cost += a.units * res.stdRate + (res.costPerUse || 0);
        } else {
          entry.cost += a.units;
        }
      });
    });
    return map;
  }, [resources, tasks, hoursPerDay]);

  const overMap = useMemo(() => {
    const m = new Map<number, OverallocationIssue>();
    overallocations.forEach((o) => m.set(o.resourceId, o));
    return m;
  }, [overallocations]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const rateNum = newType === 'Cost' ? 0 : Math.max(0, Number(newRate) || 0);
    onAddResource({
      name: newName.trim(),
      type: newType,
      materialLabel: newType === 'Material' ? 'unit' : '',
      initials: makeInitials(newName),
      group: newGroup.trim() || (newType === 'Material' ? 'Materials' : newType === 'Cost' ? 'Logistics' : 'Field Crew'),
      maxUnits: newType === 'Work' ? Math.max(10, Number(newMaxUnits) || 100) : 100,
      stdRate: rateNum,
      ovtRate: newType === 'Work' ? Math.round(rateNum * 1.5) : 0,
      costPerUse: 0,
      accrueAt: newType === 'Material' ? 'Start' : 'Prorated',
      baseCalendar: settings.calendar,
      unitLabel: newType === 'Work' ? 'hr' : newType === 'Material' ? 'unit' : 'entry',
    });
    setNewName('');
    setNewGroup('');
    setNewRate('200');
    setNewMaxUnits('100');
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white overflow-hidden">
      <div className="px-3 py-2 bg-[#FAF9F8] border-b border-[#E1DFDD] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 text-[12px]">
          <span className="font-semibold text-[#107C41]">Resource Sheet</span>
          <span aria-hidden="true" className="text-[#A19F9D]">·</span>
          <span className="text-[#605E5C]">
            {resources.length} resources · INR (₹)
          </span>
        </div>
        {overallocations.length > 0 && (
          <button
            type="button"
            onClick={onOpenLeveling}
            className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-[#A4262C] bg-[#FDE7E9] hover:bg-[#FBD0D3] rounded-[3px] cursor-pointer"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{overallocations.length} Overallocated — Leveling Check</span>
          </button>
        )}
      </div>

      {/* Add Resource Form */}
      <form
        onSubmit={handleAdd}
        className="px-3 py-2 bg-[#F3F2F1] border-b border-[#E1DFDD] flex flex-wrap items-end gap-2 shrink-0"
      >
        <div className="flex flex-col gap-0.5 flex-1 min-w-[140px]">
          <label className="text-[10px] font-medium text-[#605E5C]">Resource Name</label>
          <input
            type="text"
            placeholder="e.g. OFC Splicer, Cable Tray"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="h-[30px] px-2 text-[12px] bg-white border border-[#D2D0CE] rounded-[2px] outline-none focus:border-[#107C41]"
          />
        </div>
        <div className="flex flex-col gap-0.5 w-[92px]">
          <label className="text-[10px] font-medium text-[#605E5C]">Type</label>
          <select
            value={newType}
            onChange={(e) => setNewType(e.target.value as ResourceType)}
            className="h-[30px] px-1.5 text-[12px] bg-white border border-[#D2D0CE] rounded-[2px] outline-none focus:border-[#107C41]"
          >
            <option value="Work">Work</option>
            <option value="Material">Material</option>
            <option value="Cost">Cost</option>
          </select>
        </div>
        <div className="flex flex-col gap-0.5 w-[110px]">
          <label className="text-[10px] font-medium text-[#605E5C]">Group</label>
          <input
            type="text"
            placeholder="Field Crew"
            value={newGroup}
            onChange={(e) => setNewGroup(e.target.value)}
            className="h-[30px] px-2 text-[12px] bg-white border border-[#D2D0CE] rounded-[2px] outline-none focus:border-[#107C41]"
          />
        </div>
        <div className="flex flex-col gap-0.5 w-[84px]">
          <label className="text-[10px] font-medium text-[#605E5C]">Max %</label>
          <input
            type="number"
            min={10}
            step={50}
            disabled={newType !== 'Work'}
            value={newMaxUnits}
            onChange={(e) => setNewMaxUnits(e.target.value)}
            className="h-[30px] px-2 text-[12px] font-mono bg-white border border-[#D2D0CE] rounded-[2px] outline-none focus:border-[#107C41] disabled:bg-[#EDEBE9]"
          />
        </div>
        <div className="flex flex-col gap-0.5 w-[104px]">
          <label className="text-[10px] font-medium text-[#605E5C]">
            {newType === 'Work' ? 'Std. ₹/hr' : newType === 'Material' ? 'Std. ₹/u' : 'Direct ₹'}
          </label>
          <input
            type="number"
            min={0}
            disabled={newType === 'Cost'}
            value={newRate}
            onChange={(e) => setNewRate(e.target.value)}
            className="h-[30px] px-2 text-[12px] font-mono bg-white border border-[#D2D0CE] rounded-[2px] outline-none focus:border-[#107C41] disabled:bg-[#EDEBE9]"
          />
        </div>
        <button
          type="submit"
          className="h-[30px] px-3 bg-[#107C41] hover:bg-[#0B5C2F] text-white text-[12px] font-medium rounded-[2px] flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add</span>
        </button>
      </form>

      {/* Full MS Project Resource Sheet Grid */}
      <div className="flex-1 overflow-auto touch-scroll">
        <table className="border-collapse table-fixed w-max min-w-full text-[12px]">
          <thead className="sticky top-0 z-10 bg-[#F3F2F1] text-[#323130]">
            <tr className="h-[40px]">
              <th className="w-[38px] border-b border-r border-[#E1DFDD] px-1 text-center font-semibold text-[11px]">
                ID
              </th>
              <th className="w-[34px] border-b border-r border-[#E1DFDD] px-1 text-center font-semibold text-[10px]" title="Overallocation Indicator">
                i
              </th>
              <th className="w-[185px] border-b border-r border-[#E1DFDD] px-2 text-left font-semibold text-[11px]">
                Resource Name
              </th>
              <th className="w-[82px] border-b border-r border-[#E1DFDD] px-2 text-left font-semibold text-[11px]">
                Type
              </th>
              <th className="w-[88px] border-b border-r border-[#E1DFDD] px-2 text-left font-semibold text-[10px] leading-tight">
                Material Label
              </th>
              <th className="w-[62px] border-b border-r border-[#E1DFDD] px-1.5 text-center font-semibold text-[11px]">
                Initials
              </th>
              <th className="w-[110px] border-b border-r border-[#E1DFDD] px-2 text-left font-semibold text-[11px]">
                Group
              </th>
              <th className="w-[82px] border-b border-r border-[#E1DFDD] px-2 text-right font-semibold text-[10px] leading-tight">
                Max. Units
              </th>
              <th className="w-[106px] border-b border-r border-[#E1DFDD] px-2 text-right font-semibold text-[11px]">
                Std. Rate
              </th>
              <th className="w-[98px] border-b border-r border-[#E1DFDD] px-2 text-right font-semibold text-[11px]">
                Ovt. Rate
              </th>
              <th className="w-[88px] border-b border-r border-[#E1DFDD] px-2 text-right font-semibold text-[11px]">
                Cost/Use
              </th>
              <th className="w-[92px] border-b border-r border-[#E1DFDD] px-2 text-left font-semibold text-[11px]">
                Accrue At
              </th>
              <th className="w-[118px] border-b border-r border-[#E1DFDD] px-2 text-left font-semibold text-[10px] leading-tight">
                Base Calendar
              </th>
              <th className="w-[102px] border-b border-r border-[#E1DFDD] px-2 text-right font-semibold text-[11px]">
                Total Cost
              </th>
              <th className="w-[44px] border-b border-r border-[#E1DFDD] px-1 text-center font-semibold text-[11px]">
                Del
              </th>
            </tr>
          </thead>
          <tbody>
            {resources.map((res) => {
              const st = statsByRes.get(res.id) || { cost: 0, workHours: 0, taskCount: 0 };
              const over = overMap.get(res.id);
              return (
                <tr
                  key={res.id}
                  className={`h-[36px] transition-colors ${
                    over ? 'bg-[#FFF4F4] hover:bg-[#FDECEC]' : 'hover:bg-[#E6F4EA]/50'
                  }`}
                >
                  <td className="border-b border-r border-[#E6E6E6] text-center font-mono text-[11px] text-[#605E5C] bg-[#FAF9F8] tabular-nums">
                    {res.id}
                  </td>

                  {/* Red Person Warning Indicator */}
                  <td className="border-b border-r border-[#E6E6E6] text-center">
                    {over ? (
                      <button
                        type="button"
                        onClick={onOpenLeveling}
                        title={`Overallocated! Peak ${over.peakUnits}% vs Max ${over.maxUnits}% on ${over.date}. Click for Leveling Check.`}
                        className="inline-flex items-center justify-center p-0.5 text-[#C4314B] cursor-pointer"
                      >
                        <UserX className="w-4 h-4" />
                      </button>
                    ) : (
                      <span title="Allocation OK" className="inline-flex items-center justify-center text-[#107C41]/70">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </td>

                  {/* Resource Name */}
                  <td className="border-b border-r border-[#E6E6E6] px-1.5">
                    <input
                      type="text"
                      value={res.name}
                      onChange={(e) => onUpdateResource(res.id, { name: e.target.value })}
                      className={`w-full bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-[#107C41] px-1 py-0.5 rounded-[2px] ${
                        over ? 'text-[#C4314B] font-semibold' : ''
                      }`}
                    />
                  </td>

                  {/* Type */}
                  <td className="border-b border-r border-[#E6E6E6] px-1">
                    <select
                      value={res.type}
                      onChange={(e) => onUpdateResource(res.id, { type: e.target.value as ResourceType })}
                      className="w-full bg-transparent outline-none text-[12px] cursor-pointer"
                    >
                      <option value="Work">Work</option>
                      <option value="Material">Material</option>
                      <option value="Cost">Cost</option>
                    </select>
                  </td>

                  {/* Material Label */}
                  <td className="border-b border-r border-[#E6E6E6] px-1.5">
                    {res.type === 'Material' ? (
                      <input
                        type="text"
                        value={res.materialLabel ?? res.unitLabel ?? ''}
                        onChange={(e) =>
                          onUpdateResource(res.id, { materialLabel: e.target.value, unitLabel: e.target.value })
                        }
                        placeholder="drum, mtr"
                        className="w-full bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-[#107C41] px-1 rounded-[2px] text-[11px]"
                      />
                    ) : (
                      <span className="text-[#A19F9D] px-1">—</span>
                    )}
                  </td>

                  {/* Initials */}
                  <td className="border-b border-r border-[#E6E6E6] px-1">
                    <input
                      type="text"
                      maxLength={4}
                      value={res.initials ?? makeInitials(res.name)}
                      onChange={(e) => onUpdateResource(res.id, { initials: e.target.value.toUpperCase() })}
                      className="w-full text-center font-mono text-[11px] bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-[#107C41] rounded-[2px]"
                    />
                  </td>

                  {/* Group */}
                  <td className="border-b border-r border-[#E6E6E6] px-1.5">
                    <input
                      type="text"
                      value={res.group ?? ''}
                      onChange={(e) => onUpdateResource(res.id, { group: e.target.value })}
                      placeholder="—"
                      className="w-full bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-[#107C41] px-1 rounded-[2px] text-[11px]"
                    />
                  </td>

                  {/* Max. Units */}
                  <td className="border-b border-r border-[#E6E6E6] px-1.5 text-right font-mono text-[11px] tabular-nums">
                    {res.type === 'Work' ? (
                      <div className="flex items-center justify-end gap-0.5">
                        <input
                          type="number"
                          min={10}
                          step={50}
                          value={res.maxUnits}
                          onChange={(e) =>
                            onUpdateResource(res.id, { maxUnits: Math.max(10, Number(e.target.value) || 100) })
                          }
                          className={`w-[48px] text-right bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-[#107C41] px-0.5 rounded-[2px] ${
                            over ? 'text-[#C4314B] font-semibold' : ''
                          }`}
                        />
                        <span className="text-[#605E5C]">%</span>
                      </div>
                    ) : (
                      <span className="text-[#A19F9D]">—</span>
                    )}
                  </td>

                  {/* Std. Rate */}
                  <td className="border-b border-r border-[#E6E6E6] px-1.5 text-right font-mono text-[11px] tabular-nums">
                    {res.type === 'Cost' ? (
                      <span className="text-[#8A8886]">Direct ₹</span>
                    ) : (
                      <div className="flex items-center justify-end gap-0.5">
                        <span className="text-[#605E5C]">₹</span>
                        <input
                          type="number"
                          min={0}
                          value={res.stdRate}
                          onChange={(e) =>
                            onUpdateResource(res.id, { stdRate: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="w-[54px] text-right bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-[#107C41] px-0.5 rounded-[2px]"
                        />
                        <span className="text-[#8A8886] text-[10px]">
                          /{res.type === 'Work' ? 'h' : 'u'}
                        </span>
                      </div>
                    )}
                  </td>

                  {/* Ovt. Rate */}
                  <td className="border-b border-r border-[#E6E6E6] px-1.5 text-right font-mono text-[11px] tabular-nums">
                    {res.type === 'Work' ? (
                      <div className="flex items-center justify-end gap-0.5">
                        <span className="text-[#605E5C]">₹</span>
                        <input
                          type="number"
                          min={0}
                          value={res.ovtRate ?? Math.round(res.stdRate * 1.5)}
                          onChange={(e) =>
                            onUpdateResource(res.id, { ovtRate: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="w-[48px] text-right bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-[#107C41] px-0.5 rounded-[2px]"
                        />
                        <span className="text-[#8A8886] text-[10px]">/h</span>
                      </div>
                    ) : (
                      <span className="text-[#A19F9D]">—</span>
                    )}
                  </td>

                  {/* Cost/Use */}
                  <td className="border-b border-r border-[#E6E6E6] px-1.5 text-right font-mono text-[11px] tabular-nums">
                    <div className="flex items-center justify-end gap-0.5">
                      <span className="text-[#605E5C]">₹</span>
                      <input
                        type="number"
                        min={0}
                        value={res.costPerUse}
                        onChange={(e) =>
                          onUpdateResource(res.id, { costPerUse: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-[54px] text-right bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-[#107C41] px-0.5 rounded-[2px]"
                      />
                    </div>
                  </td>

                  {/* Accrue At */}
                  <td className="border-b border-r border-[#E6E6E6] px-1">
                    <select
                      value={res.accrueAt ?? 'Prorated'}
                      onChange={(e) => onUpdateResource(res.id, { accrueAt: e.target.value as AccrueAt })}
                      className="w-full bg-transparent outline-none text-[11px] cursor-pointer"
                    >
                      <option value="Start">Start</option>
                      <option value="Prorated">Prorated</option>
                      <option value="End">End</option>
                    </select>
                  </td>

                  {/* Base Calendar */}
                  <td className="border-b border-r border-[#E6E6E6] px-1">
                    {res.type === 'Work' ? (
                      <select
                        value={res.baseCalendar ?? settings.calendar}
                        onChange={(e) =>
                          onUpdateResource(res.id, { baseCalendar: e.target.value as CalendarType })
                        }
                        className="w-full bg-transparent outline-none text-[11px] cursor-pointer"
                      >
                        <option value="standard">Standard</option>
                        <option value="sixDay">6-Day Site</option>
                        <option value="twentyFour">24 Hours</option>
                      </select>
                    ) : (
                      <span className="text-[#A19F9D] px-1">—</span>
                    )}
                  </td>

                  {/* Total Cost */}
                  <td className="border-b border-r border-[#E6E6E6] px-2 text-right font-mono text-[11px] tabular-nums font-medium">
                    {formatCurrencyINR(st.cost)}
                  </td>

                  {/* Delete */}
                  <td className="border-b border-r border-[#E6E6E6] text-center">
                    <button
                      type="button"
                      onClick={() => onDeleteResource(res.id)}
                      title="Delete resource"
                      className="p-1 text-[#8A8886] hover:text-[#C4314B] rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
