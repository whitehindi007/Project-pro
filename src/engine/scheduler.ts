import {
  CalendarType,
  ComputedTask,
  LinkType,
  OverallocationIssue,
  PredecessorLink,
  ProjectSettings,
  Resource,
  TaskData,
} from '../types/project';

// ---------- Date Helpers (UTC-safe YYYY-MM-DD) ----------

export function parseDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

export function formatDateISO(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDateShort(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = parseDate(dateStr);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = String(d.getUTCDate()).padStart(2, '0');
  const mon = months[d.getUTCMonth()];
  const yr = String(d.getUTCFullYear()).slice(-2);
  return `${day}-${mon}-${yr}`;
}

export function formatCurrencyINR(amount: number): string {
  const rounded = Math.round(amount);
  return '₹' + rounded.toLocaleString('en-IN');
}

export function addCalendarDays(dateStr: string, days: number): string {
  const d = parseDate(dateStr);
  d.setUTCDate(d.getUTCDate() + days);
  return formatDateISO(d);
}

export function diffCalendarDays(startStr: string, endStr: string): number {
  const s = parseDate(startStr).getTime();
  const e = parseDate(endStr).getTime();
  return Math.round((e - s) / 86400000);
}

export function minDate(a: string, b: string): string {
  return a <= b ? a : b;
}

export function maxDate(a: string, b: string): string {
  return a >= b ? a : b;
}

// ---------- Calendar Helpers ----------

export function getCalendarLabel(cal: CalendarType): string {
  switch (cal) {
    case 'standard':
      return 'Standard (8h Mon–Fri)';
    case 'sixDay':
      return '6-Day Construction Site (Mon–Sat)';
    case 'twentyFour':
      return '24 Hours (All 7 Days)';
  }
}

export function isWorkingDay(dateStr: string, settings: ProjectSettings): boolean {
  const exception = settings.exceptions.find((ex) => {
    const start = ex.startDate || ex.date || '';
    const finish = ex.finishDate || ex.startDate || ex.date || '';
    return start && dateStr >= start && dateStr <= finish;
  });
  if (exception) {
    return exception.isWorking;
  }
  const day = parseDate(dateStr).getUTCDay(); // 0=Sun, 6=Sat
  if (settings.calendar === 'twentyFour') return true;
  if (settings.calendar === 'sixDay') return day !== 0; // Mon-Sat
  return day !== 0 && day !== 6; // Standard Mon-Fri
}

export function ensureWorkingDay(dateStr: string, settings: ProjectSettings, direction: 1 | -1 = 1): string {
  let curr = dateStr;
  let guard = 0;
  while (!isWorkingDay(curr, settings) && guard < 365) {
    curr = addCalendarDays(curr, direction);
    guard++;
  }
  return curr;
}

export function addWorkingDays(dateStr: string, workingDays: number, settings: ProjectSettings): string {
  if (workingDays === 0) return dateStr;
  const step = workingDays > 0 ? 1 : -1;
  let remaining = Math.abs(workingDays);
  let curr = dateStr;
  let guard = 0;
  while (remaining > 0 && guard < 1500) {
    curr = addCalendarDays(curr, step);
    if (isWorkingDay(curr, settings)) {
      remaining--;
    }
    guard++;
  }
  return curr;
}

/**
 * Given a start date and a duration in working days (inclusive), returns the finish date.
 * - duration 0 (milestone): finish = start
 * - duration 1: finish = start (on working day)
 * - duration 5: 5 working days inclusive
 */
export function finishFromStartAndDuration(
  startStr: string,
  duration: number,
  settings: ProjectSettings
): string {
  const validStart = ensureWorkingDay(startStr, settings, 1);
  if (duration <= 0) return validStart;
  return addWorkingDays(validStart, Math.max(1, Math.round(duration)) - 1, settings);
}

/**
 * Given a finish date and a duration in working days (inclusive), returns the start date.
 */
export function startFromFinishAndDuration(
  finishStr: string,
  duration: number,
  settings: ProjectSettings
): string {
  const validFinish = ensureWorkingDay(finishStr, settings, -1);
  if (duration <= 0) return validFinish;
  return addWorkingDays(validFinish, -(Math.max(1, Math.round(duration)) - 1), settings);
}

/**
 * Counts signed working days from startStr to endStr.
 * - If start == end, returns 0 for offset-style calls or use inclusive=true for duration.
 */
export function workingDaysBetween(
  startStr: string,
  endStr: string,
  settings: ProjectSettings,
  inclusive = false
): number {
  if (startStr === endStr) {
    if (!inclusive) return 0;
    return isWorkingDay(startStr, settings) ? 1 : 0;
  }
  if (startStr < endStr) {
    let count = 0;
    let curr = inclusive ? startStr : addCalendarDays(startStr, 1);
    let guard = 0;
    while (curr <= endStr && guard < 2000) {
      if (isWorkingDay(curr, settings)) count++;
      curr = addCalendarDays(curr, 1);
      guard++;
    }
    return count;
  } else {
    // Negative delta (endStr < startStr)
    let count = 0;
    let curr = addCalendarDays(startStr, -1);
    let guard = 0;
    while (curr >= endStr && guard < 2000) {
      if (isWorkingDay(curr, settings)) count--;
      curr = addCalendarDays(curr, -1);
      guard++;
    }
    return count;
  }
}

// ---------- Predecessor Parsing & Formatting ----------

export function parsePredecessors(raw: string): PredecessorLink[] {
  if (!raw || !raw.trim()) return [];
  const tokens = raw.split(/[;,]+/).map((t) => t.trim()).filter(Boolean);
  const links: PredecessorLink[] = [];
  const regex = /^(\d+)\s*(FS|SS|FF|SF)?\s*(?:([+-])\s*(\d+)\s*d?)?$/i;

  for (const token of tokens) {
    const match = token.match(regex);
    if (!match) continue;
    const id = parseInt(match[1], 10);
    const type = ((match[2] || 'FS').toUpperCase()) as LinkType;
    const sign = match[3] === '-' ? -1 : 1;
    const lagVal = match[4] ? parseInt(match[4], 10) : 0;
    links.push({
      id,
      type,
      lagDays: sign * lagVal,
    });
  }
  return links;
}

export function formatPredecessors(links: PredecessorLink[]): string {
  return links
    .map((l) => {
      const typeStr = l.type === 'FS' && l.lagDays === 0 ? '' : l.type;
      const lagStr =
        l.lagDays === 0 ? '' : l.lagDays > 0 ? `+${l.lagDays}d` : `${l.lagDays}d`;
      return `${l.id}${typeStr}${lagStr}`;
    })
    .join(', ');
}

export function formatDuration(days: number): string {
  const rounded = Math.round(days * 10) / 10;
  return `${rounded}d`;
}

// ---------- WBS & Hierarchy ----------

export function renumberTasksAndWBS(tasks: TaskData[]): TaskData[] {
  const oldIdToNewId = new Map<number, number>();
  tasks.forEach((t, idx) => {
    oldIdToNewId.set(t.id, idx + 1);
  });

  const counters: number[] = [];
  return tasks.map((t, idx) => {
    const newId = idx + 1;
    const level = Math.max(1, t.outlineLevel);
    while (counters.length < level) counters.push(0);
    counters.length = level;
    counters[level - 1] += 1;
    const wbs = counters.join('.');

    // Remap predecessor IDs if tasks shifted positions
    const parsed = parsePredecessors(t.predecessors);
    const remapped = parsed
      .map((link) => {
        const mappedId = oldIdToNewId.get(link.id);
        if (!mappedId || mappedId === newId) return null;
        return { ...link, id: mappedId };
      })
      .filter((x): x is PredecessorLink => x !== null);

    return {
      ...t,
      id: newId,
      wbs,
      outlineLevel: level,
      predecessors: parsed.length > 0 ? formatPredecessors(remapped) : t.predecessors,
    };
  });
}

export function computeSummaryFlags(tasks: TaskData[]): boolean[] {
  return tasks.map((t, i) => {
    const next = tasks[i + 1];
    return !!next && next.outlineLevel > t.outlineLevel;
  });
}

export function getChildIndices(tasks: TaskData[], parentIdx: number): number[] {
  const parentLevel = tasks[parentIdx].outlineLevel;
  const indices: number[] = [];
  for (let i = parentIdx + 1; i < tasks.length; i++) {
    if (tasks[i].outlineLevel <= parentLevel) break;
    indices.push(i);
  }
  return indices;
}

export function getVisibleTaskIndices(tasks: ComputedTask[]): number[] {
  const visible: number[] = [];
  let hiddenUntilLevel: number | null = null;
  for (let i = 0; i < tasks.length; i++) {
    const t = tasks[i];
    if (hiddenUntilLevel !== null) {
      if (t.outlineLevel > hiddenUntilLevel) {
        continue;
      } else {
        hiddenUntilLevel = null;
      }
    }
    visible.push(i);
    if (t.isSummary && t.collapsed) {
      hiddenUntilLevel = t.outlineLevel;
    }
  }
  return visible;
}

// ---------- Main CPM Scheduling Engine ----------

export function calculateSchedule(
  rawTasks: TaskData[],
  resources: Resource[],
  settings: ProjectSettings
): {
  tasks: ComputedTask[];
  projectSummary: ComputedTask;
  overallocations: OverallocationIssue[];
} {
  const resourceMap = new Map<number, Resource>();
  resources.forEach((r) => resourceMap.set(r.id, r));

  const summaryFlags = computeSummaryFlags(rawTasks);
  const idToIndex = new Map<number, number>();
  rawTasks.forEach((t, i) => idToIndex.set(t.id, i));

  const hoursPerDay = settings.calendar === 'twentyFour' ? 24 : settings.hoursPerDay || 8;
  const projStart = ensureWorkingDay(settings.startDate, settings, 1);

  const computed: ComputedTask[] = rawTasks.map((t, i) => {
    const isSummary = summaryFlags[i];
    const isMilestone = !isSummary && t.duration <= 0;
    const parsedPredecessors = parsePredecessors(t.predecessors);

    // Format resource names
    const resourceNames = (t.assignments || [])
      .map((a) => {
        const res = resourceMap.get(a.resourceId);
        if (!res) return null;
        if (res.type === 'Work') {
          return a.units !== 100 ? `${res.name}[${a.units}%]` : res.name;
        }
        if (res.type === 'Material') {
          return `${res.name}[${a.units}${res.unitLabel ? ' ' + res.unitLabel : ''}]`;
        }
        return res.name;
      })
      .filter((x): x is string => !!x)
      .join(', ');

    // Compute leaf cost & work hours (Resource Cost + Fixed Cost)
    const fixedCostResolved = !isSummary ? Math.max(0, t.fixedCost || 0) : 0;
    let resourceCost = 0;
    let workHours = 0;
    if (!isSummary) {
      for (const a of t.assignments || []) {
        const res = resourceMap.get(a.resourceId);
        if (!res) continue;
        if (res.type === 'Work') {
          const hrs = (isMilestone ? 0 : Math.max(0, t.duration)) * hoursPerDay * (a.units / 100);
          workHours += hrs;
          resourceCost += hrs * res.stdRate + (res.costPerUse || 0);
        } else if (res.type === 'Material') {
          resourceCost += a.units * res.stdRate + (res.costPerUse || 0);
        } else if (res.type === 'Cost') {
          resourceCost += a.units;
        }
      }
    }
    const cost = resourceCost + fixedCostResolved;
    const pctRatio = Math.max(0, Math.min(100, t.percentComplete)) / 100;
    const actualCost = cost * pctRatio;
    const remainingCost = cost - actualCost;
    const remainingDuration = isMilestone
      ? 0
      : Math.max(0, Math.round(t.duration * (1 - pctRatio) * 10) / 10);

    return {
      ...t,
      priority: t.priority ?? 500,
      isSummary,
      isMilestone,
      parsedPredecessors,
      resourceNames,
      cost,
      fixedCostResolved,
      actualCost,
      remainingCost,
      remainingDuration,
      actualStartResolved: t.percentComplete > 0 ? (t.actualStart || t.start || projStart) : '',
      actualFinishResolved: t.percentComplete === 100 ? (t.actualFinish || t.finish || projStart) : '',
      workHours,
      lateStart: t.start || projStart,
      lateFinish: t.finish || projStart,
      totalSlack: 0,
      isCritical: false,
      varianceDays: null,
      startVarianceDays: null,
      costVariance: null,
      isDelayed: false,
      isPastDeadline: false,
    };
  });

  // Topological sort for leaf tasks (also guards against circular references)
  const leafIndices = computed.map((_, i) => i).filter((i) => !computed[i].isSummary);
  const visited = new Set<number>();
  const visiting = new Set<number>();
  const topoOrder: number[] = [];

  const visit = (idx: number) => {
    if (visited.has(idx)) return;
    if (visiting.has(idx)) {
      computed[idx].hasCircularError = true;
      return;
    }
    visiting.add(idx);
    const task = computed[idx];
    for (const link of task.parsedPredecessors) {
      const predIdx = idToIndex.get(link.id);
      if (predIdx !== undefined && predIdx !== idx) {
        if (!computed[predIdx].isSummary) {
          visit(predIdx);
        } else {
          // If linked to a summary task, ensure its children run first
          const children = getChildIndices(rawTasks, predIdx);
          children.forEach((cIdx) => {
            if (!computed[cIdx].isSummary) visit(cIdx);
          });
        }
      }
    }
    visiting.delete(idx);
    visited.add(idx);
    topoOrder.push(idx);
  };

  leafIndices.forEach((idx) => visit(idx));

  // Helper to get effective start/finish of a predecessor (even if summary)
  const getPredDates = (predIdx: number): { start: string; finish: string; isMilestone: boolean } => {
    const p = computed[predIdx];
    if (!p.isSummary) return { start: p.start, finish: p.finish, isMilestone: p.isMilestone };
    const children = getChildIndices(rawTasks, predIdx).filter((c) => !computed[c].isSummary);
    if (children.length === 0) return { start: p.start, finish: p.finish, isMilestone: false };
    let s = computed[children[0]].start;
    let f = computed[children[0]].finish;
    for (const c of children) {
      s = minDate(s, computed[c].start);
      f = maxDate(f, computed[c].finish);
    }
    return { start: s, finish: f, isMilestone: false };
  };

  // Forward Pass
  for (const idx of topoOrder) {
    const task = computed[idx];
    const dur = Math.max(0, Math.round(task.duration));

    if (task.mode === 'manual') {
      const s = ensureWorkingDay(task.start || projStart, settings, 1);
      task.start = s;
      task.finish = finishFromStartAndDuration(s, dur, settings);
      continue;
    }

    let earlyStart = projStart;
    let hasConstraintStart = false;

    for (const link of task.parsedPredecessors) {
      const predIdx = idToIndex.get(link.id);
      if (predIdx === undefined || predIdx === idx) continue;
      const pred = getPredDates(predIdx);
      const lag = link.lagDays || 0;
      let reqStart = projStart;

      if (link.type === 'FS') {
        if (pred.isMilestone && lag === 0) {
          reqStart = ensureWorkingDay(pred.finish, settings, 1);
        } else if (dur === 0 && lag === 0) {
          // Milestone succeeding a regular task lands on the next working day start (or same finish day? In MS Project, milestone after FS finishes at end of pred finish day, visually sits at finish edge)
          reqStart = ensureWorkingDay(addWorkingDays(pred.finish, 1, settings), settings, 1);
        } else {
          reqStart = ensureWorkingDay(addWorkingDays(pred.finish, 1 + lag, settings), settings, 1);
        }
      } else if (link.type === 'SS') {
        reqStart = ensureWorkingDay(addWorkingDays(pred.start, lag, settings), settings, 1);
      } else if (link.type === 'FF') {
        const reqFinish = ensureWorkingDay(addWorkingDays(pred.finish, lag, settings), settings, 1);
        reqStart = startFromFinishAndDuration(reqFinish, dur, settings);
      } else if (link.type === 'SF') {
        const reqFinish = ensureWorkingDay(addWorkingDays(pred.start, lag, settings), settings, 1);
        reqStart = startFromFinishAndDuration(reqFinish, dur, settings);
      }

      if (!hasConstraintStart || reqStart > earlyStart) {
        earlyStart = reqStart;
        hasConstraintStart = true;
      }
    }

    // Apply explicit constraints
    if (task.constraintType === 'SNET' && task.constraintDate) {
      const cDate = ensureWorkingDay(task.constraintDate, settings, 1);
      if (cDate > earlyStart) earlyStart = cDate;
    } else if (task.constraintType === 'FNET' && task.constraintDate) {
      const minStart = startFromFinishAndDuration(task.constraintDate, dur, settings);
      if (minStart > earlyStart) earlyStart = minStart;
    } else if (task.constraintType === 'MSO' && task.constraintDate) {
      earlyStart = ensureWorkingDay(task.constraintDate, settings, 1);
    } else if (task.constraintType === 'MFO' && task.constraintDate) {
      earlyStart = startFromFinishAndDuration(task.constraintDate, dur, settings);
    } else if (task.constraintType === 'SNLT' && task.constraintDate) {
      // Soft upper bound tracked in backward pass
    } else if (task.constraintType === 'FNLT' && task.constraintDate) {
      // Soft upper bound tracked in backward pass
    }

    task.start = ensureWorkingDay(earlyStart, settings, 1);
    task.finish = finishFromStartAndDuration(task.start, dur, settings);
    task.actualStartResolved = task.percentComplete > 0 ? (task.actualStart || task.start) : '';
    task.actualFinishResolved = task.percentComplete === 100 ? (task.actualFinish || task.finish) : '';
    task.isPastDeadline = !!(task.deadlineDate && task.finish > task.deadlineDate);
  }

  // Project Finish Date
  let projectFinish = projStart;
  for (const idx of leafIndices) {
    if (computed[idx].finish > projectFinish) projectFinish = computed[idx].finish;
  }

  // Backward Pass (CPM Late Start / Late Finish / Total Slack)
  for (const idx of leafIndices) {
    computed[idx].lateFinish = projectFinish;
    computed[idx].lateStart = startFromFinishAndDuration(
      projectFinish,
      Math.max(0, Math.round(computed[idx].duration)),
      settings
    );
  }

  // Build reverse dependency map (only direct leaf-to-leaf or summary expanded)
  const successors = new Map<number, Array<{ succIdx: number; type: LinkType; lagDays: number }>>();
  for (const succIdx of leafIndices) {
    const succ = computed[succIdx];
    for (const link of succ.parsedPredecessors) {
      const predIdx = idToIndex.get(link.id);
      if (predIdx === undefined || predIdx === succIdx) continue;
      if (!computed[predIdx].isSummary) {
        if (!successors.has(predIdx)) successors.set(predIdx, []);
        successors.get(predIdx)!.push({ succIdx, type: link.type, lagDays: link.lagDays });
      }
    }
  }

  const reverseTopo = [...topoOrder].reverse();
  for (const idx of reverseTopo) {
    const task = computed[idx];
    const dur = Math.max(0, Math.round(task.duration));
    const succList = successors.get(idx) || [];
    let lf = projectFinish;

    for (const s of succList) {
      const succ = computed[s.succIdx];
      const lag = s.lagDays || 0;
      let reqLF = projectFinish;

      if (s.type === 'FS') {
        if (task.isMilestone && lag === 0) {
          reqLF = succ.lateStart;
        } else {
          reqLF = addWorkingDays(succ.lateStart, -(1 + lag), settings);
        }
      } else if (s.type === 'SS') {
        const reqLS = addWorkingDays(succ.lateStart, -lag, settings);
        reqLF = finishFromStartAndDuration(reqLS, dur, settings);
      } else if (s.type === 'FF') {
        reqLF = addWorkingDays(succ.lateFinish, -lag, settings);
      } else if (s.type === 'SF') {
        const reqLS = addWorkingDays(succ.lateFinish, -lag, settings);
        reqLF = finishFromStartAndDuration(reqLS, dur, settings);
      }

      if (reqLF < lf) lf = reqLF;
    }

    if (task.constraintType === 'FNLT' && task.constraintDate && task.constraintDate < lf) {
      lf = ensureWorkingDay(task.constraintDate, settings, -1);
    } else if (task.constraintType === 'SNLT' && task.constraintDate) {
      const maxLF = finishFromStartAndDuration(task.constraintDate, dur, settings);
      if (maxLF < lf) lf = maxLF;
    }

    task.lateFinish = lf;
    task.lateStart = startFromFinishAndDuration(lf, dur, settings);
    task.totalSlack = workingDaysBetween(task.finish, task.lateFinish, settings, false);
    task.isCritical = task.totalSlack <= 0;
  }

  // Leaf Variance Calculations
  for (const idx of leafIndices) {
    const t = computed[idx];
    if (t.baselineFinish) {
      t.varianceDays = workingDaysBetween(t.baselineFinish, t.finish, settings, false);
      t.isDelayed = t.finish > t.baselineFinish;
    }
    if (t.baselineStart) {
      t.startVarianceDays = workingDaysBetween(t.baselineStart, t.start, settings, false);
    }
    if (t.baselineCost !== undefined) {
      t.costVariance = t.cost - t.baselineCost;
    }
  }

  // Roll up Summary Tasks (bottom-up from deepest outlineLevel to 1)
  const summaryIndices = computed
    .map((_, i) => i)
    .filter((i) => computed[i].isSummary)
    .sort((a, b) => computed[b].outlineLevel - computed[a].outlineLevel);

  for (const sIdx of summaryIndices) {
    const sTask = computed[sIdx];
    const children = getChildIndices(rawTasks, sIdx).filter((c) => !computed[c].isSummary);
    if (children.length === 0) continue;

    let minS = computed[children[0]].start;
    let maxF = computed[children[0]].finish;
    let totalCost = 0;
    let totalWork = 0;
    let durSum = 0;
    let weightedDone = 0;
    let anyCritical = false;
    let minSlack = Infinity;

    let minBS: string | undefined;
    let maxBF: string | undefined;
    let totalBCost = 0;
    let hasBaseline = false;

    let totalFixedCost = 0;
    let totalActualCost = 0;
    let totalRemainingCost = 0;
    let minActualS: string | undefined;
    let maxActualF: string | undefined;
    let allDone = true;

    for (const cIdx of children) {
      const c = computed[cIdx];
      minS = minDate(minS, c.start);
      maxF = maxDate(maxF, c.finish);
      totalCost += c.cost;
      totalFixedCost += c.fixedCostResolved;
      totalActualCost += c.actualCost;
      totalRemainingCost += c.remainingCost;
      totalWork += c.workHours;
      const w = Math.max(0, c.duration);
      durSum += w;
      weightedDone += w * c.percentComplete;
      if (c.isCritical) anyCritical = true;
      if (c.totalSlack < minSlack) minSlack = c.totalSlack;
      if (c.actualStartResolved) {
        minActualS = minActualS ? minDate(minActualS, c.actualStartResolved) : c.actualStartResolved;
      }
      if (c.actualFinishResolved) {
        maxActualF = maxActualF ? maxDate(maxActualF, c.actualFinishResolved) : c.actualFinishResolved;
      }
      if (c.percentComplete < 100) allDone = false;

      if (c.baselineStart) {
        hasBaseline = true;
        minBS = minBS ? minDate(minBS, c.baselineStart) : c.baselineStart;
      }
      if (c.baselineFinish) {
        hasBaseline = true;
        maxBF = maxBF ? maxDate(maxBF, c.baselineFinish) : c.baselineFinish;
      }
      if (c.baselineCost !== undefined) {
        totalBCost += c.baselineCost;
      }
    }

    sTask.start = minS;
    sTask.finish = maxF;
    sTask.duration = workingDaysBetween(minS, maxF, settings, true);
    sTask.cost = totalCost;
    sTask.fixedCostResolved = totalFixedCost;
    sTask.actualCost = totalActualCost;
    sTask.remainingCost = totalRemainingCost;
    sTask.actualStartResolved = minActualS || '';
    sTask.actualFinishResolved = allDone ? maxActualF || maxF : '';
    sTask.workHours = totalWork;
    sTask.percentComplete =
      durSum > 0
        ? Math.round(weightedDone / durSum)
        : Math.round(children.reduce((acc, c) => acc + computed[c].percentComplete, 0) / children.length);
    sTask.remainingDuration = Math.max(0, Math.round(sTask.duration * (1 - sTask.percentComplete / 100) * 10) / 10);
    sTask.isCritical = anyCritical;
    sTask.totalSlack = Number.isFinite(minSlack) ? minSlack : 0;
    sTask.lateFinish = addWorkingDays(sTask.finish, Math.max(0, sTask.totalSlack), settings);
    sTask.lateStart = startFromFinishAndDuration(sTask.lateFinish, sTask.duration, settings);

    if (hasBaseline && minBS && maxBF) {
      sTask.baselineStart = minBS;
      sTask.baselineFinish = maxBF;
      sTask.baselineDuration = workingDaysBetween(minBS, maxBF, settings, true);
      sTask.baselineCost = totalBCost;
      sTask.varianceDays = workingDaysBetween(maxBF, maxF, settings, false);
      sTask.startVarianceDays = workingDaysBetween(minBS, minS, settings, false);
      sTask.costVariance = totalCost - totalBCost;
      sTask.isDelayed = maxF > maxBF;
    } else if (sTask.baselineFinish) {
      sTask.varianceDays = workingDaysBetween(sTask.baselineFinish, maxF, settings, false);
      sTask.isDelayed = maxF > sTask.baselineFinish;
    }
  }

  // Project Summary Task (Row 0)
  const leafComputed = leafIndices.map((i) => computed[i]);
  const psStart =
    leafComputed.length > 0
      ? leafComputed.reduce((min, t) => minDate(min, t.start), leafComputed[0].start)
      : projStart;
  const psFinish =
    leafComputed.length > 0
      ? leafComputed.reduce((max, t) => maxDate(max, t.finish), leafComputed[0].finish)
      : projStart;
  const psDur = workingDaysBetween(psStart, psFinish, settings, true);
  const psCost = leafComputed.reduce((acc, t) => acc + t.cost, 0);
  const psWork = leafComputed.reduce((acc, t) => acc + t.workHours, 0);
  const psDurSum = leafComputed.reduce((acc, t) => acc + Math.max(0, t.duration), 0);
  const psWeighted = leafComputed.reduce((acc, t) => acc + Math.max(0, t.duration) * t.percentComplete, 0);
  const psPct = psDurSum > 0 ? Math.round(psWeighted / psDurSum) : 0;

  const blLeaves = leafComputed.filter((t) => t.baselineStart && t.baselineFinish);
  const psBS =
    blLeaves.length > 0
      ? blLeaves.reduce((min, t) => minDate(min, t.baselineStart!), blLeaves[0].baselineStart!)
      : undefined;
  const psBF =
    blLeaves.length > 0
      ? blLeaves.reduce((max, t) => maxDate(max, t.baselineFinish!), blLeaves[0].baselineFinish!)
      : undefined;
  const psBCost =
    blLeaves.length > 0 ? blLeaves.reduce((acc, t) => acc + (t.baselineCost || 0), 0) : undefined;

  const psFixedCost = leafComputed.reduce((acc, t) => acc + t.fixedCostResolved, 0);
  const psActualCost = leafComputed.reduce((acc, t) => acc + t.actualCost, 0);
  const psRemainingCost = leafComputed.reduce((acc, t) => acc + t.remainingCost, 0);

  const projectSummary: ComputedTask = {
    uid: 'project-summary-0',
    id: 0,
    wbs: '0',
    name: settings.title || 'Project Summary',
    outlineLevel: 0,
    mode: 'auto',
    duration: psDur,
    start: psStart,
    finish: psFinish,
    predecessors: '',
    assignments: [],
    percentComplete: psPct,
    priority: 500,
    isSummary: true,
    isMilestone: false,
    parsedPredecessors: [],
    resourceNames: '',
    cost: psCost,
    fixedCostResolved: psFixedCost,
    actualCost: psActualCost,
    remainingCost: psRemainingCost,
    remainingDuration: Math.max(0, Math.round(psDur * (1 - psPct / 100) * 10) / 10),
    actualStartResolved: leafComputed.some((t) => t.percentComplete > 0) ? psStart : '',
    actualFinishResolved: psPct === 100 ? psFinish : '',
    workHours: psWork,
    lateStart: psStart,
    lateFinish: psFinish,
    totalSlack: 0,
    isCritical: false,
    baselineStart: psBS,
    baselineFinish: psBF,
    baselineDuration: psBS && psBF ? workingDaysBetween(psBS, psBF, settings, true) : undefined,
    baselineCost: psBCost,
    varianceDays: psBF ? workingDaysBetween(psBF, psFinish, settings, false) : null,
    startVarianceDays: psBS ? workingDaysBetween(psBS, psStart, settings, false) : null,
    costVariance: psBCost !== undefined ? psCost - psBCost : null,
    isDelayed: psBF ? psFinish > psBF : false,
    isPastDeadline: false,
  };

  // Detect Work Resource Overallocations (for Resource Leveling check & red warning in Resource Sheet)
  const overallocations: OverallocationIssue[] = [];
  const workResources = resources.filter((r) => r.type === 'Work');
  if (workResources.length > 0 && leafComputed.length > 0) {
    const totalDays = Math.min(365, diffCalendarDays(psStart, psFinish) + 1);
    const seenResPeak = new Map<number, OverallocationIssue>();

    for (let offset = 0; offset < totalDays; offset++) {
      const dateStr = addCalendarDays(psStart, offset);
      if (!isWorkingDay(dateStr, settings)) continue;

      for (const res of workResources) {
        let sumUnits = 0;
        const activeTasks: ComputedTask[] = [];
        for (const t of leafComputed) {
          if (t.isMilestone || t.start > dateStr || t.finish < dateStr) continue;
          const asn = t.assignments.find((a) => a.resourceId === res.id);
          if (asn && asn.units > 0) {
            sumUnits += asn.units;
            activeTasks.push(t);
          }
        }
        if (sumUnits > res.maxUnits && activeTasks.length > 1) {
          const existing = seenResPeak.get(res.id);
          if (!existing || sumUnits > existing.peakUnits) {
            seenResPeak.set(res.id, {
              resourceId: res.id,
              resourceName: res.name,
              maxUnits: res.maxUnits,
              peakUnits: sumUnits,
              date: dateStr,
              taskIds: activeTasks.map((x) => x.id),
              taskNames: activeTasks.map((x) => x.name),
            });
          }
        }
      }
    }
    seenResPeak.forEach((v) => overallocations.push(v));
  }

  return { tasks: computed, projectSummary, overallocations };
}

// ---------- Export CSV Helper ----------

export function exportTasksToCSV(tasks: ComputedTask[]): string {
  const headers = [
    'ID',
    'WBS',
    'Mode',
    'Task Name',
    'Outline Level',
    'Duration (Days)',
    'Start',
    'Finish',
    'Predecessors',
    'Resource Names',
    '% Complete',
    'Baseline Start',
    'Baseline Finish',
    'Variance (Days)',
    'Total Slack (Days)',
    'Critical',
    'Total Cost (INR)',
  ];
  const escape = (val: string | number | boolean | null | undefined) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const rows = tasks.map((t) =>
    [
      t.id,
      t.wbs,
      t.mode === 'auto' ? 'Auto' : 'Manual',
      t.name,
      t.outlineLevel,
      t.duration,
      t.start,
      t.finish,
      t.predecessors,
      t.resourceNames,
      `${t.percentComplete}%`,
      t.baselineStart || '',
      t.baselineFinish || '',
      t.varianceDays ?? '',
      t.totalSlack,
      t.isCritical ? 'Yes' : 'No',
      Math.round(t.cost),
    ]
      .map(escape)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}
