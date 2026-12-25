import { ProjectState, Resource, TaskData } from '../types/project';
import { calculateSchedule, renumberTasksAndWBS } from '../engine/scheduler';

const DEMO_RESOURCES: Resource[] = [
  {
    id: 1, name: 'Site Engineer', type: 'Work', initials: 'SE', group: 'Engineering',
    maxUnits: 100, stdRate: 350, ovtRate: 525, costPerUse: 0, accrueAt: 'Prorated', baseCalendar: 'sixDay', unitLabel: 'hr',
  },
  {
    id: 2, name: 'ELV Technician', type: 'Work', initials: 'ET', group: 'Field Crew',
    maxUnits: 200, stdRate: 180, ovtRate: 270, costPerUse: 0, accrueAt: 'Prorated', baseCalendar: 'sixDay', unitLabel: 'hr',
  },
  {
    id: 3, name: 'Helper', type: 'Work', initials: 'HL', group: 'Field Crew',
    maxUnits: 300, stdRate: 100, ovtRate: 150, costPerUse: 0, accrueAt: 'Prorated', baseCalendar: 'sixDay', unitLabel: 'hr',
  },
  {
    id: 4, name: 'Cat6 Cable Drum', type: 'Material', materialLabel: 'drum', initials: 'C6', group: 'Materials',
    maxUnits: 100, stdRate: 12000, ovtRate: 0, costPerUse: 0, accrueAt: 'Start', baseCalendar: 'sixDay', unitLabel: 'drum',
  },
  {
    id: 5, name: 'Site Transport', type: 'Cost', initials: 'TR', group: 'Logistics',
    maxUnits: 100, stdRate: 0, ovtRate: 0, costPerUse: 0, accrueAt: 'End', baseCalendar: 'sixDay', unitLabel: 'trip',
  },
];

const DEMO_TASKS_BASE: TaskData[] = [
  // Phase 1
  {
    uid: 't-1', id: 1, wbs: '1', name: '1. Mobilization & Material Procurement', outlineLevel: 1,
    mode: 'auto', duration: 0, start: '2026-06-18', finish: '2026-06-18', predecessors: '', assignments: [], percentComplete: 0,
  },
  {
    uid: 't-2', id: 2, wbs: '1.1', name: 'Site Survey & Utility Verification', outlineLevel: 2,
    mode: 'auto', duration: 3, start: '2026-06-18', finish: '2026-06-20', predecessors: '',
    assignments: [{ resourceId: 1, units: 100 }, { resourceId: 3, units: 100 }], percentComplete: 100,
    notes: 'Verify platform cable routes, station master room, and power feeder availability.',
  },
  {
    uid: 't-3', id: 3, wbs: '1.2', name: 'Shop Drawings & Layout Approval', outlineLevel: 2,
    mode: 'auto', duration: 4, start: '2026-06-22', finish: '2026-06-25', predecessors: '2FS',
    assignments: [{ resourceId: 1, units: 100 }], percentComplete: 100,
    notes: 'Submit CCTV, PA, Fire Alarm & Access Control layouts to Railway SSE.',
  },
  {
    uid: 't-4', id: 4, wbs: '1.3', name: 'Vendor PO Release & Material Procurement', outlineLevel: 2,
    mode: 'auto', duration: 4, start: '2026-06-26', finish: '2026-06-30', predecessors: '3FS',
    assignments: [{ resourceId: 1, units: 50 }], percentComplete: 75,
    notes: 'Order Cat6 drums, armored OFC, IP cameras, PA speakers, fire detectors, and racks.',
  },
  {
    uid: 't-5', id: 5, wbs: '1.4', name: 'Material Delivery & Site Store Inspection', outlineLevel: 2,
    mode: 'auto', duration: 2, start: '2026-07-01', finish: '2026-07-02', predecessors: '4FS',
    assignments: [{ resourceId: 1, units: 100 }, { resourceId: 3, units: 200 }, { resourceId: 4, units: 12 }, { resourceId: 5, units: 18000 }],
    percentComplete: 0,
    notes: 'Inspect drums, test certificates, and quantities with Railway stores team.',
  },
  {
    uid: 't-6', id: 6, wbs: '1.5', name: 'Milestone: Material Ready at Site', outlineLevel: 2,
    mode: 'auto', duration: 0, start: '2026-07-03', finish: '2026-07-03', predecessors: '5FS',
    assignments: [], percentComplete: 0,
  },

  // Phase 2
  {
    uid: 't-7', id: 7, wbs: '2', name: '2. Cable Laying & Tray Works (Cat6, OFC, Power)', outlineLevel: 1,
    mode: 'auto', duration: 0, start: '2026-07-03', finish: '2026-07-03', predecessors: '', assignments: [], percentComplete: 0,
  },
  {
    uid: 't-8', id: 8, wbs: '2.1', name: 'GI Cable Tray & Conduit Installation', outlineLevel: 2,
    mode: 'auto', duration: 6, start: '2026-07-03', finish: '2026-07-09', predecessors: '6FS',
    assignments: [{ resourceId: 2, units: 100 }, { resourceId: 3, units: 200 }], percentComplete: 0,
  },
  {
    uid: 't-9', id: 9, wbs: '2.2', name: 'Cat6 UTP Cable Pulling (Platform & Concourse)', outlineLevel: 2,
    mode: 'auto', duration: 5, start: '2026-07-06', finish: '2026-07-10', predecessors: '8SS+2d',
    assignments: [{ resourceId: 2, units: 100 }, { resourceId: 3, units: 200 }, { resourceId: 4, units: 8 }], percentComplete: 0,
    notes: 'Parallel start 2 days after GI tray installation begins (SS+2d).',
  },
  {
    uid: 't-10', id: 10, wbs: '2.3', name: 'Armored OFC Backbone Laying', outlineLevel: 2,
    mode: 'auto', duration: 4, start: '2026-07-10', finish: '2026-07-14', predecessors: '8FS',
    assignments: [{ resourceId: 2, units: 100 }, { resourceId: 3, units: 200 }], percentComplete: 0,
  },
  {
    uid: 't-11', id: 11, wbs: '2.4', name: 'Power Cable Laying for ELV Racks & UPS', outlineLevel: 2,
    mode: 'auto', duration: 3, start: '2026-07-07', finish: '2026-07-09', predecessors: '9SS+1d',
    assignments: [{ resourceId: 2, units: 100 }, { resourceId: 3, units: 100 }], percentComplete: 0,
  },
  {
    uid: 't-12', id: 12, wbs: '2.5', name: 'Cable Tagging, Continuity & IR Testing', outlineLevel: 2,
    mode: 'auto', duration: 2, start: '2026-07-15', finish: '2026-07-16', predecessors: '9FS, 10FS, 11FS',
    assignments: [{ resourceId: 1, units: 100 }, { resourceId: 2, units: 100 }], percentComplete: 0,
  },
  {
    uid: 't-13', id: 13, wbs: '2.6', name: 'Milestone: Cabling Completion Sign-Off', outlineLevel: 2,
    mode: 'auto', duration: 0, start: '2026-07-17', finish: '2026-07-17', predecessors: '12FS',
    assignments: [], percentComplete: 0,
  },

  // Phase 3
  {
    uid: 't-14', id: 14, wbs: '3', name: '3. Device Installation (CCTV, PA, Fire Alarm, Access)', outlineLevel: 1,
    mode: 'auto', duration: 0, start: '2026-07-17', finish: '2026-07-17', predecessors: '', assignments: [], percentComplete: 0,
  },
  {
    uid: 't-15', id: 15, wbs: '3.1', name: 'Server Room ELV Rack & Patch Panel Termination', outlineLevel: 2,
    mode: 'auto', duration: 4, start: '2026-07-17', finish: '2026-07-21', predecessors: '13FS',
    assignments: [{ resourceId: 1, units: 50 }, { resourceId: 2, units: 100 }, { resourceId: 3, units: 100 }], percentComplete: 0,
  },
  {
    uid: 't-16', id: 16, wbs: '3.2', name: 'IP CCTV Camera Mounting & Alignment', outlineLevel: 2,
    mode: 'auto', duration: 5, start: '2026-07-22', finish: '2026-07-27', predecessors: '15FS',
    assignments: [{ resourceId: 2, units: 100 }, { resourceId: 3, units: 200 }, { resourceId: 5, units: 8000 }], percentComplete: 0,
  },
  {
    uid: 't-17', id: 17, wbs: '3.3', name: 'PA System Speakers & Amplifier Setup', outlineLevel: 2,
    mode: 'auto', duration: 4, start: '2026-07-20', finish: '2026-07-23', predecessors: '15SS+2d',
    assignments: [{ resourceId: 2, units: 100 }, { resourceId: 3, units: 100 }], percentComplete: 0,
  },
  {
    uid: 't-18', id: 18, wbs: '3.4', name: 'Fire Alarm Detectors, MCP & Hooters', outlineLevel: 2,
    mode: 'auto', duration: 5, start: '2026-07-22', finish: '2026-07-27', predecessors: '15FS',
    assignments: [{ resourceId: 2, units: 100 }, { resourceId: 3, units: 100 }], percentComplete: 0,
  },
  {
    uid: 't-19', id: 19, wbs: '3.5', name: 'Access Control Readers & EM Lock Installation', outlineLevel: 2,
    mode: 'auto', duration: 4, start: '2026-07-24', finish: '2026-07-28', predecessors: '17FS',
    assignments: [{ resourceId: 2, units: 100 }, { resourceId: 3, units: 100 }], percentComplete: 0,
  },
  {
    uid: 't-20', id: 20, wbs: '3.6', name: 'Final Device Termination & IP Addressing', outlineLevel: 2,
    mode: 'auto', duration: 3, start: '2026-07-29', finish: '2026-07-31', predecessors: '16FS, 17FS, 18FS, 19FS',
    assignments: [{ resourceId: 1, units: 100 }, { resourceId: 2, units: 100 }], percentComplete: 0,
  },

  // Phase 4
  {
    uid: 't-21', id: 21, wbs: '4', name: '4. Testing, Commissioning & Handover', outlineLevel: 1,
    mode: 'auto', duration: 0, start: '2026-07-31', finish: '2026-07-31', predecessors: '', assignments: [], percentComplete: 0,
  },
  {
    uid: 't-22', id: 22, wbs: '4.1', name: 'Milestone: FAT (Factory Acceptance Test) Clearance', outlineLevel: 2,
    mode: 'auto', duration: 0, start: '2026-07-03', finish: '2026-07-03', predecessors: '5FS',
    assignments: [], percentComplete: 0,
    notes: 'Non-critical parallel clearance milestone showing float/slack.',
  },
  {
    uid: 't-23', id: 23, wbs: '4.2', name: 'Integrated System Testing & VMS Configuration', outlineLevel: 2,
    mode: 'auto', duration: 4, start: '2026-08-01', finish: '2026-08-05', predecessors: '20FS, 22FS',
    assignments: [{ resourceId: 1, units: 100 }, { resourceId: 2, units: 100 }], percentComplete: 0,
  },
  {
    uid: 't-24', id: 24, wbs: '4.3', name: 'Fire Alarm Loop & PA Evacuation Drill', outlineLevel: 2,
    mode: 'auto', duration: 2, start: '2026-08-06', finish: '2026-08-07', predecessors: '23FS',
    assignments: [{ resourceId: 1, units: 100 }, { resourceId: 2, units: 100 }, { resourceId: 3, units: 100 }], percentComplete: 0,
  },
  {
    uid: 't-25', id: 25, wbs: '4.4', name: 'Milestone: SAT (Site Acceptance Test) Completion', outlineLevel: 2,
    mode: 'auto', duration: 0, start: '2026-08-08', finish: '2026-08-08', predecessors: '24FS',
    assignments: [], percentComplete: 0,
  },
  {
    uid: 't-26', id: 26, wbs: '4.5', name: 'As-Built Drawings, O&M Manuals & Staff Training', outlineLevel: 2,
    mode: 'auto', duration: 3, start: '2026-08-08', finish: '2026-08-11', predecessors: '25FS',
    assignments: [{ resourceId: 1, units: 100 }, { resourceId: 5, units: 5000 }], percentComplete: 0,
  },
  {
    uid: 't-27', id: 27, wbs: '4.6', name: 'Milestone: Final Station Handover', outlineLevel: 2,
    mode: 'auto', duration: 0, start: '2026-08-12', finish: '2026-08-12', predecessors: '26FS',
    assignments: [], percentComplete: 0,
  },
];

export function createDemoProject(): ProjectState {
  const settings = {
    title: 'Dakaniya Talav Station - ELV Works',
    startDate: '2026-06-18',
    currentDate: '2026-06-29',
    statusDate: '2026-06-29',
    calendar: 'sixDay' as const,
    hoursPerDay: 8,
    exceptions: [
      {
        id: 'ex-1',
        name: 'Independence Day',
        date: '2026-08-15',
        startDate: '2026-08-15',
        finishDate: '2026-08-15',
        isWorking: false,
      },
    ],
    baselineSavedAt: '2026-06-18',
  };

  // First compute clean initial schedule to lock a realistic Baseline
  const cleanTasks = renumberTasksAndWBS(DEMO_TASKS_BASE);
  const initialCalc = calculateSchedule(cleanTasks, DEMO_RESOURCES, settings);

  // Lock baseline on all tasks, then simulate a realistic +2d procurement vendor delay
  // on task 4 ("Vendor PO Release & Material Procurement") so Tracking Gantt & Variance
  // immediately showcase delayed red/orange bar vs grey baseline bar for interview practice!
  const withBaseline: TaskData[] = initialCalc.tasks.map((t) => {
    const base: TaskData = {
      uid: t.uid,
      id: t.id,
      wbs: t.wbs,
      name: t.name,
      outlineLevel: t.outlineLevel,
      collapsed: false,
      mode: t.mode,
      duration: t.duration,
      start: t.start,
      finish: t.finish,
      predecessors: t.predecessors,
      assignments: t.assignments,
      percentComplete: t.percentComplete,
      priority: t.id === 4 ? 750 : 500,
      fixedCost: t.id === 5 ? 6500 : 0,
      deadlineDate: t.id === 27 ? '2026-08-14' : undefined,
      notes: t.notes,
      constraintType: t.constraintType,
      constraintDate: t.constraintDate,
      baselineStart: t.start,
      baselineFinish: t.finish,
      baselineDuration: t.duration,
      baselineCost: t.cost + (t.id === 5 ? 6500 : 0),
    };
    if (t.id === 4) {
      // Simulate vendor lead time slip of +2 days
      return { ...base, duration: 6 };
    }
    return base;
  });

  return {
    settings,
    tasks: withBaseline,
    resources: DEMO_RESOURCES.map((r) => ({ ...r })),
    format: {
      showCriticalTasks: false,
      showBaselineBars: true,
      showSlack: false,
      showProjectSummaryTask: true,
      showDependencyLines: true,
    },
  };
}

export function createBlankProject(): ProjectState {
  const today = '2026-06-18';
  return {
    settings: {
      title: 'New Project Schedule',
      startDate: today,
      currentDate: today,
      statusDate: today,
      calendar: 'standard',
      hoursPerDay: 8,
      exceptions: [],
    },
    tasks: [
      {
        uid: 'blank-1',
        id: 1,
        wbs: '1',
        name: '1. Project Initiation',
        outlineLevel: 1,
        mode: 'auto',
        duration: 1,
        start: today,
        finish: today,
        predecessors: '',
        assignments: [],
        percentComplete: 0,
      },
      {
        uid: 'blank-2',
        id: 2,
        wbs: '1.1',
        name: 'Kickoff Meeting',
        outlineLevel: 2,
        mode: 'auto',
        duration: 1,
        start: today,
        finish: today,
        predecessors: '',
        assignments: [],
        percentComplete: 0,
      },
      {
        uid: 'blank-3',
        id: 3,
        wbs: '1.2',
        name: 'Milestone: Charter Approved',
        outlineLevel: 2,
        mode: 'auto',
        duration: 0,
        start: today,
        finish: today,
        predecessors: '2FS',
        assignments: [],
        percentComplete: 0,
      },
    ],
    resources: [
      { id: 1, name: 'Project Engineer', type: 'Work', maxUnits: 100, stdRate: 300, costPerUse: 0, unitLabel: 'hr' },
    ],
    format: {
      showCriticalTasks: false,
      showBaselineBars: false,
      showSlack: false,
      showProjectSummaryTask: true,
      showDependencyLines: true,
    },
  };
}
