import React from 'react';
import {
  BarChart3,
  Calendar,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Diamond,
  Download,
  FileJson,
  FilePlus2,
  FileSpreadsheet,
  FolderTree,
  GitBranch,
  Indent,
  Info,
  Layers,
  Link2,
  ListOrdered,
  ListTree,
  Maximize2,
  Outdent,
  Pin,
  Plus,
  RotateCcw,
  Save,
  Scale,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  Unlink2,
  Upload,
  UserPlus,
  Users,
  ZoomIn,
  ZoomOut,
  AlertTriangle,
  BookmarkCheck,
  Eraser,
  Table2,
  IndianRupee,
} from 'lucide-react';
import {
  ComputedTask,
  FormatOptions,
  ModalType,
  ReportSubTab,
  RibbonTab,
  TableType,
  ViewMode,
  ZoomLevel,
} from '../types/project';

interface RibbonProps {
  projectTitle: string;
  activeTab: RibbonTab;
  setActiveTab: (tab: RibbonTab) => void;
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  viewMode: ViewMode;
  setViewMode: (v: ViewMode) => void;
  tableType: TableType;
  setTableType: (t: TableType) => void;
  reportSubTab: ReportSubTab;
  setReportSubTab: (r: ReportSubTab) => void;
  format: FormatOptions;
  onToggleFormat: (key: keyof FormatOptions) => void;
  selectedTask: ComputedTask | null;
  selectedCount: number;
  overallocationCount: number;
  zoomLevel: ZoomLevel;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomEntireProject: () => void;
  onOpenModal: (modal: ModalType) => void;
  // File actions
  onNewProject: () => void;
  onSaveLocal: () => void;
  onExportJSON: () => void;
  onExportCSV: () => void;
  onResetDemo: () => void;
  // Task actions
  onSetTaskMode: (mode: 'auto' | 'manual') => void;
  onInsertTask: () => void;
  onInsertSummary: () => void;
  onInsertMilestone: () => void;
  onIndent: () => void;
  onOutdent: () => void;
  onLinkTasks: () => void;
  onUnlinkTasks: () => void;
  onDeleteSelected: () => void;
  onMarkOnTrack: () => void;
  onSetPercentComplete: (pct: number) => void;
  // Project actions
  onClearBaseline: () => void;
  onRenumberWBS: () => void;
}

const TABS: RibbonTab[] = ['File', 'Task', 'Resource', 'Project', 'Report', 'View', 'Format'];

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col justify-between shrink-0 border-r border-[#E1DFDD] px-2.5 py-1 last:border-r-0">
      <div className="flex items-center gap-1 min-h-[46px]">{children}</div>
      <div className="text-[10px] text-[#605E5C] text-center leading-none pt-1 select-none whitespace-nowrap">
        {label}
      </div>
    </div>
  );
}

function RibbonBtn({
  icon,
  label,
  onClick,
  active,
  disabled,
  title,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title?: string;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title || label}
      className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 min-w-[46px] h-[44px] rounded-[3px] text-[10px] leading-tight transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
        active
          ? 'bg-[#CFE7D9] text-[#0B5C2F] ring-1 ring-[#107C41]/40 font-semibold'
          : danger
          ? 'text-[#A4262C] hover:bg-[#FDE7E9]'
          : 'text-[#201F1E] hover:bg-[#E1DFDD]'
      }`}
    >
      <span className="shrink-0">{icon}</span>
      <span className="whitespace-nowrap">{label}</span>
    </button>
  );
}

function SmallBtn({
  icon,
  label,
  onClick,
  active,
  disabled,
  title,
}: {
  icon?: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title || label}
      className={`flex items-center gap-1 px-2 py-1 rounded-[3px] text-[11px] leading-none transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
        active
          ? 'bg-[#CFE7D9] text-[#0B5C2F] ring-1 ring-[#107C41]/40 font-semibold'
          : 'text-[#201F1E] hover:bg-[#E1DFDD]'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

export function Ribbon(props: RibbonProps) {
  const {
    projectTitle,
    activeTab,
    setActiveTab,
    collapsed,
    setCollapsed,
    viewMode,
    setViewMode,
    reportSubTab,
    setReportSubTab,
    format,
    onToggleFormat,
    selectedTask,
    selectedCount,
    overallocationCount,
    zoomLevel,
    onZoomIn,
    onZoomOut,
    onZoomEntireProject,
    onOpenModal,
  } = props;

  const isLeafSelected = !!selectedTask && !selectedTask.isSummary;
  const hasSelection = selectedCount > 0;

  return (
    <header className="w-full shrink-0 select-none z-30 shadow-[0_1px_2px_rgba(0,0,0,0.08)]">
      {/* Top Office Green Title Bar */}
      <div className="bg-[#107C41] text-white h-[34px] px-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-5 h-5 rounded-[2px] bg-white/15 flex items-center justify-center shrink-0">
            <CalendarDays className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="font-semibold text-[13px] tracking-tight whitespace-nowrap shrink-0">
            ProPlan Practice
          </span>
          <span className="text-white/40 hidden sm:inline shrink-0">|</span>
          <span className="text-[12px] text-white/90 truncate hidden sm:inline">
            {projectTitle}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={props.onSaveLocal}
            title="Save to LocalStorage"
            className="p-1.5 rounded-[3px] hover:bg-white/15 transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('projectInfo')}
            title="Project Information"
            className="p-1.5 rounded-[3px] hover:bg-white/15 transition-colors cursor-pointer"
          >
            <Info className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Ribbon Tab Bar */}
      <div className="bg-[#107C41] px-2 flex items-end justify-between border-b border-[#0B5C2F]">
        <nav className="flex items-end overflow-x-auto no-scrollbar touch-scroll gap-0.5">
          {TABS.map((tab) => {
            const isActive = activeTab === tab && !collapsed;
            const isFile = tab === 'File';
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setActiveTab(tab);
                  if (collapsed) setCollapsed(false);
                }}
                className={`px-3.5 py-1.5 text-[12px] whitespace-nowrap shrink-0 transition-colors cursor-pointer rounded-t-[2px] ${
                  isActive
                    ? 'bg-[#F3F2F1] text-[#107C41] font-semibold'
                    : isFile
                    ? 'bg-[#0B5C2F]/80 text-white hover:bg-[#0B5C2F]'
                    : 'text-white/95 hover:bg-white/15 font-medium'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          title={collapsed ? 'Expand Ribbon' : 'Collapse Ribbon'}
          className="px-2 py-1 text-white/90 hover:bg-white/15 rounded-t-[2px] shrink-0 cursor-pointer"
        >
          {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Ribbon Command Strip (Horizontally scrollable on mobile) */}
      {!collapsed && (
        <div className="bg-[#F3F2F1] border-b border-[#D2D0CE] overflow-x-auto touch-scroll flex items-stretch min-h-[68px]">
          {activeTab === 'File' && (
            <>
              <Group label="Project File">
                <RibbonBtn
                  icon={<FilePlus2 className="w-4 h-4 text-[#107C41]" />}
                  label="New Project"
                  onClick={props.onNewProject}
                />
                <RibbonBtn
                  icon={<Save className="w-4 h-4 text-[#107C41]" />}
                  label="Save Local"
                  onClick={props.onSaveLocal}
                  title="Save project state to browser LocalStorage"
                />
                <RibbonBtn
                  icon={<RotateCcw className="w-4 h-4 text-[#8764B8]" />}
                  label="Reset Demo"
                  onClick={props.onResetDemo}
                  title="Reset to Dakaniya Talav Station - ELV Works demo project"
                />
              </Group>
              <Group label="Export / Import">
                <RibbonBtn
                  icon={<FileJson className="w-4 h-4 text-[#0078D4]" />}
                  label="Export JSON"
                  onClick={props.onExportJSON}
                />
                <RibbonBtn
                  icon={<FileSpreadsheet className="w-4 h-4 text-[#107C41]" />}
                  label="Export CSV"
                  onClick={props.onExportCSV}
                />
                <RibbonBtn
                  icon={<Upload className="w-4 h-4 text-[#D83B01]" />}
                  label="Import JSON"
                  onClick={() => onOpenModal('importJson')}
                />
              </Group>
              <Group label="Quick Reference">
                <div className="px-2 text-[11px] text-[#605E5C] flex flex-col justify-center leading-snug max-w-[260px]">
                  <span className="font-semibold text-[#201F1E]">Auto-Saved in LocalStorage</span>
                  <span className="truncate">Demo: Dakaniya Talav Station ELV</span>
                </div>
              </Group>
            </>
          )}

          {activeTab === 'Task' && (
            <>
              <Group label="View">
                <RibbonBtn
                  icon={<CalendarDays className="w-4 h-4 text-[#107C41]" />}
                  label="Gantt Chart"
                  active={viewMode === 'gantt'}
                  onClick={() => setViewMode('gantt')}
                />
                <RibbonBtn
                  icon={<TrendingUp className="w-4 h-4 text-[#0078D4]" />}
                  label="Tracking"
                  active={viewMode === 'tracking'}
                  onClick={() => setViewMode('tracking')}
                  title="Tracking Gantt View"
                />
              </Group>

              <Group label="Schedule">
                <div className="flex flex-col gap-0.5 justify-center">
                  <SmallBtn
                    icon={<Clock className="w-3.5 h-3.5 text-[#107C41]" />}
                    label="Auto"
                    active={selectedTask?.mode === 'auto'}
                    disabled={!isLeafSelected}
                    onClick={() => props.onSetTaskMode('auto')}
                    title="Auto Schedule selected task"
                  />
                  <SmallBtn
                    icon={<Pin className="w-3.5 h-3.5 text-[#605E5C]" />}
                    label="Manual"
                    active={selectedTask?.mode === 'manual'}
                    disabled={!isLeafSelected}
                    onClick={() => props.onSetTaskMode('manual')}
                    title="Manually Schedule selected task"
                  />
                </div>
                <div className="w-px h-9 bg-[#D2D0CE] mx-1" />
                <RibbonBtn
                  icon={<CheckCircle2 className="w-4 h-4 text-[#107C41]" />}
                  label="On Track"
                  disabled={!hasSelection}
                  onClick={props.onMarkOnTrack}
                  title="Mark on Track (auto % through Status Date)"
                />
                <div className="flex flex-col gap-0.5 justify-center">
                  <div className="flex items-center gap-0.5">
                    {[0, 25, 50].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        disabled={!hasSelection}
                        onClick={() => props.onSetPercentComplete(pct)}
                        className={`px-1.5 py-1 text-[10px] font-mono tabular-nums rounded-[2px] border cursor-pointer disabled:opacity-40 ${
                          selectedTask?.percentComplete === pct
                            ? 'bg-[#107C41] text-white border-[#0B5C2F]'
                            : 'bg-white text-[#201F1E] border-[#D2D0CE] hover:bg-[#E1DFDD]'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-0.5">
                    {[75, 100].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        disabled={!hasSelection}
                        onClick={() => props.onSetPercentComplete(pct)}
                        className={`px-1.5 py-1 text-[10px] font-mono tabular-nums rounded-[2px] border flex-1 cursor-pointer disabled:opacity-40 ${
                          selectedTask?.percentComplete === pct
                            ? 'bg-[#107C41] text-white border-[#0B5C2F]'
                            : 'bg-white text-[#201F1E] border-[#D2D0CE] hover:bg-[#E1DFDD]'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
                <div className="w-px h-9 bg-[#D2D0CE] mx-1" />
                <div className="flex flex-col gap-0.5 justify-center">
                  <SmallBtn
                    icon={<Indent className="w-3.5 h-3.5" />}
                    label="Indent"
                    disabled={!hasSelection}
                    onClick={props.onIndent}
                    title="Indent Task (Make Subtask)"
                  />
                  <SmallBtn
                    icon={<Outdent className="w-3.5 h-3.5" />}
                    label="Outdent"
                    disabled={!hasSelection}
                    onClick={props.onOutdent}
                    title="Outdent Task"
                  />
                </div>
                <div className="flex flex-col gap-0.5 justify-center">
                  <SmallBtn
                    icon={<Link2 className="w-3.5 h-3.5 text-[#0078D4]" />}
                    label="Link (FS)"
                    disabled={selectedCount < 2}
                    onClick={props.onLinkTasks}
                    title="Select 2+ tasks to link Finish-to-Start (FS)"
                  />
                  <SmallBtn
                    icon={<Unlink2 className="w-3.5 h-3.5 text-[#605E5C]" />}
                    label="Unlink"
                    disabled={!hasSelection}
                    onClick={props.onUnlinkTasks}
                    title="Remove Predecessor links on selected task(s)"
                  />
                </div>
              </Group>

              <Group label="Insert">
                <RibbonBtn
                  icon={<Plus className="w-4 h-4 text-[#107C41]" />}
                  label="Task"
                  onClick={props.onInsertTask}
                  title="Insert Task below selected row"
                />
                <RibbonBtn
                  icon={<FolderTree className="w-4 h-4 text-[#201F1E]" />}
                  label="Summary"
                  onClick={props.onInsertSummary}
                  title="Insert Summary Task"
                />
                <RibbonBtn
                  icon={<Diamond className="w-4 h-4 text-[#201F1E]" />}
                  label="Milestone"
                  onClick={props.onInsertMilestone}
                  title="Insert Milestone (0d)"
                />
                <RibbonBtn
                  icon={<Trash2 className="w-4 h-4" />}
                  label="Delete"
                  danger
                  disabled={!hasSelection}
                  onClick={props.onDeleteSelected}
                  title="Delete selected task(s)"
                />
              </Group>

              <Group label="Properties">
                <RibbonBtn
                  icon={<Info className="w-4 h-4 text-[#0078D4]" />}
                  label="Information"
                  disabled={!selectedTask}
                  onClick={() => onOpenModal('taskInfo')}
                  title="Open Task Information Dialog"
                />
              </Group>
            </>
          )}

          {activeTab === 'Resource' && (
            <>
              <Group label="View">
                <RibbonBtn
                  icon={<Users className="w-4 h-4 text-[#107C41]" />}
                  label="Resource Sheet"
                  active={viewMode === 'resources'}
                  onClick={() => setViewMode('resources')}
                />
                <RibbonBtn
                  icon={<ListTree className="w-4 h-4 text-[#0078D4]" />}
                  label="Task Usage"
                  active={viewMode === 'usage'}
                  onClick={() => setViewMode('usage')}
                />
              </Group>
              <Group label="Assignments">
                <RibbonBtn
                  icon={<UserPlus className="w-4 h-4 text-[#107C41]" />}
                  label="Assign Resources"
                  disabled={!isLeafSelected}
                  onClick={() => onOpenModal('assignResources')}
                  title="Assign Work, Material or Cost resources to selected task"
                />
              </Group>
              <Group label="Level">
                <RibbonBtn
                  icon={
                    overallocationCount > 0 ? (
                      <AlertTriangle className="w-4 h-4 text-[#D83B01]" />
                    ) : (
                      <Scale className="w-4 h-4 text-[#107C41]" />
                    )
                  }
                  label={
                    overallocationCount > 0
                      ? `Check (${overallocationCount})`
                      : 'Leveling Check'
                  }
                  onClick={() => onOpenModal('leveling')}
                  title="Check overallocated resources & leveling notes"
                />
              </Group>
            </>
          )}

          {activeTab === 'Project' && (
            <>
              <Group label="Properties">
                <RibbonBtn
                  icon={<Calendar className="w-4 h-4 text-[#107C41]" />}
                  label="Project Info"
                  onClick={() => onOpenModal('projectInfo')}
                  title="Project Information (Start Date, Current Date, Status Date, Calendar)"
                />
                <RibbonBtn
                  icon={<CalendarClock className="w-4 h-4 text-[#0078D4]" />}
                  label="Working Time"
                  onClick={() => onOpenModal('workingTime')}
                  title="Change Working Time & Holidays/Exceptions"
                />
              </Group>
              <Group label="Schedule">
                <RibbonBtn
                  icon={<BookmarkCheck className="w-4 h-4 text-[#107C41]" />}
                  label="Set Baseline"
                  onClick={() => onOpenModal('setBaseline')}
                  title="Lock Baseline Start, Finish, Duration, Cost"
                />
                <RibbonBtn
                  icon={<Eraser className="w-4 h-4 text-[#605E5C]" />}
                  label="Clear Baseline"
                  onClick={props.onClearBaseline}
                  title="Clear saved baseline fields"
                />
                <RibbonBtn
                  icon={<Clock className="w-4 h-4 text-[#D83B01]" />}
                  label="Update Project"
                  onClick={() => onOpenModal('updateProject')}
                  title="Update work as complete through Status Date"
                />
              </Group>
              <Group label="WBS">
                <RibbonBtn
                  icon={<ListOrdered className="w-4 h-4 text-[#201F1E]" />}
                  label="Renumber WBS"
                  onClick={props.onRenumberWBS}
                  title="Auto-renumber WBS codes and task IDs"
                />
              </Group>
            </>
          )}

          {activeTab === 'Report' && (
            <>
              <Group label="View Reports">
                <RibbonBtn
                  icon={<BarChart3 className="w-4 h-4 text-[#107C41]" />}
                  label="Project Overview"
                  active={viewMode === 'report' && reportSubTab === 'overview'}
                  onClick={() => {
                    setViewMode('report');
                    setReportSubTab('overview');
                  }}
                />
                <RibbonBtn
                  icon={<Download className="w-4 h-4 text-[#0078D4]" />}
                  label="Cost Overview"
                  active={viewMode === 'report' && reportSubTab === 'cost'}
                  onClick={() => {
                    setViewMode('report');
                    setReportSubTab('cost');
                  }}
                />
                <RibbonBtn
                  icon={<TrendingUp className="w-4 h-4 text-[#D83B01]" />}
                  label="Progress & Var."
                  active={viewMode === 'report' && reportSubTab === 'variance'}
                  onClick={() => {
                    setViewMode('report');
                    setReportSubTab('variance');
                  }}
                />
              </Group>
              <Group label="Export Data">
                <RibbonBtn
                  icon={<FileSpreadsheet className="w-4 h-4 text-[#107C41]" />}
                  label="Export CSV"
                  onClick={props.onExportCSV}
                />
              </Group>
            </>
          )}

          {activeTab === 'View' && (
            <>
              <Group label="Task Views">
                <RibbonBtn
                  icon={<CalendarDays className="w-4 h-4 text-[#107C41]" />}
                  label="Gantt Chart"
                  active={viewMode === 'gantt'}
                  onClick={() => setViewMode('gantt')}
                />
                <RibbonBtn
                  icon={<TrendingUp className="w-4 h-4 text-[#0078D4]" />}
                  label="Tracking Gantt"
                  active={viewMode === 'tracking'}
                  onClick={() => setViewMode('tracking')}
                />
                <RibbonBtn
                  icon={<ListTree className="w-4 h-4 text-[#605E5C]" />}
                  label="Task Usage"
                  active={viewMode === 'usage'}
                  onClick={() => setViewMode('usage')}
                />
              </Group>
              <Group label="Resource Views">
                <RibbonBtn
                  icon={<Users className="w-4 h-4 text-[#107C41]" />}
                  label="Resource Sheet"
                  active={viewMode === 'resources'}
                  onClick={() => setViewMode('resources')}
                />
              </Group>
              <Group label="Tables">
                <RibbonBtn
                  icon={<Table2 className="w-4 h-4 text-[#107C41]" />}
                  label="Entry"
                  active={(viewMode === 'gantt' || viewMode === 'tracking') && props.tableType === 'entry'}
                  onClick={() => {
                    if (viewMode !== 'gantt' && viewMode !== 'tracking') setViewMode('gantt');
                    props.setTableType('entry');
                  }}
                />
                <RibbonBtn
                  icon={<TrendingUp className="w-4 h-4 text-[#0078D4]" />}
                  label="Tracking"
                  active={(viewMode === 'gantt' || viewMode === 'tracking') && props.tableType === 'tracking'}
                  onClick={() => {
                    if (viewMode !== 'gantt' && viewMode !== 'tracking') setViewMode('tracking');
                    props.setTableType('tracking');
                  }}
                />
                <RibbonBtn
                  icon={<IndianRupee className="w-4 h-4 text-[#107C41]" />}
                  label="Cost"
                  active={(viewMode === 'gantt' || viewMode === 'tracking') && props.tableType === 'cost'}
                  onClick={() => {
                    if (viewMode !== 'gantt' && viewMode !== 'tracking') setViewMode('gantt');
                    props.setTableType('cost');
                  }}
                />
              </Group>
              <Group label="Highlight">
                <label className="flex items-center gap-2 px-2 py-1 text-[11px] font-medium text-[#201F1E] cursor-pointer whitespace-nowrap hover:bg-[#E1DFDD] rounded-[3px]">
                  <input
                    type="checkbox"
                    checked={format.showCriticalTasks}
                    onChange={() => onToggleFormat('showCriticalTasks')}
                    className="accent-[#C4314B] w-3.5 h-3.5 cursor-pointer"
                  />
                  <span>Critical Path</span>
                </label>
              </Group>
              <Group label="Zoom">
                <RibbonBtn
                  icon={<ZoomIn className="w-4 h-4" />}
                  label="Zoom In"
                  disabled={zoomLevel === 'day'}
                  onClick={onZoomIn}
                />
                <RibbonBtn
                  icon={<ZoomOut className="w-4 h-4" />}
                  label="Zoom Out"
                  disabled={zoomLevel === 'quarter'}
                  onClick={onZoomOut}
                />
                <RibbonBtn
                  icon={<Maximize2 className="w-4 h-4 text-[#107C41]" />}
                  label="Entire Project"
                  onClick={onZoomEntireProject}
                />
              </Group>
            </>
          )}

          {activeTab === 'Format' && (
            <>
              <Group label="Bar Styles">
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 px-1.5 text-[11px]">
                  <label className="flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={format.showCriticalTasks}
                      onChange={() => onToggleFormat('showCriticalTasks')}
                      className="accent-[#C4314B] w-3.5 h-3.5"
                    />
                    <span>Critical Tasks</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={format.showBaselineBars}
                      onChange={() => onToggleFormat('showBaselineBars')}
                      className="accent-[#605E5C] w-3.5 h-3.5"
                    />
                    <span>Baseline Bars</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={format.showSlack}
                      onChange={() => onToggleFormat('showSlack')}
                      className="accent-[#0078D4] w-3.5 h-3.5"
                    />
                    <span>Slack / Float</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={format.showProjectSummaryTask}
                      onChange={() => onToggleFormat('showProjectSummaryTask')}
                      className="accent-[#201F1E] w-3.5 h-3.5"
                    />
                    <span>Project Summary</span>
                  </label>
                </div>
              </Group>
              <Group label="Layout">
                <RibbonBtn
                  icon={<GitBranch className="w-4 h-4 text-[#0078D4]" />}
                  label="Link Arrows"
                  active={format.showDependencyLines}
                  onClick={() => onToggleFormat('showDependencyLines')}
                />
                <RibbonBtn
                  icon={<Layers className="w-4 h-4 text-[#107C41]" />}
                  label="Tracking View"
                  active={viewMode === 'tracking'}
                  onClick={() => setViewMode(viewMode === 'tracking' ? 'gantt' : 'tracking')}
                />
                <RibbonBtn
                  icon={<SlidersHorizontal className="w-4 h-4" />}
                  label="Bar Info"
                  disabled={!selectedTask}
                  onClick={() => onOpenModal('taskInfo')}
                />
              </Group>
            </>
          )}
        </div>
      )}
    </header>
  );
}
