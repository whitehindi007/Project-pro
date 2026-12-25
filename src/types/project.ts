export type CalendarType = 'standard' | 'sixDay' | 'twentyFour';
export type TaskMode = 'auto' | 'manual';
export type LinkType = 'FS' | 'SS' | 'FF' | 'SF';
export type ConstraintType =
  | 'ASAP'
  | 'ALAP'
  | 'MSO'
  | 'MFO'
  | 'SNET'
  | 'SNLT'
  | 'FNET'
  | 'FNLT';
export type ResourceType = 'Work' | 'Material' | 'Cost';
export type AccrueAt = 'Start' | 'Prorated' | 'End';

export type RibbonTab = 'File' | 'Task' | 'Resource' | 'Project' | 'Report' | 'View' | 'Format';
export type ViewMode = 'gantt' | 'tracking' | 'usage' | 'resources' | 'report';
export type TableType = 'entry' | 'tracking' | 'cost';
export type ReportSubTab = 'overview' | 'cost' | 'variance';
export type ZoomLevel = 'day' | 'week' | 'month' | 'quarter';
export type MobilePane = 'split' | 'table' | 'gantt';

export type ModalType =
  | null
  | 'projectInfo'
  | 'workingTime'
  | 'setBaseline'
  | 'updateProject'
  | 'assignResources'
  | 'taskInfo'
  | 'leveling'
  | 'importJson';

export interface PredecessorLink {
  id: number; // Task ID (1-based)
  type: LinkType;
  lagDays: number; // positive = lag, negative = lead
}

export interface Resource {
  id: number;
  name: string;
  type: ResourceType;
  materialLabel?: string; // e.g., "drum", "mtr", "nos"
  initials?: string; // e.g., "SE", "ET"
  group?: string; // e.g., "Engineering", "Field Crew"
  maxUnits: number; // e.g., 100 for 100% (Work)
  stdRate: number; // ₹/hr for Work, ₹/unit for Material, 0 for Cost
  ovtRate?: number; // ₹/hr overtime rate (Work)
  costPerUse: number; // ₹
  accrueAt?: AccrueAt; // Start, Prorated, End
  baseCalendar?: CalendarType;
  unitLabel?: string; // backwards-compat alias
}

export interface ResourceAssignment {
  resourceId: number;
  units: number; // % for Work (e.g. 100), Qty for Material (e.g. 10), ₹ amount for Cost (e.g. 15000)
}

export interface TaskData {
  uid: string;
  id: number; // 1-based sequential row ID
  wbs: string;
  name: string;
  outlineLevel: number; // 1 = top-level (usually summary), 2 = subtask, etc.
  collapsed?: boolean;
  mode: TaskMode;
  duration: number; // working days (0 = milestone)
  start: string; // YYYY-MM-DD
  finish: string; // YYYY-MM-DD
  predecessors: string; // raw editable expression e.g. "2FS+2d, 3SS"
  assignments: ResourceAssignment[];
  percentComplete: number; // 0..100
  priority?: number; // 0..1000 (default 500)
  fixedCost?: number; // ₹
  notes?: string;
  constraintType?: ConstraintType;
  constraintDate?: string;
  deadlineDate?: string; // YYYY-MM-DD
  actualStart?: string; // optional override or derived
  actualFinish?: string; // optional override or derived
  baselineStart?: string;
  baselineFinish?: string;
  baselineDuration?: number;
  baselineCost?: number;
}

export interface ComputedTask extends TaskData {
  isSummary: boolean;
  isMilestone: boolean;
  parsedPredecessors: PredecessorLink[];
  resourceNames: string;
  cost: number; // Total Cost (Fixed + Resource)
  fixedCostResolved: number;
  actualCost: number;
  remainingCost: number;
  remainingDuration: number;
  actualStartResolved: string;
  actualFinishResolved: string;
  workHours: number;
  lateStart: string;
  lateFinish: string;
  totalSlack: number; // working days
  isCritical: boolean;
  varianceDays: number | null; // finish - baselineFinish in working days (+ delayed, - ahead)
  startVarianceDays: number | null;
  costVariance: number | null;
  isDelayed: boolean;
  isPastDeadline: boolean;
  hasCircularError?: boolean;
}

export interface CalendarException {
  id: string;
  name: string;
  date?: string; // backwards-compat single day
  startDate: string; // YYYY-MM-DD
  finishDate: string; // YYYY-MM-DD
  isWorking: boolean;
}

export interface ProjectSettings {
  title: string;
  startDate: string; // YYYY-MM-DD
  currentDate: string; // YYYY-MM-DD
  statusDate: string; // YYYY-MM-DD
  calendar: CalendarType;
  hoursPerDay: number;
  exceptions: CalendarException[];
  baselineSavedAt?: string;
}

export interface FormatOptions {
  showCriticalTasks: boolean;
  showBaselineBars: boolean;
  showSlack: boolean;
  showProjectSummaryTask: boolean;
  showDependencyLines: boolean;
}

export interface ProjectState {
  settings: ProjectSettings;
  tasks: TaskData[];
  resources: Resource[];
  format: FormatOptions;
}

export interface OverallocationIssue {
  resourceId: number;
  resourceName: string;
  maxUnits: number;
  peakUnits: number;
  date: string;
  taskIds: number[];
  taskNames: string[];
}
