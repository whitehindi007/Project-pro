import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CalendarException,
  CalendarType,
  ComputedTask,
  ConstraintType,
  LinkType,
  ModalType,
  OverallocationIssue,
  PredecessorLink,
  ProjectSettings,
  ProjectState,
  Resource,
  ResourceAssignment,
  TaskData,
} from '../../types/project';
import {
  formatCurrencyINR,
  formatDateShort,
  formatPredecessors,
  getCalendarLabel,
  parsePredecessors,
} from '../../engine/scheduler';

interface DialogShellProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}

function DialogShell({ title, onClose, children, footer, wide }: DialogShellProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-2.5 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`bg-white border border-[#8A8886] shadow-[0_8px_28px_rgba(0,0,0,0.22)] rounded-[3px] w-full flex flex-col max-h-[90vh] overflow-hidden ${
          wide ? 'max-w-2xl' : 'max-w-lg'
        }`}
      >
        <div className="bg-[#F3F2F1] border-b border-[#D2D0CE] px-3.5 py-2.5 flex items-center justify-between shrink-0">
          <h2 className="text-[13px] font-semibold text-[#201F1E]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1 text-[#605E5C] hover:bg-[#E1DFDD] hover:text-[#201F1E] rounded-[2px] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 overflow-y-auto flex-1 text-[12px] text-[#201F1E]">
          {children}
        </div>
        {footer && (
          <div className="bg-[#F3F2F1] border-t border-[#D2D0CE] px-3.5 py-2 flex items-center justify-end gap-2 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

const btnPrimary =
  'px-4 py-1.5 text-[12px] font-semibold bg-[#107C41] hover:bg-[#0B5C2F] text-white rounded-[2px] cursor-pointer';
const btnSecondary =
  'px-3.5 py-1.5 text-[12px] font-medium bg-white hover:bg-[#EDEBE9] text-[#201F1E] border border-[#8A8886] rounded-[2px] cursor-pointer';
const inputCls =
  'w-full h-[32px] px-2 text-[12px] bg-white border border-[#A19F9D] rounded-[2px] outline-none focus:border-[#107C41]';

interface ProjectModalsProps {
  activeModal: ModalType;
  onClose: () => void;
  settings: ProjectSettings;
  tasks: ComputedTask[];
  resources: Resource[];
  selectedUids: string[];
  selectedTask: ComputedTask | null;
  overallocations: OverallocationIssue[];
  onSaveProjectInfo: (patch: Partial<ProjectSettings>) => void;
  onSaveWorkingTime: (calendar: CalendarType, exceptions: CalendarException[]) => void;
  onSetBaseline: (scope: 'entire' | 'selected') => void;
  onClearBaseline: () => void;
  onUpdateProject: (scope: 'entire' | 'selected', throughDate: string, mode: 'exact' | 'binary') => void;
  onSaveAssignments: (taskUid: string, assignments: ResourceAssignment[]) => void;
  onSaveTaskInfo: (taskUid: string, patch: Partial<TaskData>) => void;
  onResolveOverallocation: (predId: number, succId: number) => void;
  onImportProject: (state: ProjectState) => void;
}

export function ProjectModals(props: ProjectModalsProps) {
  const { activeModal, onClose } = props;
  if (!activeModal) return null;

  switch (activeModal) {
    case 'projectInfo':
      return (
        <ProjectInfoModal
          settings={props.settings}
          selectedTask={props.selectedTask}
          tasks={props.tasks}
          onSave={(patch) => {
            props.onSaveProjectInfo(patch);
            onClose();
          }}
          onClose={onClose}
        />
      );
    case 'workingTime':
      return (
        <WorkingTimeModal
          settings={props.settings}
          onSave={(cal, exceptions) => {
            props.onSaveWorkingTime(cal, exceptions);
            onClose();
          }}
          onClose={onClose}
        />
      );
    case 'setBaseline':
      return (
        <SetBaselineModal
          settings={props.settings}
          selectedCount={props.selectedUids.length}
          onSave={(scope) => {
            props.onSetBaseline(scope);
            onClose();
          }}
          onClear={() => {
            props.onClearBaseline();
            onClose();
          }}
          onClose={onClose}
        />
      );
    case 'updateProject':
      return (
        <UpdateProjectModal
          settings={props.settings}
          selectedCount={props.selectedUids.length}
          onApply={(scope, date, mode) => {
            props.onUpdateProject(scope, date, mode);
            onClose();
          }}
          onClose={onClose}
        />
      );
    case 'assignResources':
      if (!props.selectedTask || props.selectedTask.isSummary) return null;
      return (
        <AssignResourcesModal
          task={props.selectedTask}
          resources={props.resources}
          settings={props.settings}
          onSave={(assignments) => {
            props.onSaveAssignments(props.selectedTask!.uid, assignments);
            onClose();
          }}
          onClose={onClose}
        />
      );
    case 'taskInfo':
      if (!props.selectedTask) return null;
      return (
        <TaskInfoModal
          task={props.selectedTask}
          allTasks={props.tasks}
          resources={props.resources}
          settings={props.settings}
          onSave={(patch) => {
            props.onSaveTaskInfo(props.selectedTask!.uid, patch);
            onClose();
          }}
          onClose={onClose}
        />
      );
    case 'leveling':
      return (
        <LevelingCheckModal
          overallocations={props.overallocations}
          onResolve={(predId, succId) => {
            props.onResolveOverallocation(predId, succId);
          }}
          onClose={onClose}
        />
      );
    case 'importJson':
      return (
        <ImportJsonModal
          onImport={(state) => {
            props.onImportProject(state);
            onClose();
          }}
          onClose={onClose}
        />
      );
    default:
      return null;
  }
}

// ---------- 1. Project Information ----------

function ProjectInfoModal({
  settings,
  tasks,
  onSave,
  onClose,
}: {
  settings: ProjectSettings;
  selectedTask: ComputedTask | null;
  tasks: ComputedTask[];
  onSave: (patch: Partial<ProjectSettings>) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(settings.title);
  const [startDate, setStartDate] = useState(settings.startDate);
  const [currentDate, setCurrentDate] = useState(settings.currentDate);
  const [statusDate, setStatusDate] = useState(settings.statusDate);
  const [calendar, setCalendar] = useState<CalendarType>(settings.calendar);

  const finishDate = tasks.reduce(
    (max, t) => (!t.isSummary && t.finish > max ? t.finish : max),
    startDate
  );

  return (
    <DialogShell
      title={`Project Information — ${settings.title}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={btnSecondary}>
            Cancel
          </button>
          <button
            type="button"
            onClick={() =>
              onSave({
                title: title.trim() || settings.title,
                startDate,
                currentDate,
                statusDate,
                calendar,
                hoursPerDay: calendar === 'twentyFour' ? 24 : 8,
              })
            }
            className={btnPrimary}
          >
            OK
          </button>
        </>
      }
    >
      <div className="space-y-3.5">
        <div>
          <label className="block text-[11px] font-medium text-[#605E5C] mb-1">
            Project Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={inputCls}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-[#605E5C] mb-1">
              Start date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={inputCls + ' font-mono'}
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#605E5C] mb-1">
              Calculated Finish date
            </label>
            <input
              type="text"
              readOnly
              value={formatDateShort(finishDate)}
              className={inputCls + ' bg-[#F3F2F1] text-[#605E5C] font-mono'}
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#605E5C] mb-1">
              Current date
            </label>
            <input
              type="date"
              value={currentDate}
              onChange={(e) => setCurrentDate(e.target.value)}
              className={inputCls + ' font-mono'}
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#605E5C] mb-1">
              Status date
            </label>
            <input
              type="date"
              value={statusDate}
              onChange={(e) => setStatusDate(e.target.value)}
              className={inputCls + ' font-mono'}
            />
          </div>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-[#605E5C] mb-1">
            Calendar
          </label>
          <select
            value={calendar}
            onChange={(e) => setCalendar(e.target.value as CalendarType)}
            className={inputCls}
          >
            <option value="standard">Standard (8h Mon–Fri)</option>
            <option value="sixDay">6-Day Construction Site (Mon–Sat)</option>
            <option value="twentyFour">24 Hours (All 7 Days)</option>
          </select>
        </div>
        <div className="p-2.5 bg-[#FAF9F8] border border-[#E1DFDD] rounded-[2px] text-[11px] text-[#605E5C]">
          Schedule from: <strong className="text-[#201F1E]">Project Start Date</strong>. Changing Start Date or Calendar automatically recalculates all Auto Scheduled tasks and Summary rollups.
        </div>
      </div>
    </DialogShell>
  );
}

// ---------- 2. Change Working Time ----------

function WorkingTimeModal({
  settings,
  onSave,
  onClose,
}: {
  settings: ProjectSettings;
  onSave: (calendar: CalendarType, exceptions: CalendarException[]) => void;
  onClose: () => void;
}) {
  const [calendar, setCalendar] = useState<CalendarType>(settings.calendar);
  const [wtTab, setWtTab] = useState<'exceptions' | 'workweeks'>('exceptions');
  const [exceptions, setExceptions] = useState<CalendarException[]>(() =>
    settings.exceptions.map((ex) => ({
      ...ex,
      startDate: ex.startDate || ex.date || '2026-08-15',
      finishDate: ex.finishDate || ex.startDate || ex.date || '2026-08-15',
    }))
  );
  const [exName, setExName] = useState('');
  const [exStart, setExStart] = useState('2026-07-15');
  const [exFinish, setExFinish] = useState('2026-07-15');
  const [exWorking, setExWorking] = useState(false);

  const addEx = () => {
    if (!exName.trim() || !exStart) return;
    const end = exFinish && exFinish >= exStart ? exFinish : exStart;
    setExceptions((prev) => [
      ...prev,
      {
        id: `ex-${Date.now()}`,
        name: exName.trim(),
        date: exStart,
        startDate: exStart,
        finishDate: end,
        isWorking: exWorking,
      },
    ]);
    setExName('');
  };

  const workWeekRows = [
    { day: 'Monday', work: true },
    { day: 'Tuesday', work: true },
    { day: 'Wednesday', work: true },
    { day: 'Thursday', work: true },
    { day: 'Friday', work: true },
    { day: 'Saturday', work: calendar === 'sixDay' || calendar === 'twentyFour' },
    { day: 'Sunday', work: calendar === 'twentyFour' },
  ];

  const hoursLabel =
    calendar === 'twentyFour' ? '00:00 – 24:00 (24 hrs)' : '09:00–13:00, 14:00–18:00 (8 hrs)';

  return (
    <DialogShell
      title="Change Working Time"
      wide
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={btnSecondary}>
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSave(calendar, exceptions)}
            className={btnPrimary}
          >
            OK
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="block text-[11px] font-medium text-[#605E5C] mb-1">
            For calendar
          </label>
          <select
            value={calendar}
            onChange={(e) => setCalendar(e.target.value as CalendarType)}
            className={inputCls}
          >
            <option value="standard">Standard (Mon–Fri, 8h)</option>
            <option value="sixDay">6-Day Construction Site (Mon–Sat, 8h)</option>
            <option value="twentyFour">24 Hours (All 7 days)</option>
          </select>
        </div>

        <div className="p-2.5 bg-[#FAF9F8] border border-[#E1DFDD] rounded-[2px] flex items-center gap-2 text-[11px]">
          <Calendar className="w-4 h-4 text-[#107C41] shrink-0" />
          <span>
            Active Pattern: <strong>{getCalendarLabel(calendar)}</strong>. Exceptions skip working days automatically in the scheduling engine.
          </span>
        </div>

        {/* MS Project Tabs: Exceptions | Work Weeks */}
        <div className="flex border-b border-[#D2D0CE] -mx-4 px-4 gap-1">
          <button
            type="button"
            onClick={() => setWtTab('exceptions')}
            className={`px-3 py-1.5 text-[12px] border-b-2 cursor-pointer transition-colors ${
              wtTab === 'exceptions'
                ? 'border-[#107C41] text-[#107C41] font-semibold'
                : 'border-transparent text-[#605E5C] hover:text-[#201F1E]'
            }`}
          >
            Exceptions ({exceptions.length})
          </button>
          <button
            type="button"
            onClick={() => setWtTab('workweeks')}
            className={`px-3 py-1.5 text-[12px] border-b-2 cursor-pointer transition-colors ${
              wtTab === 'workweeks'
                ? 'border-[#107C41] text-[#107C41] font-semibold'
                : 'border-transparent text-[#605E5C] hover:text-[#201F1E]'
            }`}
          >
            Work Weeks
          </button>
        </div>

        {wtTab === 'exceptions' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
              <div className="sm:col-span-4">
                <label className="block text-[10px] text-[#605E5C] mb-0.5">Holiday / Exception Name</label>
                <input
                  type="text"
                  placeholder="e.g. Diwali, Site Shutdown"
                  value={exName}
                  onChange={(e) => setExName(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[10px] text-[#605E5C] mb-0.5">Start Date</label>
                <input
                  type="date"
                  value={exStart}
                  onChange={(e) => {
                    setExStart(e.target.value);
                    if (exFinish < e.target.value) setExFinish(e.target.value);
                  }}
                  className={inputCls + ' font-mono'}
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[10px] text-[#605E5C] mb-0.5">Finish Date</label>
                <input
                  type="date"
                  min={exStart}
                  value={exFinish}
                  onChange={(e) => setExFinish(e.target.value)}
                  className={inputCls + ' font-mono'}
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={addEx}
                  className="w-full h-[32px] bg-[#107C41] hover:bg-[#0B5C2F] text-white rounded-[2px] text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-[11px] text-[#605E5C] cursor-pointer">
              <input
                type="checkbox"
                checked={exWorking}
                onChange={(e) => setExWorking(e.target.checked)}
                className="accent-[#107C41]"
              />
              <span>Mark as special Working Day override (unchecked = Non-working holiday)</span>
            </label>

            <div className="border border-[#D2D0CE] rounded-[2px] overflow-x-auto">
              <table className="w-full border-collapse text-[12px] min-w-[440px]">
                <thead className="bg-[#F3F2F1] text-[11px] text-[#323130]">
                  <tr>
                    <th className="py-1.5 px-2 text-left border-b border-[#D2D0CE]">Name</th>
                    <th className="py-1.5 px-2 text-left border-b border-[#D2D0CE] w-[94px]">Start</th>
                    <th className="py-1.5 px-2 text-left border-b border-[#D2D0CE] w-[94px]">Finish</th>
                    <th className="py-1.5 px-2 text-left border-b border-[#D2D0CE] w-[96px]">Type</th>
                    <th className="py-1.5 px-2 text-center border-b border-[#D2D0CE] w-[46px]">Del</th>
                  </tr>
                </thead>
                <tbody>
                  {exceptions.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-4 text-center text-[#605E5C] text-[11px]">
                        No holidays or calendar exceptions defined.
                      </td>
                    </tr>
                  ) : (
                    [...exceptions]
                      .sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''))
                      .map((ex) => (
                        <tr key={ex.id} className="border-b border-[#E1DFDD] last:border-b-0">
                          <td className="py-1.5 px-2 font-medium">{ex.name}</td>
                          <td className="py-1.5 px-2 font-mono text-[11px]">
                            {formatDateShort(ex.startDate || ex.date)}
                          </td>
                          <td className="py-1.5 px-2 font-mono text-[11px]">
                            {formatDateShort(ex.finishDate || ex.startDate || ex.date)}
                          </td>
                          <td className="py-1.5 px-2 text-[11px]">
                            {ex.isWorking ? (
                              <span className="text-[#107C41] font-medium">Working</span>
                            ) : (
                              <span className="text-[#C4314B] font-medium">Holiday</span>
                            )}
                          </td>
                          <td className="py-1.5 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => setExceptions((p) => p.filter((x) => x.id !== ex.id))}
                              className="p-1 text-[#8A8886] hover:text-[#C4314B] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {wtTab === 'workweeks' && (
          <div className="space-y-3">
            <div className="border border-[#D2D0CE] rounded-[2px] overflow-hidden">
              <table className="w-full border-collapse text-[12px]">
                <thead className="bg-[#F3F2F1] text-[11px] text-[#323130]">
                  <tr>
                    <th className="py-2 px-3 text-left border-b border-[#D2D0CE] w-[140px]">Day</th>
                    <th className="py-2 px-3 text-left border-b border-[#D2D0CE] w-[110px]">Status</th>
                    <th className="py-2 px-3 text-left border-b border-[#D2D0CE]">Working Hours</th>
                  </tr>
                </thead>
                <tbody>
                  {workWeekRows.map((row) => (
                    <tr
                      key={row.day}
                      className={`border-b border-[#E1DFDD] last:border-b-0 ${
                        row.work ? 'bg-white' : 'bg-[#F3F2F1]/70 text-[#8A8886]'
                      }`}
                    >
                      <td className="py-2 px-3 font-medium">{row.day}</td>
                      <td className="py-2 px-3 text-[11px]">
                        {row.work ? (
                          <span className="text-[#107C41] font-semibold">Working</span>
                        ) : (
                          <span>Nonworking</span>
                        )}
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px]">
                        {row.work ? hoursLabel : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-[#605E5C]">
              Default summary: <strong>{calendar === 'twentyFour' ? '168 hrs/week' : calendar === 'sixDay' ? '48 hrs/week (Indian site standard)' : '40 hrs/week (Office standard)'}</strong>.
            </p>
          </div>
        )}
      </div>
    </DialogShell>
  );
}

// ---------- 3. Set Baseline ----------

function SetBaselineModal({
  settings,
  selectedCount,
  onSave,
  onClear,
  onClose,
}: {
  settings: ProjectSettings;
  selectedCount: number;
  onSave: (scope: 'entire' | 'selected') => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const [scope, setScope] = useState<'entire' | 'selected'>('entire');

  return (
    <DialogShell
      title="Set Baseline"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClear}
            className="mr-auto px-3 py-1.5 text-[11px] font-medium text-[#A4262C] hover:bg-[#FDE7E9] rounded-[2px] cursor-pointer"
          >
            Clear Baseline
          </button>
          <button type="button" onClick={onClose} className={btnSecondary}>
            Cancel
          </button>
          <button type="button" onClick={() => onSave(scope)} className={btnPrimary}>
            OK
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-[#323130] leading-relaxed">
          Saving a baseline locks current <strong>Start</strong>, <strong>Finish</strong>, <strong>Duration</strong>, and <strong>Cost</strong> values so you can track schedule variance in the <strong>Tracking Gantt</strong> view.
        </p>
        <div className="text-[11px] text-[#605E5C]">
          Last saved baseline:{' '}
          <span className="font-mono font-medium text-[#201F1E]">
            {settings.baselineSavedAt ? formatDateShort(settings.baselineSavedAt) : 'None'}
          </span>
        </div>
        <div className="space-y-2 pt-1">
          <label className="flex items-center gap-2 p-2.5 border border-[#D2D0CE] rounded-[2px] cursor-pointer hover:bg-[#FAF9F8]">
            <input
              type="radio"
              name="blScope"
              checked={scope === 'entire'}
              onChange={() => setScope('entire')}
              className="accent-[#107C41]"
            />
            <div>
              <div className="font-semibold">Entire project</div>
              <div className="text-[11px] text-[#605E5C]">Snapshot all tasks and summary phases</div>
            </div>
          </label>
          <label
            className={`flex items-center gap-2 p-2.5 border border-[#D2D0CE] rounded-[2px] ${
              selectedCount === 0 ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:bg-[#FAF9F8]'
            }`}
          >
            <input
              type="radio"
              name="blScope"
              disabled={selectedCount === 0}
              checked={scope === 'selected'}
              onChange={() => setScope('selected')}
              className="accent-[#107C41]"
            />
            <div>
              <div className="font-semibold">Selected tasks ({selectedCount})</div>
              <div className="text-[11px] text-[#605E5C]">Lock baseline only for checked/selected rows</div>
            </div>
          </label>
        </div>
      </div>
    </DialogShell>
  );
}

// ---------- 4. Update Project ----------

function UpdateProjectModal({
  settings,
  selectedCount,
  onApply,
  onClose,
}: {
  settings: ProjectSettings;
  selectedCount: number;
  onApply: (scope: 'entire' | 'selected', throughDate: string, mode: 'exact' | 'binary') => void;
  onClose: () => void;
}) {
  const [throughDate, setThroughDate] = useState(settings.statusDate);
  const [mode, setMode] = useState<'exact' | 'binary'>('exact');
  const [scope, setScope] = useState<'entire' | 'selected'>('entire');

  return (
    <DialogShell
      title="Update Project"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={btnSecondary}>
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onApply(scope, throughDate, mode)}
            className={btnPrimary}
          >
            OK
          </button>
        </>
      }
    >
      <div className="space-y-3.5">
        <div>
          <label className="block text-[11px] font-medium text-[#605E5C] mb-1">
            Update work as complete through
          </label>
          <input
            type="date"
            value={throughDate}
            onChange={(e) => setThroughDate(e.target.value)}
            className={inputCls + ' font-mono'}
          />
        </div>
        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-[#605E5C]">Calculation Mode</div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="updMode"
              checked={mode === 'exact'}
              onChange={() => setMode('exact')}
              className="accent-[#107C41]"
            />
            <span>Set 0% – 100% complete (proportional to Status Date)</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="updMode"
              checked={mode === 'binary'}
              onChange={() => setMode('binary')}
              className="accent-[#107C41]"
            />
            <span>Set 0% or 100% complete only (finished tasks = 100%)</span>
          </label>
        </div>
        <div className="space-y-1.5 pt-2 border-t border-[#E1DFDD]">
          <div className="text-[11px] font-medium text-[#605E5C]">For</div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="updScope"
                checked={scope === 'entire'}
                onChange={() => setScope('entire')}
                className="accent-[#107C41]"
              />
              <span>Entire project</span>
            </label>
            <label
              className={`flex items-center gap-1.5 ${
                selectedCount === 0 ? 'opacity-50' : 'cursor-pointer'
              }`}
            >
              <input
                type="radio"
                name="updScope"
                disabled={selectedCount === 0}
                checked={scope === 'selected'}
                onChange={() => setScope('selected')}
                className="accent-[#107C41]"
              />
              <span>Selected tasks ({selectedCount})</span>
            </label>
          </div>
        </div>
      </div>
    </DialogShell>
  );
}

// ---------- 5. Assign Resources ----------

function AssignResourcesModal({
  task,
  resources,
  settings,
  onSave,
  onClose,
}: {
  task: ComputedTask;
  resources: Resource[];
  settings: ProjectSettings;
  onSave: (assignments: ResourceAssignment[]) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<Map<number, number>>(() => {
    const m = new Map<number, number>();
    task.assignments.forEach((a) => m.set(a.resourceId, a.units));
    return m;
  });

  const hoursPerDay = settings.calendar === 'twentyFour' ? 24 : settings.hoursPerDay || 8;

  const toggle = (res: Resource) => {
    setDraft((prev) => {
      const next = new Map(prev);
      if (next.has(res.id)) {
        next.delete(res.id);
      } else {
        next.set(res.id, res.type === 'Work' ? 100 : res.type === 'Material' ? 1 : 5000);
      }
      return next;
    });
  };

  const setUnits = (resId: number, val: number) => {
    setDraft((prev) => {
      const next = new Map(prev);
      next.set(resId, Math.max(0, val));
      return next;
    });
  };

  const calcCost = (res: Resource, units: number) => {
    if (res.type === 'Work') {
      return (task.isMilestone ? 0 : task.duration) * hoursPerDay * (units / 100) * res.stdRate + (res.costPerUse || 0);
    }
    if (res.type === 'Material') return units * res.stdRate + (res.costPerUse || 0);
    return units;
  };

  let totalPreview = 0;
  resources.forEach((r) => {
    if (draft.has(r.id)) totalPreview += calcCost(r, draft.get(r.id)!);
  });

  return (
    <DialogShell
      title="Assign Resources"
      wide
      onClose={onClose}
      footer={
        <>
          <span className="mr-auto text-[12px] font-mono font-semibold text-[#107C41] tabular-nums">
            Estimated Task Cost: {formatCurrencyINR(totalPreview)}
          </span>
          <button type="button" onClick={onClose} className={btnSecondary}>
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              const out: ResourceAssignment[] = [];
              draft.forEach((units, resourceId) => {
                if (units > 0) out.push({ resourceId, units });
              });
              onSave(out);
            }}
            className={btnPrimary}
          >
            Assign
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="p-2 bg-[#FAF9F8] border border-[#E1DFDD] rounded-[2px]">
          <span className="text-[11px] text-[#605E5C]">Task: </span>
          <strong className="text-[#201F1E]">
            #{task.id} {task.name}
          </strong>
          <span className="text-[11px] text-[#605E5C] ml-2">
            ({task.duration}d)
          </span>
        </div>

        <div className="border border-[#D2D0CE] rounded-[2px] overflow-x-auto">
          <table className="w-full border-collapse text-[12px] min-w-[440px]">
            <thead className="bg-[#F3F2F1] text-[11px] text-[#323130]">
              <tr>
                <th className="py-1.5 px-2 w-[36px] border-b border-[#D2D0CE]" />
                <th className="py-1.5 px-2 text-left border-b border-[#D2D0CE]">Resource Name</th>
                <th className="py-1.5 px-2 text-left border-b border-[#D2D0CE] w-[72px]">Type</th>
                <th className="py-1.5 px-2 text-right border-b border-[#D2D0CE] w-[124px]">Units / Qty / ₹</th>
                <th className="py-1.5 px-2 text-right border-b border-[#D2D0CE] w-[96px]">Cost (₹)</th>
              </tr>
            </thead>
            <tbody>
              {resources.map((res) => {
                const checked = draft.has(res.id);
                const units = draft.get(res.id) ?? 0;
                return (
                  <tr
                    key={res.id}
                    className={`border-b border-[#E1DFDD] last:border-b-0 ${checked ? 'bg-[#E6F4EA]/60' : ''}`}
                  >
                    <td className="py-2 px-2 text-center">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggle(res)}
                        className="w-3.5 h-3.5 accent-[#107C41] cursor-pointer"
                      />
                    </td>
                    <td className="py-2 px-2 font-medium cursor-pointer" onClick={() => toggle(res)}>
                      {res.name}
                      {res.type !== 'Cost' && (
                        <span className="block text-[10px] text-[#605E5C] font-normal font-mono">
                          ₹{res.stdRate}/{res.type === 'Work' ? 'hr' : res.unitLabel || 'unit'}
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-2 text-[11px] text-[#605E5C]">{res.type}</td>
                    <td className="py-2 px-2 text-right">
                      {checked ? (
                        <div className="flex items-center justify-end gap-1">
                          <input
                            type="number"
                            min={0}
                            step={res.type === 'Work' ? 50 : res.type === 'Cost' ? 500 : 1}
                            value={units}
                            onChange={(e) => setUnits(res.id, Number(e.target.value) || 0)}
                            className="w-[74px] h-[26px] px-1.5 text-right font-mono text-[11px] bg-white border border-[#107C41] rounded-[2px]"
                          />
                          <span className="text-[10px] text-[#605E5C] w-[26px] text-left">
                            {res.type === 'Work' ? '%' : res.type === 'Material' ? res.unitLabel || 'u' : '₹'}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[#A19F9D]">—</span>
                      )}
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-[11px] tabular-nums font-medium">
                      {checked ? formatCurrencyINR(calcCost(res, units)) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </DialogShell>
  );
}

// ---------- 6. Task Information (Tabbed Dialog) ----------

function TaskInfoModal({
  task,
  allTasks,
  resources,
  settings,
  onSave,
  onClose,
}: {
  task: ComputedTask;
  allTasks: ComputedTask[];
  resources: Resource[];
  settings: ProjectSettings;
  onSave: (patch: Partial<TaskData>) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'general' | 'predecessors' | 'resources' | 'advanced' | 'notes'>('general');
  const [name, setName] = useState(task.name);
  const [duration, setDuration] = useState(task.duration);
  const [percentComplete, setPercentComplete] = useState(task.percentComplete);
  const [priority, setPriority] = useState(task.priority ?? 500);
  const [fixedCost, setFixedCost] = useState(task.fixedCost ?? 0);
  const [mode, setMode] = useState(task.mode);
  const [start, setStart] = useState(task.start);
  const [notes, setNotes] = useState(task.notes || '');
  const [links, setLinks] = useState<PredecessorLink[]>(() => parsePredecessors(task.predecessors));
  const [constraintType, setConstraintType] = useState<ConstraintType>(task.constraintType || 'ASAP');
  const [constraintDate, setConstraintDate] = useState(task.constraintDate || task.start);
  const [deadlineDate, setDeadlineDate] = useState(task.deadlineDate || '');
  const [asnDraft, setAsnDraft] = useState<Map<number, number>>(() => {
    const m = new Map<number, number>();
    task.assignments.forEach((a) => m.set(a.resourceId, a.units));
    return m;
  });

  const hoursPerDay = settings.calendar === 'twentyFour' ? 24 : settings.hoursPerDay || 8;
  const otherTasks = allTasks.filter((t) => t.id !== task.id);

  const calcResCost = (res: Resource, units: number) => {
    if (res.type === 'Work') {
      return (duration <= 0 ? 0 : duration) * hoursPerDay * (units / 100) * res.stdRate + (res.costPerUse || 0);
    }
    if (res.type === 'Material') return units * res.stdRate + (res.costPerUse || 0);
    return units;
  };

  let liveTotalCost = Math.max(0, fixedCost);
  resources.forEach((r) => {
    if (asnDraft.has(r.id)) liveTotalCost += calcResCost(r, asnDraft.get(r.id)!);
  });

  const addLink = () => {
    const candidate = otherTasks.find((t) => !links.some((l) => l.id === t.id));
    if (!candidate) return;
    setLinks((prev) => [...prev, { id: candidate.id, type: 'FS', lagDays: 0 }]);
  };

  const handleSave = () => {
    const assignments: ResourceAssignment[] = [];
    asnDraft.forEach((units, resourceId) => {
      if (units > 0) assignments.push({ resourceId, units });
    });

    onSave({
      name: name.trim() || task.name,
      duration: task.isSummary ? task.duration : Math.max(0, duration),
      percentComplete: task.isSummary ? task.percentComplete : Math.max(0, Math.min(100, percentComplete)),
      priority: Math.max(0, Math.min(1000, priority)),
      fixedCost: task.isSummary ? task.fixedCost : Math.max(0, fixedCost),
      mode: task.isSummary ? 'auto' : mode,
      start: mode === 'manual' ? start : task.start,
      notes,
      predecessors: task.isSummary ? task.predecessors : formatPredecessors(links),
      assignments: task.isSummary ? task.assignments : assignments,
      constraintType,
      constraintDate: constraintType === 'ASAP' || constraintType === 'ALAP' ? undefined : constraintDate,
      deadlineDate: deadlineDate || undefined,
    });
  };

  return (
    <DialogShell
      title={`Task Information — #${task.id} ${task.name}`}
      wide
      onClose={onClose}
      footer={
        <>
          <span className="mr-auto text-[11px] font-mono text-[#605E5C] tabular-nums hidden sm:inline">
            Live Cost: <strong className="text-[#107C41]">{formatCurrencyINR(liveTotalCost)}</strong>
          </span>
          <button type="button" onClick={onClose} className={btnSecondary}>
            Cancel
          </button>
          <button type="button" onClick={handleSave} className={btnPrimary}>
            OK
          </button>
        </>
      }
    >
      {/* Exact 5 MS Project Tabs */}
      <div className="flex border-b border-[#D2D0CE] mb-4 -mx-4 px-4 gap-0.5 overflow-x-auto no-scrollbar">
        {[
          { id: 'general' as const, label: 'General' },
          { id: 'predecessors' as const, label: `Predecessors (${links.length})` },
          { id: 'resources' as const, label: `Resources (${asnDraft.size})` },
          { id: 'advanced' as const, label: 'Advanced' },
          { id: 'notes' as const, label: 'Notes' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 text-[12px] border-b-2 whitespace-nowrap cursor-pointer transition-colors ${
              tab === t.id
                ? 'border-[#107C41] text-[#107C41] font-semibold'
                : 'border-transparent text-[#605E5C] hover:text-[#201F1E]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'general' && (
        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-medium text-[#605E5C] mb-1">Task Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#605E5C] mb-1">
                Duration (Days)
              </label>
              <input
                type="number"
                min={0}
                disabled={task.isSummary}
                value={duration}
                onChange={(e) => setDuration(Math.max(0, Number(e.target.value) || 0))}
                className={inputCls + ' font-mono disabled:bg-[#F3F2F1]'}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#605E5C] mb-1">
                % Complete
              </label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={task.isSummary}
                value={percentComplete}
                onChange={(e) =>
                  setPercentComplete(Math.max(0, Math.min(100, Number(e.target.value) || 0)))
                }
                className={inputCls + ' font-mono disabled:bg-[#F3F2F1]'}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#605E5C] mb-1">
                Priority (0–1000)
              </label>
              <input
                type="number"
                min={0}
                max={1000}
                step={10}
                value={priority}
                onChange={(e) => setPriority(Math.max(0, Math.min(1000, Number(e.target.value) || 0)))}
                className={inputCls + ' font-mono'}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#605E5C] mb-1">
                Schedule Mode
              </label>
              <select
                disabled={task.isSummary}
                value={mode}
                onChange={(e) => setMode(e.target.value as 'auto' | 'manual')}
                className={inputCls + ' disabled:bg-[#F3F2F1]'}
              >
                <option value="auto">Auto Scheduled</option>
                <option value="manual">Manually Scheduled</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#605E5C] mb-1">Start</label>
              <input
                type="date"
                disabled={task.isSummary || mode === 'auto'}
                value={mode === 'manual' ? start : task.start}
                onChange={(e) => setStart(e.target.value)}
                className={inputCls + ' font-mono disabled:bg-[#F3F2F1]'}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#605E5C] mb-1">Finish</label>
              <input
                type="text"
                readOnly
                value={formatDateShort(task.finish)}
                className={inputCls + ' font-mono bg-[#F3F2F1] text-[#605E5C]'}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#605E5C] mb-1">Fixed Cost (₹)</label>
              <input
                type="number"
                min={0}
                disabled={task.isSummary}
                value={fixedCost}
                onChange={(e) => setFixedCost(Math.max(0, Number(e.target.value) || 0))}
                className={inputCls + ' font-mono disabled:bg-[#F3F2F1]'}
              />
            </div>
          </div>

          {!task.isSummary && (
            <label className="flex items-center gap-2 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={duration === 0}
                onChange={(e) => setDuration(e.target.checked ? 0 : 1)}
                className="accent-[#107C41]"
              />
              <span>Mark task as Milestone (0d duration)</span>
            </label>
          )}
        </div>
      )}

      {tab === 'predecessors' && (
        <div className="space-y-3">
          {task.isSummary ? (
            <p className="text-[#605E5C]">
              Summary tasks automatically roll up dates from subtasks. Edit predecessors on individual subtasks.
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#605E5C]">
                  Supports FS, SS, FF, SF links with lag (+2d) or lead (-1d).
                </span>
                <button
                  type="button"
                  onClick={addLink}
                  className="px-2.5 py-1 bg-[#107C41] text-white text-[11px] font-medium rounded-[2px] flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Link</span>
                </button>
              </div>
              <div className="border border-[#D2D0CE] rounded-[2px] overflow-x-auto">
                <table className="w-full border-collapse text-[12px] min-w-[420px]">
                  <thead className="bg-[#F3F2F1] text-[11px]">
                    <tr>
                      <th className="py-1.5 px-2 text-left border-b border-[#D2D0CE]">Predecessor Task</th>
                      <th className="py-1.5 px-2 text-left border-b border-[#D2D0CE] w-[96px]">Type</th>
                      <th className="py-1.5 px-2 text-right border-b border-[#D2D0CE] w-[90px]">Lag (Days)</th>
                      <th className="py-1.5 px-2 w-[42px] border-b border-[#D2D0CE]" />
                    </tr>
                  </thead>
                  <tbody>
                    {links.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-4 text-center text-[#605E5C] text-[11px]">
                          No predecessors linked. Task starts at Project Start Date.
                        </td>
                      </tr>
                    ) : (
                      links.map((l, idx) => (
                        <tr key={idx} className="border-b border-[#E1DFDD] last:border-b-0">
                          <td className="py-1.5 px-2">
                            <select
                              value={l.id}
                              onChange={(e) => {
                                const id = Number(e.target.value);
                                setLinks((p) => p.map((x, i) => (i === idx ? { ...x, id } : x)));
                              }}
                              className="w-full h-[28px] px-1 border border-[#D2D0CE] rounded-[2px] text-[11px]"
                            >
                              {otherTasks.map((ot) => (
                                <option key={ot.id} value={ot.id}>
                                  {ot.id} — {ot.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-1.5 px-2">
                            <select
                              value={l.type}
                              onChange={(e) => {
                                const type = e.target.value as LinkType;
                                setLinks((p) => p.map((x, i) => (i === idx ? { ...x, type } : x)));
                              }}
                              className="w-full h-[28px] px-1 border border-[#D2D0CE] rounded-[2px] text-[11px] font-mono"
                            >
                              <option value="FS">FS</option>
                              <option value="SS">SS</option>
                              <option value="FF">FF</option>
                              <option value="SF">SF</option>
                            </select>
                          </td>
                          <td className="py-1.5 px-2">
                            <input
                              type="number"
                              value={l.lagDays}
                              onChange={(e) => {
                                const lagDays = parseInt(e.target.value, 10) || 0;
                                setLinks((p) => p.map((x, i) => (i === idx ? { ...x, lagDays } : x)));
                              }}
                              className="w-full h-[28px] px-1.5 text-right border border-[#D2D0CE] rounded-[2px] font-mono text-[11px]"
                            />
                          </td>
                          <td className="py-1.5 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => setLinks((p) => p.filter((_, i) => i !== idx))}
                              className="p-1 text-[#8A8886] hover:text-[#C4314B] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'resources' && (
        <div className="space-y-2">
          {task.isSummary ? (
            <p className="text-[#605E5C]">
              Assign resources to individual subtasks rather than summary tasks to avoid double-counting cost.
            </p>
          ) : (
            <div className="border border-[#D2D0CE] rounded-[2px] overflow-x-auto">
              <table className="w-full border-collapse text-[12px] min-w-[420px]">
                <thead className="bg-[#F3F2F1] text-[11px]">
                  <tr>
                    <th className="py-1.5 px-2 w-[34px] border-b border-[#D2D0CE]" />
                    <th className="py-1.5 px-2 text-left border-b border-[#D2D0CE]">Resource Name</th>
                    <th className="py-1.5 px-2 text-left border-b border-[#D2D0CE] w-[68px]">Type</th>
                    <th className="py-1.5 px-2 text-right border-b border-[#D2D0CE] w-[112px]">Units</th>
                    <th className="py-1.5 px-2 text-right border-b border-[#D2D0CE] w-[96px]">Cost (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {resources.map((res) => {
                    const checked = asnDraft.has(res.id);
                    const units = asnDraft.get(res.id) ?? 0;
                    return (
                      <tr key={res.id} className={`border-b border-[#E1DFDD] last:border-b-0 ${checked ? 'bg-[#E6F4EA]/60' : ''}`}>
                        <td className="py-2 px-2 text-center">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              setAsnDraft((prev) => {
                                const next = new Map(prev);
                                if (next.has(res.id)) next.delete(res.id);
                                else next.set(res.id, res.type === 'Work' ? 100 : res.type === 'Material' ? 1 : 5000);
                                return next;
                              });
                            }}
                            className="accent-[#107C41] cursor-pointer"
                          />
                        </td>
                        <td className="py-2 px-2 font-medium">{res.name}</td>
                        <td className="py-2 px-2 text-[11px] text-[#605E5C]">{res.type}</td>
                        <td className="py-2 px-2 text-right">
                          {checked ? (
                            <div className="flex items-center justify-end gap-1">
                              <input
                                type="number"
                                min={0}
                                value={units}
                                onChange={(e) => {
                                  const v = Number(e.target.value) || 0;
                                  setAsnDraft((p) => {
                                    const next = new Map(p);
                                    next.set(res.id, v);
                                    return next;
                                  });
                                }}
                                className="w-[68px] h-[26px] px-1.5 text-right border border-[#107C41] rounded-[2px] font-mono text-[11px]"
                              />
                              <span className="text-[10px] text-[#605E5C] w-[26px] text-left">
                                {res.type === 'Work' ? '%' : res.type === 'Material' ? res.materialLabel || res.unitLabel || 'u' : '₹'}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[#A19F9D]">—</span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-[11px] tabular-nums font-medium">
                          {checked ? formatCurrencyINR(calcResCost(res, units)) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'advanced' && (
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#605E5C] mb-1">
                Constraint Type
              </label>
              <select
                disabled={task.isSummary}
                value={constraintType}
                onChange={(e) => setConstraintType(e.target.value as ConstraintType)}
                className={inputCls + ' disabled:bg-[#F3F2F1]'}
              >
                <option value="ASAP">As Soon As Possible</option>
                <option value="ALAP">As Late As Possible</option>
                <option value="MSO">Must Start On</option>
                <option value="MFO">Must Finish On</option>
                <option value="SNET">Start No Earlier Than</option>
                <option value="SNLT">Start No Later Than</option>
                <option value="FNET">Finish No Earlier Than</option>
                <option value="FNLT">Finish No Later Than</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#605E5C] mb-1">
                Constraint Date
              </label>
              <input
                type="date"
                disabled={task.isSummary || constraintType === 'ASAP' || constraintType === 'ALAP'}
                value={constraintDate}
                onChange={(e) => setConstraintDate(e.target.value)}
                className={inputCls + ' font-mono disabled:bg-[#F3F2F1]'}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#605E5C] mb-1">
                Deadline (Shows green arrow on Gantt)
              </label>
              <div className="flex gap-1.5">
                <input
                  type="date"
                  value={deadlineDate}
                  onChange={(e) => setDeadlineDate(e.target.value)}
                  className={inputCls + ' font-mono'}
                />
                {deadlineDate && (
                  <button
                    type="button"
                    onClick={() => setDeadlineDate('')}
                    className="px-2 text-[11px] border border-[#D2D0CE] rounded-[2px] text-[#605E5C] hover:bg-[#EDEBE9] cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#605E5C] mb-1">
                WBS Code
              </label>
              <input
                type="text"
                readOnly
                value={task.wbs}
                className={inputCls + ' font-mono bg-[#F3F2F1] text-[#323130] font-semibold'}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 bg-[#FAF9F8] border border-[#E1DFDD] rounded-[2px] font-mono text-[11px]">
            <div>
              <div className="text-[#605E5C] font-sans">WBS</div>
              <div className="font-semibold mt-0.5">{task.wbs}</div>
            </div>
            <div>
              <div className="text-[#605E5C] font-sans">Total Slack / Float</div>
              <div className="font-semibold mt-0.5">{task.totalSlack}d</div>
            </div>
            <div>
              <div className="text-[#605E5C] font-sans">Critical Path</div>
              <div className={`font-semibold mt-0.5 ${task.isCritical ? 'text-[#C4314B]' : 'text-[#107C41]'}`}>
                {task.isCritical ? 'Yes (0d Float)' : 'No'}
              </div>
            </div>
            <div>
              <div className="text-[#605E5C] font-sans">Deadline Status</div>
              <div className={`font-semibold mt-0.5 ${task.isPastDeadline ? 'text-[#C4314B]' : 'text-[#605E5C]'}`}>
                {!task.deadlineDate ? 'None' : task.isPastDeadline ? 'Missed' : 'On Time'}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'notes' && (
        <div className="space-y-2">
          <label className="block text-[11px] font-medium text-[#605E5C]">
            Site Remarks & Task Notes
          </label>
          <textarea
            rows={7}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Record Railway SSE approvals, drawing references, safety permits, material test certificates, or interview notes..."
            className="w-full p-2.5 text-[12px] border border-[#A19F9D] rounded-[2px] outline-none focus:border-[#107C41] leading-relaxed"
          />
        </div>
      )}
    </DialogShell>
  );
}

// ---------- 7. Resource Leveling Check ----------

function LevelingCheckModal({
  overallocations,
  onResolve,
  onClose,
}: {
  overallocations: OverallocationIssue[];
  onResolve: (predId: number, succId: number) => void;
  onClose: () => void;
}) {
  return (
    <DialogShell
      title="Resource Leveling Check"
      wide
      onClose={onClose}
      footer={
        <button type="button" onClick={onClose} className={btnPrimary}>
          Close
        </button>
      }
    >
      {overallocations.length === 0 ? (
        <div className="py-6 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-[#107C41] mx-auto" />
          <div className="font-semibold text-[14px] text-[#201F1E]">
            No Resource Overallocations Detected
          </div>
          <p className="text-[12px] text-[#605E5C] max-w-md mx-auto">
            All Work resources stay within their Max Units (%) limits across every scheduled working day.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="p-2.5 bg-[#FFF5F5] border border-[#F3BFC3] rounded-[2px] flex items-start gap-2 text-[11px] text-[#A4262C]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              <strong>{overallocations.length} resource(s)</strong> exceed Max Units on overlapping tasks. In MS Project, you resolve this by adding an FS link (delaying one task), adjusting assignment units, or raising Max Units in the Resource Sheet.
            </span>
          </div>

          <div className="space-y-2.5">
            {overallocations.map((ov) => (
              <div
                key={ov.resourceId}
                className="border border-[#D2D0CE] rounded-[2px] p-3 space-y-2 bg-white"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-[13px] text-[#201F1E]">
                    {ov.resourceName}
                  </div>
                  <div className="font-mono text-[11px] text-[#C4314B] font-semibold tabular-nums">
                    Peak {ov.peakUnits}% / Max {ov.maxUnits}% on {formatDateShort(ov.date)}
                  </div>
                </div>
                <div className="text-[11px] text-[#605E5C]">
                  Overlapping tasks:{' '}
                  {ov.taskIds.map((id, i) => (
                    <span key={id} className="text-[#201F1E]">
                      #{id} {ov.taskNames[i]}
                      {i < ov.taskIds.length - 1 ? ', ' : ''}
                    </span>
                  ))}
                </div>
                {ov.taskIds.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => onResolve(ov.taskIds[0], ov.taskIds[1])}
                    className="px-2.5 py-1 text-[11px] font-medium bg-[#F3F2F1] hover:bg-[#E1DFDD] border border-[#A19F9D] rounded-[2px] cursor-pointer"
                  >
                    Quick Fix: Link Task #{ov.taskIds[0]} → #{ov.taskIds[1]} (FS)
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </DialogShell>
  );
}

// ---------- 8. Import JSON ----------

function ImportJsonModal({
  onImport,
  onClose,
}: {
  onImport: (state: ProjectState) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  const handleParseAndImport = (raw: string) => {
    try {
      const parsed = JSON.parse(raw) as ProjectState;
      if (!parsed || !parsed.settings || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.resources)) {
        setError('Invalid JSON schema. Expected exported ProPlan Practice project file.');
        return;
      }
      onImport(parsed);
    } catch {
      setError('Could not parse JSON. Check the file format and try again.');
    }
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      setText(content);
      setError('');
    };
    reader.readAsText(file);
  };

  return (
    <DialogShell
      title="Import Project JSON"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={btnSecondary}>
            Cancel
          </button>
          <button
            type="button"
            onClick={() => handleParseAndImport(text)}
            className={btnPrimary}
          >
            Import Project
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <label className="flex items-center justify-center gap-2 p-3 border border-dashed border-[#107C41] bg-[#E6F4EA]/40 rounded-[3px] cursor-pointer hover:bg-[#E6F4EA]">
          <Upload className="w-4 h-4 text-[#107C41]" />
          <span className="font-medium text-[#107C41]">Choose exported .json file</span>
          <input type="file" accept=".json,application/json" onChange={handleFile} className="hidden" />
        </label>
        <div>
          <label className="block text-[11px] font-medium text-[#605E5C] mb-1">
            Or paste JSON contents
          </label>
          <textarea
            rows={7}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setError('');
            }}
            placeholder='{"settings": ..., "tasks": [...], "resources": [...]}'
            className="w-full p-2 font-mono text-[11px] border border-[#A19F9D] rounded-[2px] outline-none focus:border-[#107C41]"
          />
        </div>
        {error && <div className="text-[11px] text-[#C4314B] font-medium">{error}</div>}
      </div>
    </DialogShell>
  );
}
