import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  ListTree,
  TrendingUp,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CalendarException,
  CalendarType,
  FormatOptions,
  MobilePane,
  ModalType,
  ProjectSettings,
  ProjectState,
  ReportSubTab,
  Resource,
  ResourceAssignment,
  RibbonTab,
  TableType,
  TaskData,
  ViewMode,
  ZoomLevel,
} from './types/project';
import {
  calculateSchedule,
  exportTasksToCSV,
  formatPredecessors,
  parsePredecessors,
  renumberTasksAndWBS,
  workingDaysBetween,
} from './engine/scheduler';
import { createBlankProject, createDemoProject } from './data/demoProject';
import { Ribbon } from './components/Ribbon';
import { SplitGanttView } from './components/SplitGanttView';
import { ResourceSheetView } from './components/ResourceSheetView';
import { TaskUsageView } from './components/TaskUsageView';
import { ReportView } from './components/ReportView';
import { ProjectModals } from './components/modals/ProjectModals';

const STORAGE_KEY = 'proplan_practice_state_v1';
const ZOOM_ORDER: ZoomLevel[] = ['quarter', 'month', 'week', 'day'];

function loadInitialState(): ProjectState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ProjectState;
      if (parsed && parsed.settings && Array.isArray(parsed.tasks) && Array.isArray(parsed.resources)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to demo project
  }
  return createDemoProject();
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function App() {
  const [project, setProject] = useState<ProjectState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<RibbonTab>('Task');
  const [ribbonCollapsed, setRibbonCollapsed] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('gantt');
  const [tableType, setTableType] = useState<TableType>('entry');
  const [reportSubTab, setReportSubTab] = useState<ReportSubTab>('overview');
  const [zoomLevel, setZoomLevel] = useState<ZoomLevel>('week');
  const [fitTrigger, setFitTrigger] = useState(0);
  const [mobilePane, setMobilePane] = useState<MobilePane>(() =>
    typeof window !== 'undefined' && window.innerWidth < 680 ? 'split' : 'split'
  );
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [confirmAction, setConfirmAction] = useState<null | {
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
  }>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Auto-persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch {
      // Ignore quota errors
    }
  }, [project]);

  // Run full CPM scheduling engine whenever project changes
  const { tasks: computedTasks, projectSummary, overallocations } = useMemo(
    () => calculateSchedule(project.tasks, project.resources, project.settings),
    [project.tasks, project.resources, project.settings]
  );

  // Clean selected UIDs if tasks were deleted
  const validSelectedUids = useMemo(() => {
    const set = new Set(computedTasks.map((t) => t.uid));
    return selectedUids.filter((u) => set.has(u));
  }, [computedTasks, selectedUids]);

  const primarySelectedTask = useMemo(() => {
    if (validSelectedUids.length === 0) return null;
    return computedTasks.find((t) => t.uid === validSelectedUids[validSelectedUids.length - 1]) || null;
  }, [computedTasks, validSelectedUids]);

  // ---------- Selection ----------
  const handleSelectTask = useCallback((uid: string, additive: boolean) => {
    setSelectedUids((prev) => {
      if (additive) {
        return prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid];
      }
      return [uid];
    });
  }, []);

  const handleToggleSelectUid = useCallback((uid: string) => {
    setSelectedUids((prev) =>
      prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]
    );
  }, []);

  // ---------- File Operations ----------
  const handleSaveLocal = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
      showToast('Project saved to LocalStorage');
    } catch {
      showToast('Could not save to LocalStorage');
    }
  };

  const handleNewProject = () => {
    setConfirmAction({
      title: 'Create New Project',
      message: 'Replace the current schedule with a blank project template?',
      confirmLabel: 'Create New',
      onConfirm: () => {
        setProject(createBlankProject());
        setSelectedUids([]);
        setViewMode('gantt');
        setConfirmAction(null);
        showToast('New blank project created');
      },
    });
  };

  const handleResetDemo = () => {
    setConfirmAction({
      title: 'Reset to Demo Project',
      message: 'Restore "Dakaniya Talav Station - ELV Works" demo project? Unsaved edits will be replaced.',
      confirmLabel: 'Reset Demo',
      onConfirm: () => {
        setProject(createDemoProject());
        setSelectedUids([]);
        setViewMode('gantt');
        setConfirmAction(null);
        showToast('Demo ELV Railway Station project restored');
      },
    });
  };

  const handleExportJSON = () => {
    const slug = project.settings.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
    downloadFile(`${slug || 'proplan-project'}.json`, JSON.stringify(project, null, 2), 'application/json');
    showToast('Exported project JSON');
  };

  const handleExportCSV = () => {
    const slug = project.settings.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
    downloadFile(`${slug || 'proplan-schedule'}.csv`, exportTasksToCSV(computedTasks), 'text/csv;charset=utf-8');
    showToast('Exported schedule CSV');
  };

  const handleImportProject = (state: ProjectState) => {
    setProject({
      ...state,
      tasks: renumberTasksAndWBS(state.tasks),
    });
    setSelectedUids([]);
    setViewMode('gantt');
    showToast(`Imported "${state.settings.title}"`);
  };

  // ---------- Task Editing ----------
  const handleToggleCollapse = (uid: string) => {
    setProject((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.uid === uid ? { ...t, collapsed: !t.collapsed } : t)),
    }));
  };

  const handleUpdateTaskField = (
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
  ) => {
    setProject((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.uid !== uid) return t;
        if (field === 'duration') {
          return { ...t, duration: Math.max(0, Number(value) || 0) };
        }
        if (field === 'percentComplete') {
          return { ...t, percentComplete: Math.max(0, Math.min(100, Number(value) || 0)) };
        }
        if (field === 'fixedCost') {
          return { ...t, fixedCost: Math.max(0, Number(value) || 0) };
        }
        if (field === 'finish') {
          const newDur = workingDaysBetween(t.start, String(value), prev.settings, true);
          return { ...t, finish: String(value), duration: Math.max(0, newDur) };
        }
        return { ...t, [field]: value };
      }),
    }));
  };

  const handleSetTaskMode = (mode: 'auto' | 'manual') => {
    if (validSelectedUids.length === 0) return;
    setProject((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (validSelectedUids.includes(t.uid) ? { ...t, mode } : t)),
    }));
    showToast(`Set selected task(s) to ${mode === 'auto' ? 'Auto' : 'Manual'} Schedule`);
  };

  const insertTaskRelative = (kind: 'task' | 'summary' | 'milestone') => {
    const newUid = `t-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    setProject((prev) => {
      const insertAfterIdx = primarySelectedTask
        ? prev.tasks.findIndex((t) => t.uid === primarySelectedTask.uid)
        : prev.tasks.length - 1;
      const refTask = insertAfterIdx >= 0 ? prev.tasks[insertAfterIdx] : null;
      const outlineLevel =
        kind === 'summary' ? 1 : refTask ? Math.max(1, refTask.outlineLevel) : 1;

      const newTask: TaskData = {
        uid: newUid,
        id: prev.tasks.length + 1,
        wbs: '',
        name:
          kind === 'summary'
            ? 'New Summary Phase'
            : kind === 'milestone'
            ? 'Milestone: New Checkpoint'
            : 'New Task',
        outlineLevel,
        mode: 'auto',
        duration: kind === 'milestone' ? 0 : kind === 'summary' ? 1 : 2,
        start: prev.settings.startDate,
        finish: prev.settings.startDate,
        predecessors: kind === 'task' && refTask && refTask.outlineLevel >= 2 ? `${refTask.id}FS` : '',
        assignments: [],
        percentComplete: 0,
      };

      const next = [...prev.tasks];
      const idx = insertAfterIdx >= 0 ? insertAfterIdx + 1 : next.length;
      next.splice(idx, 0, newTask);

      // If inserting a summary, also insert 1 starter subtask so it behaves as a Summary immediately
      if (kind === 'summary') {
        next.splice(idx + 1, 0, {
          uid: `${newUid}-sub`,
          id: next.length + 1,
          wbs: '',
          name: 'New Subtask',
          outlineLevel: outlineLevel + 1,
          mode: 'auto',
          duration: 3,
          start: prev.settings.startDate,
          finish: prev.settings.startDate,
          predecessors: '',
          assignments: [],
          percentComplete: 0,
        });
      }

      return { ...prev, tasks: renumberTasksAndWBS(next) };
    });
    setSelectedUids([newUid]);
    showToast(`Inserted ${kind === 'summary' ? 'Summary Task' : kind === 'milestone' ? 'Milestone' : 'Task'}`);
  };

  const handleIndent = () => {
    if (validSelectedUids.length === 0) return;
    setProject((prev) => {
      const next = prev.tasks.map((t, i) => {
        if (!validSelectedUids.includes(t.uid)) return t;
        const prevTask = prev.tasks[i - 1];
        const maxLevel = prevTask ? Math.min(5, prevTask.outlineLevel + 1) : 1;
        return { ...t, outlineLevel: Math.min(maxLevel, t.outlineLevel + 1) };
      });
      return { ...prev, tasks: renumberTasksAndWBS(next) };
    });
    showToast('Indented selected task(s)');
  };

  const handleOutdent = () => {
    if (validSelectedUids.length === 0) return;
    setProject((prev) => {
      const next = prev.tasks.map((t) =>
        validSelectedUids.includes(t.uid)
          ? { ...t, outlineLevel: Math.max(1, t.outlineLevel - 1) }
          : t
      );
      return { ...prev, tasks: renumberTasksAndWBS(next) };
    });
    showToast('Outdented selected task(s)');
  };

  const handleLinkTasks = () => {
    if (validSelectedUids.length < 2) {
      showToast('Select 2 or more tasks to link (FS)');
      return;
    }
    setProject((prev) => {
      const orderedSelected = prev.tasks.filter((t) => validSelectedUids.includes(t.uid));
      const linksToAdd = new Map<string, number>();
      for (let i = 1; i < orderedSelected.length; i++) {
        linksToAdd.set(orderedSelected[i].uid, orderedSelected[i - 1].id);
      }
      const next = prev.tasks.map((t) => {
        const predId = linksToAdd.get(t.uid);
        if (!predId) return t;
        const existing = parsePredecessors(t.predecessors);
        if (existing.some((l) => l.id === predId)) return t;
        return { ...t, predecessors: formatPredecessors([...existing, { id: predId, type: 'FS', lagDays: 0 }]) };
      });
      return { ...prev, tasks: next };
    });
    showToast(`Linked ${validSelectedUids.length} tasks (FS)`);
  };

  const handleUnlinkTasks = () => {
    if (validSelectedUids.length === 0) return;
    setProject((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        validSelectedUids.includes(t.uid) ? { ...t, predecessors: '' } : t
      ),
    }));
    showToast('Unlinked selected task(s)');
  };

  const handleDeleteSelected = () => {
    if (validSelectedUids.length === 0) return;
    setProject((prev) => {
      const remaining = prev.tasks.filter((t) => !validSelectedUids.includes(t.uid));
      return { ...prev, tasks: renumberTasksAndWBS(remaining) };
    });
    setSelectedUids([]);
    showToast(`Deleted ${validSelectedUids.length} task(s)`);
  };

  const handleSetPercentComplete = (pct: number) => {
    if (validSelectedUids.length === 0) return;
    setProject((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        validSelectedUids.includes(t.uid) ? { ...t, percentComplete: pct } : t
      ),
    }));
    showToast(`Set progress to ${pct}%`);
  };

  const computeOnTrackPct = (start: string, finish: string, statusDate: string, duration: number, settings: ProjectSettings): number => {
    if (statusDate < start) return 0;
    if (statusDate >= finish) return 100;
    if (duration <= 0) return 100;
    const elapsed = workingDaysBetween(start, statusDate, settings, true);
    return Math.max(0, Math.min(100, Math.round((elapsed / duration) * 100)));
  };

  const handleMarkOnTrack = () => {
    if (validSelectedUids.length === 0) return;
    const compMap = new Map(computedTasks.map((c) => [c.uid, c]));
    setProject((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (!validSelectedUids.includes(t.uid)) return t;
        const c = compMap.get(t.uid);
        if (!c || c.isSummary) return t;
        return {
          ...t,
          percentComplete: computeOnTrackPct(c.start, c.finish, prev.settings.statusDate, c.duration, prev.settings),
        };
      }),
    }));
    showToast(`Marked selected task(s) on track through ${project.settings.statusDate}`);
  };

  // ---------- Project / Dialog Actions ----------
  const handleSaveProjectInfo = (patch: Partial<ProjectSettings>) => {
    setProject((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
    showToast('Project Information updated');
  };

  const handleSaveWorkingTime = (calendar: CalendarType, exceptions: CalendarException[]) => {
    setProject((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        calendar,
        hoursPerDay: calendar === 'twentyFour' ? 24 : 8,
        exceptions,
      },
    }));
    showToast('Working Time & Calendar updated');
  };

  const handleSetBaseline = (scope: 'entire' | 'selected') => {
    const compMap = new Map(computedTasks.map((c) => [c.uid, c]));
    setProject((prev) => ({
      ...prev,
      settings: { ...prev.settings, baselineSavedAt: prev.settings.currentDate },
      tasks: prev.tasks.map((t) => {
        if (scope === 'selected' && !validSelectedUids.includes(t.uid)) return t;
        const c = compMap.get(t.uid);
        if (!c) return t;
        return {
          ...t,
          baselineStart: c.start,
          baselineFinish: c.finish,
          baselineDuration: c.duration,
          baselineCost: c.cost,
        };
      }),
    }));
    showToast(`Baseline saved (${scope === 'entire' ? 'Entire project' : `${validSelectedUids.length} tasks`})`);
  };

  const handleClearBaseline = () => {
    setProject((prev) => ({
      ...prev,
      settings: { ...prev.settings, baselineSavedAt: undefined },
      tasks: prev.tasks.map((t) => ({
        ...t,
        baselineStart: undefined,
        baselineFinish: undefined,
        baselineDuration: undefined,
        baselineCost: undefined,
      })),
    }));
    showToast('Baseline cleared');
  };

  const handleUpdateProject = (scope: 'entire' | 'selected', throughDate: string, mode: 'exact' | 'binary') => {
    const compMap = new Map(computedTasks.map((c) => [c.uid, c]));
    setProject((prev) => ({
      ...prev,
      settings: { ...prev.settings, statusDate: throughDate },
      tasks: prev.tasks.map((t) => {
        if (scope === 'selected' && !validSelectedUids.includes(t.uid)) return t;
        const c = compMap.get(t.uid);
        if (!c || c.isSummary) return t;
        if (mode === 'binary') {
          return { ...t, percentComplete: c.finish <= throughDate ? 100 : 0 };
        }
        return {
          ...t,
          percentComplete: computeOnTrackPct(c.start, c.finish, throughDate, c.duration, prev.settings),
        };
      }),
    }));
    showToast(`Updated project progress through ${throughDate}`);
  };

  const handleRenumberWBS = () => {
    setProject((prev) => ({
      ...prev,
      tasks: renumberTasksAndWBS(prev.tasks),
    }));
    showToast('WBS codes & Task IDs renumbered');
  };

  // ---------- Resources ----------
  const handleAddResource = (res: Omit<Resource, 'id'>) => {
    setProject((prev) => {
      const nextId = prev.resources.reduce((m, r) => Math.max(m, r.id), 0) + 1;
      return { ...prev, resources: [...prev.resources, { ...res, id: nextId }] };
    });
    showToast(`Added resource "${res.name}"`);
  };

  const handleUpdateResource = (id: number, patch: Partial<Resource>) => {
    setProject((prev) => ({
      ...prev,
      resources: prev.resources.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const handleDeleteResource = (id: number) => {
    setProject((prev) => ({
      ...prev,
      resources: prev.resources.filter((r) => r.id !== id),
      tasks: prev.tasks.map((t) => ({
        ...t,
        assignments: t.assignments.filter((a) => a.resourceId !== id),
      })),
    }));
    showToast('Resource deleted');
  };

  const handleSaveAssignments = (taskUid: string, assignments: ResourceAssignment[]) => {
    setProject((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.uid === taskUid ? { ...t, assignments } : t)),
    }));
    showToast('Resource assignments updated');
  };

  const handleSaveTaskInfo = (taskUid: string, patch: Partial<TaskData>) => {
    setProject((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.uid === taskUid ? { ...t, ...patch } : t)),
    }));
    showToast('Task Information updated');
  };

  const handleResolveOverallocation = (predId: number, succId: number) => {
    setProject((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== succId) return t;
        const existing = parsePredecessors(t.predecessors);
        if (existing.some((l) => l.id === predId)) return t;
        return {
          ...t,
          predecessors: formatPredecessors([...existing, { id: predId, type: 'FS', lagDays: 0 }]),
        };
      }),
    }));
    showToast(`Linked Task #${predId} → #${succId} (FS) to level resource`);
  };

  // ---------- Format & Zoom ----------
  const handleToggleFormat = (key: keyof FormatOptions) => {
    setProject((prev) => ({
      ...prev,
      format: { ...prev.format, [key]: !prev.format[key] },
    }));
  };

  const handleZoomIn = () => {
    const idx = ZOOM_ORDER.indexOf(zoomLevel);
    if (idx < ZOOM_ORDER.length - 1) setZoomLevel(ZOOM_ORDER[idx + 1]);
  };

  const handleZoomOut = () => {
    const idx = ZOOM_ORDER.indexOf(zoomLevel);
    if (idx > 0) setZoomLevel(ZOOM_ORDER[idx - 1]);
  };

  const handleZoomEntireProject = () => {
    setFitTrigger((n) => n + 1);
  };

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[#F3F2F1] text-[#201F1E] overflow-hidden">
      {/* Top MS Project Ribbon */}
      <Ribbon
        projectTitle={project.settings.title}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        collapsed={ribbonCollapsed}
        setCollapsed={setRibbonCollapsed}
        viewMode={viewMode}
        setViewMode={(vm) => {
          setViewMode(vm);
          if (vm === 'tracking') setTableType('tracking');
          else if (vm === 'gantt' && tableType === 'tracking') setTableType('entry');
        }}
        tableType={tableType}
        setTableType={setTableType}
        reportSubTab={reportSubTab}
        setReportSubTab={setReportSubTab}
        format={project.format}
        onToggleFormat={handleToggleFormat}
        selectedTask={primarySelectedTask}
        selectedCount={validSelectedUids.length}
        overallocationCount={overallocations.length}
        zoomLevel={zoomLevel}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onZoomEntireProject={handleZoomEntireProject}
        onOpenModal={setActiveModal}
        onNewProject={handleNewProject}
        onSaveLocal={handleSaveLocal}
        onExportJSON={handleExportJSON}
        onExportCSV={handleExportCSV}
        onResetDemo={handleResetDemo}
        onSetTaskMode={handleSetTaskMode}
        onInsertTask={() => insertTaskRelative('task')}
        onInsertSummary={() => insertTaskRelative('summary')}
        onInsertMilestone={() => insertTaskRelative('milestone')}
        onIndent={handleIndent}
        onOutdent={handleOutdent}
        onLinkTasks={handleLinkTasks}
        onUnlinkTasks={handleUnlinkTasks}
        onDeleteSelected={handleDeleteSelected}
        onMarkOnTrack={handleMarkOnTrack}
        onSetPercentComplete={handleSetPercentComplete}
        onClearBaseline={handleClearBaseline}
        onRenumberWBS={handleRenumberWBS}
      />

      {/* Active Main View */}
      <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {(viewMode === 'gantt' || viewMode === 'tracking') && (
          <SplitGanttView
            tasks={computedTasks}
            projectSummary={projectSummary}
            settings={project.settings}
            format={project.format}
            isTracking={viewMode === 'tracking'}
            tableType={tableType}
            setTableType={setTableType}
            zoomLevel={zoomLevel}
            mobilePane={mobilePane}
            setMobilePane={setMobilePane}
            selectedUids={validSelectedUids}
            onSelectTask={handleSelectTask}
            onToggleSelectUid={handleToggleSelectUid}
            onToggleCollapse={handleToggleCollapse}
            onUpdateTaskField={handleUpdateTaskField}
            onOpenTaskInfo={(uid) => {
              setSelectedUids([uid]);
              setActiveModal('taskInfo');
            }}
            onOpenAssignResources={(uid) => {
              setSelectedUids([uid]);
              setActiveModal('assignResources');
            }}
            fitTrigger={fitTrigger}
          />
        )}

        {viewMode === 'resources' && (
          <ResourceSheetView
            resources={project.resources}
            tasks={computedTasks}
            settings={project.settings}
            overallocations={overallocations}
            onAddResource={handleAddResource}
            onUpdateResource={handleUpdateResource}
            onDeleteResource={handleDeleteResource}
            onOpenLeveling={() => setActiveModal('leveling')}
          />
        )}

        {viewMode === 'usage' && (
          <TaskUsageView
            tasks={computedTasks}
            resources={project.resources}
            settings={project.settings}
          />
        )}

        {viewMode === 'report' && (
          <ReportView
            subTab={reportSubTab}
            setSubTab={setReportSubTab}
            tasks={computedTasks}
            projectSummary={projectSummary}
            resources={project.resources}
            settings={project.settings}
          />
        )}
      </main>

      {/* Authentic MS Project Bottom View Switcher & Zoom Footer */}
      <footer className="h-[26px] shrink-0 bg-[#107C41] text-white px-2.5 flex items-center justify-between text-[11px] select-none">
        <div className="flex items-center gap-2 min-w-0 truncate">
          <span className="font-medium truncate">
            {toast || `Ready · ${computedTasks.length} tasks`}
          </span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {[
            { id: 'gantt' as const, title: 'Gantt Chart', icon: <CalendarDays className="w-3.5 h-3.5" /> },
            { id: 'tracking' as const, title: 'Tracking Gantt', icon: <TrendingUp className="w-3.5 h-3.5" /> },
            { id: 'usage' as const, title: 'Task Usage', icon: <ListTree className="w-3.5 h-3.5" /> },
            { id: 'resources' as const, title: 'Resource Sheet', icon: <Users className="w-3.5 h-3.5" /> },
            { id: 'report' as const, title: 'Report Dashboard', icon: <BarChart3 className="w-3.5 h-3.5" /> },
          ].map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setViewMode(v.id)}
              title={v.title}
              className={`p-1 rounded-[2px] cursor-pointer transition-colors ${
                viewMode === v.id ? 'bg-white/25' : 'hover:bg-white/15'
              }`}
            >
              {v.icon}
            </button>
          ))}
          {(viewMode === 'gantt' || viewMode === 'tracking') && (
            <div className="flex items-center gap-0.5 ml-2 pl-2 border-l border-white/25">
              <button
                type="button"
                onClick={handleZoomOut}
                title="Zoom Out"
                disabled={zoomLevel === 'quarter'}
                className="p-0.5 hover:bg-white/15 rounded disabled:opacity-40 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] font-mono w-[36px] text-center capitalize hidden sm:inline">
                {zoomLevel}
              </span>
              <button
                type="button"
                onClick={handleZoomIn}
                title="Zoom In"
                disabled={zoomLevel === 'day'}
                className="p-0.5 hover:bg-white/15 rounded disabled:opacity-40 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </footer>

      {/* Modals */}
      <ProjectModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        settings={project.settings}
        tasks={computedTasks}
        resources={project.resources}
        selectedUids={validSelectedUids}
        selectedTask={primarySelectedTask}
        overallocations={overallocations}
        onSaveProjectInfo={handleSaveProjectInfo}
        onSaveWorkingTime={handleSaveWorkingTime}
        onSetBaseline={handleSetBaseline}
        onClearBaseline={handleClearBaseline}
        onUpdateProject={handleUpdateProject}
        onSaveAssignments={handleSaveAssignments}
        onSaveTaskInfo={handleSaveTaskInfo}
        onResolveOverallocation={handleResolveOverallocation}
        onImportProject={handleImportProject}
      />

      {/* Non-blocking Confirmation Modal (avoids window.confirm) */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setConfirmAction(null);
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            className="bg-white border border-[#8A8886] shadow-xl rounded-[3px] max-w-sm w-full overflow-hidden"
          >
            <div className="bg-[#F3F2F1] border-b border-[#D2D0CE] px-3.5 py-2 text-[13px] font-semibold">
              {confirmAction.title}
            </div>
            <div className="p-4 text-[12px] text-[#323130]">{confirmAction.message}</div>
            <div className="bg-[#F3F2F1] border-t border-[#D2D0CE] px-3.5 py-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-3 py-1.5 text-[12px] bg-white border border-[#8A8886] rounded-[2px] hover:bg-[#EDEBE9] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmAction.onConfirm}
                className="px-3.5 py-1.5 text-[12px] font-semibold bg-[#107C41] text-white rounded-[2px] hover:bg-[#0B5C2F] cursor-pointer"
              >
                {confirmAction.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
