import {
  addDays,
  attendanceStates,
  departments,
  employmentTypes,
  leaveTypes,
  positions,
  roles,
  statuses,
  TODAY,
  users,
  type Applicant,
  type Audit,
  type Database,
  type Employee,
  type LeaveRequest,
  type Person,
} from "./model";

const applicants: Applicant[] = [
  {
    id: "A001",
    name: "Maria Santos",
    photo: 0,
    email: "maria.santos@email.com",
    site: "Makati HQ",
    position: "Software Engineer",
    target: "2026-12-20",
    start: "2026-12-20",
    status: "Pending",
    docs: ["Verified", "Submitted"],
  },
  {
    id: "A002",
    name: "Carlo Mendoza",
    photo: 3,
    email: "carlo.m@email.com",
    site: "Batangas Branch",
    position: "Field Technician",
    target: "2026-12-22",
    start: "2026-12-22",
    status: "Pending",
    docs: ["Verified", "Missing"],
  },
  {
    id: "A000",
    name: "Paolo Reyes",
    photo: 5,
    email: "paolo.reyes@email.com",
    site: "Batangas Branch",
    position: "Field Technician",
    target: TODAY,
    start: TODAY,
    status: "Converted",
    docs: ["Verified", "Missing"],
  },
];

function roster() {
  type Hire = [string, string, number, number, number?];
  const people: Hire[] = [
    ["E104", "Juan Dela Cruz", 0, 0, 1],
    ["E105", "Paolo Reyes", 1, 0, 5],
    ["E-00123", "Angela Cruz", 1, 1, 6],
    ["M01", "Elena Gomez", 0, 3, 4],
    ["M02", "Miguel Castillo", 1, 3, 8],
    ["M03", "Benjamin Lim", 2, 3, 10],
    ["M04", "Diana Flores", 3, 3, 14],
    ["E-00124", "Isabella Tan", 2, 0, 9],
    ["E-00125", "Luis Fernandez", 0, 1, 13],
    ["E-00126", "Nicole Villanueva", 0, 2, 12],
    ["E-00127", "Gabriel Ramos", 1, 2, 15],
    ["E-00128", "Bianca Mendoza", 3, 0, 11],
  ];
  const first = [
    "Amelia",
    "Adrian",
    "David",
    "Andrea",
    "Patricia",
    "Daniel",
    "Maria",
    "Mark",
    "Jessa",
    "Marco",
    "Mia",
    "Joshua",
    "Paul",
    "Katrina",
    "Carlos",
    "Joanna",
    "Alex",
    "Camille",
    "Eric",
    "Sarah",
    "Jose",
    "Anna",
    "Francis",
  ];
  const last = [
    "Bautista",
    "Aquino",
    "Ocampo",
    "Go",
    "Garcia",
    "Lopez",
    "Villanueva",
    "Francisco",
    "Salazar",
    "Del Rosario",
    "Gutierrez",
    "Rivera",
    "Chua",
    "Aguilar",
    "Diaz",
    "Valdez",
    "Torres",
    "Santiago",
    "Castro",
  ];
  for (let n = 0; people.length < 142; n++) {
    people.push([
      `E-${String(129 + n).padStart(5, "0")}`,
      `${first[n % first.length]} ${last[(n * 5) % last.length]}`,
      [0, 1, 0, 2, 1, 3, 0, 1][n % 8],
      n % 3,
    ]);
  }
  return people.map(([id, name, dep, pos, photo], i): Employee => ({
    id,
    name,
    photo,
    department: departments[dep].id,
    position: departments[dep].positions[pos],
    type: i === 1 || i % 11 === 10 ? "Probationary" : i % 9 === 8 ? "Contractual" : "Regular",
    manager: id === departments[dep].manager ? "" : departments[dep].manager,
    site: dep === 1 ? "Batangas Branch" : "Makati HQ",
    status: [1, 21, 48].includes(i) ? "Incomplete" : "Active",
    synced: `${TODAY}T${i === 1 ? "17:26:32" : "08:01:15"}`,
  }));
}

const leaves: LeaveRequest[] = [
  {
    id: "LR-2026-088",
    employeeId: "E104",
    type: "Vacation",
    from: TODAY,
    to: "2026-12-16",
    reason: "Family commitment",
    status: "Pending",
  },
  {
    id: "LR-2026-089",
    employeeId: "E-00123",
    type: "Sick",
    from: "2026-12-18",
    to: "2026-12-18",
    reason: "Medical appointment",
    status: "Pending",
  },
  {
    id: "LR-2026-090",
    employeeId: "E-00124",
    type: "Vacation",
    from: "2026-12-21",
    to: "2026-12-22",
    reason: "Holiday travel",
    status: "Pending",
  },
  ...["E-00126", "E-00129", "E-00130", "E-00131"].map((employeeId, i): LeaveRequest => ({
    id: `LR-2026-08${7 - i}`,
    employeeId,
    type: i === 0 ? "Sick" : "Vacation",
    from: TODAY,
    to: TODAY,
    reason: i === 0 ? "Medical leave" : "Personal day",
    status: "Approved",
  })),
];

function auditSeed(): Audit[] {
  const base = { source: "Employee Core", reason: "", effective: TODAY, oldValue: null } as const;
  return [
    {
      ...base,
      id: "LOG-2048",
      table: "Employees",
      action: "CREATE",
      event: "employee.created",
      record: "E105",
      newValue: { id: "E105", name: "Paolo Reyes", from: "A000", status: "Incomplete" },
      actor: "Sofia Garcia",
      at: `${TODAY}T17:26:32`,
      reason: "HR start approved, signed contract to follow",
    },
    {
      ...base,
      id: "LOG-2047",
      table: "LeaveRequests",
      action: "DECISION",
      event: "leave.decision",
      record: "LR-2026-087",
      oldValue: { status: "Pending" },
      newValue: { status: "Approved", paid: 1 },
      actor: "Elena Gomez",
      at: `${TODAY}T17:18:09`,
      reason: "Medical leave",
    },
    {
      ...base,
      id: "LOG-2046",
      table: "ATTENDANCE",
      source: "Attendance Service",
      action: "PATCH_CORRECTION",
      event: "attendance.patched",
      record: "E-00123",
      oldValue: { clock_out: null },
      newValue: { clock_out: "17:02", status: "Present" },
      actor: "Sofia Garcia",
      at: `${TODAY}T17:08:42`,
      reason: "Verified clock-out against the site register",
    },
    {
      ...base,
      id: "LOG-2045",
      table: "Applicants",
      action: "UPDATE",
      event: "applicant.document_updated",
      record: "A001",
      oldValue: { "DOC-02": "Missing" },
      newValue: { "DOC-02": "Submitted" },
      actor: "Sofia Garcia",
      at: `${TODAY}T16:45:18`,
    },
    {
      ...base,
      id: "LOG-2044",
      table: "LeaveRequests",
      action: "CREATE",
      event: "leave.submitted",
      record: "LR-2026-088",
      newValue: leaves[0],
      actor: "Juan Dela Cruz",
      at: `${TODAY}T08:16:02`,
      reason: "Family commitment",
    },
    {
      ...base,
      id: "LOG-2043",
      table: "Employees",
      action: "STATUS_CHANGE",
      event: "employee.status_changed",
      record: "E104",
      newValue: { status: "Active" },
      oldValue: { status: "On Leave" },
      actor: "Sofia Garcia",
      at: "2026-12-11T09:00:00",
      effective: "2026-12-11",
      reason: "Return from leave",
    },
  ];
}

export function personByName(db: Database, name: string): Person {
  return (
    Object.values(users).find((u) => u.name === name) ??
    db.employees.find((e) => e.name === name) ?? { name }
  );
}

export function createSeed(): Database {
  const employees = roster();
  const audit = auditSeed();
  const t = Date.now();
  const db: Database = {
    users,
    roles,
    departments,
    positions,
    employmentTypes,
    employmentStatuses: statuses,
    leaveTypes,
    applicants,
    employees,
    conversions: [{ applicantId: "A000", employeeId: "E105", date: TODAY }],
    history: [
      {
        employeeId: "E104",
        date: "2026-12-11",
        title: "Status changed",
        detail: "On Leave → Active",
        reason: "Return from leave",
        actor: "Sofia Garcia",
      },
      {
        employeeId: "E104",
        date: "2026-12-07",
        title: "Status changed",
        detail: "Active → On Leave",
        reason: "Approved personal leave",
        actor: "Sofia Garcia",
      },
      {
        employeeId: "E104",
        date: "2026-03-01",
        title: "Position changed",
        detail: "QA Engineer → Software Engineer",
        reason: "Internal mobility",
        actor: "Sofia Garcia",
      },
    ],
    balances: {},
    leaves,
    transactions: [],
    approvals: [],
    approvedLeave: [],
    shifts: [
      { id: "SH-DAY", name: "Day shift", start: "08:00", end: "17:00" },
      { id: "SH-MID", name: "Mid shift", start: "14:00", end: "23:00" },
      { id: "SH-NIGHT", name: "Night shift", start: "22:00", end: "07:00" },
    ],
    employeeShifts: {},
    terminals: [
      {
        id: "TERM-MKT-01",
        location: "Makati HQ Lobby",
        online: true,
        queued: [],
        lastSync: `${TODAY}T17:29:55`,
      },
      {
        id: "TERM-BTG-02",
        location: "Batangas Site Gate",
        online: false,
        queued: [],
        lastSync: `${TODAY}T17:12:01`,
      },
    ],
    tokens: [
      { id: "TERM-MKT-01", name: "Makati HQ Lobby", expires: t + 2535000, revoked: false },
      { id: "TERM-BTG-02", name: "Batangas Site Gate", expires: t + 220000, revoked: false },
      { id: "SVC-LEAVE", name: "Leave Check Service", expires: t + 2340000, revoked: false },
      { id: "SVC-PAYROLL", name: "Payroll Export Service", expires: t - 50000, revoked: false },
    ],
    attendance: [],
    events: [],
    exceptions: [],
    audit,
    logHistory: audit.filter((a) => a.source === "Attendance Service"),
    notices: [
      {
        title: "New employee created",
        message: "Paolo Reyes · E105 · Contract to follow",
        target: "Onboarding, Attendance",
        at: audit[0].at,
        record: "E105",
        read: false,
      },
      {
        title: "Terminal offline",
        message: "Batangas Site Gate has 3 queued events.",
        target: "HR, System Admin",
        at: `${TODAY}T17:12:01`,
        record: "TERM-BTG-02",
        read: false,
      },
      {
        title: "Leave approval requested",
        message: "Juan Dela Cruz · 3 days · 1.0 credit short",
        target: "M01, HR",
        at: `${TODAY}T08:16:02`,
        record: "LR-2026-088",
        read: false,
      },
      {
        title: "Ready for start decision",
        message: "Maria Santos · Software Engineer · Makati HQ",
        target: "HR",
        at: `${TODAY}T08:03:00`,
        record: "A001",
        read: true,
      },
    ],
  };
  employees.forEach((e, i) => {
    db.history.push({
      employeeId: e.id,
      date: e.id === "E105" ? TODAY : addDays("2025-11-03", -i * 3),
      title: "Employee created",
      detail: `${i === 0 ? "QA Engineer" : e.position} · ${e.status}`,
      reason: i === 1 ? "Converted from A000" : "New hire",
      actor: "Sofia Garcia",
    });
    db.balances[e.id] = { Vacation: i === 0 ? 2 : 5 + (i % 7), Sick: 7 + (i % 4), Emergency: 3 };
    db.employeeShifts[e.id] =
      i === 10 || i % 23 === 19 ? "SH-NIGHT" : i % 11 === 7 ? "SH-MID" : "SH-DAY";
  });
  leaves
    .filter((l) => l.status === "Approved")
    .forEach((l, i) => {
      const at = i === 0 ? audit[1].at : "2026-12-11T11:20:16";
      const available = db.balances[l.employeeId][l.type]--;
      db.approvals.push({
        leaveId: l.id,
        decision: "Approved",
        actor: i === 0 ? "Elena Gomez" : "Sofia Garcia",
        reason: "",
        at,
        available,
      });
      db.transactions.push({
        leaveId: l.id,
        employeeId: l.employeeId,
        type: l.type,
        paid: 1,
        unpaid: 0,
        balance: available - 1,
        at,
      });
      db.approvedLeave.push({ leaveId: l.id, employeeId: l.employeeId, days: [TODAY] });
    });
  for (const offset of [0, -3, -4, -5, -6, -7]) {
    const date = addDays(TODAY, offset);
    employees.forEach((e, i) => {
      if (offset && i === 1) return;
      const onLeave = db.approvedLeave.some((l) => l.employeeId === e.id && l.days.includes(date));
      const state = offset
        ? i % 22 === 8
          ? 1
          : 0
        : onLeave
          ? 2
          : i < 2
            ? 4
            : [11, 15].includes(i)
              ? 3
              : [7, 8, 16, 17, 20, 22].includes(i)
                ? 1
                : 0;
      const shift = db.employeeShifts[e.id];
      const start = shift === "SH-NIGHT" ? 22 : shift === "SH-MID" ? 14 : 8;
      const clockIn =
        state > 1
          ? ""
          : state === 1
            ? `${String(start).padStart(2, "0")}:${10 + (i % 20)}`
            : `${String(start - 1).padStart(2, "0")}:${45 + (i % 15)}`;
      const queued =
        !offset &&
        state === 0 &&
        start === 8 &&
        e.site === "Batangas Branch" &&
        e.id !== "E-00123" &&
        db.terminals[1].queued.length < 3;
      if (queued) {
        const queue = db.terminals[1].queued;
        queue.push({
          event_id: `b7a4-${String(i).padStart(4, "0")}`,
          employee_id: e.id,
          type: "Clock-out",
          scanned_at: `${date}T17:${16 + queue.length * 3}:00`,
        });
      }
      const clockOut =
        state > 1 || queued || (!offset && start > 8)
          ? ""
          : `${String((start + 9) % 24).padStart(2, "0")}:${String(i % 17).padStart(2, "0")}`;
      const id = `AT-${date.replaceAll("-", "")}-${e.id}`;
      db.attendance.push({
        id,
        employeeId: e.id,
        date,
        shift,
        clockIn,
        clockOut,
        status: attendanceStates[state],
        flag:
          !offset && i === 6
            ? "Offline Delayed"
            : offset === -3 && i === 5
              ? "Post-Cutoff Flagged"
              : "Normal",
      });
      if ((!offset && [8, 9, 11].includes(i)) || (offset === -3 && i === 5)) {
        db.exceptions.push({
          id,
          level: i === 11 ? 1 : i === 5 ? 2 : 0,
          deadline: t + [1120, 2260, 540, 3090][db.exceptions.length] * 1000,
        });
      }
      if (!offset) {
        for (const [index, time] of [clockIn, clockOut].entries()) {
          if (!time) continue;
          const scanned_at = `${date}T${time}:00`;
          db.events.push({
            event_id:
              i === 2 && !index ? "9f2c-0071" : `8ad4-${String(2 * i + index).padStart(4, "0")}`,
            employee_id: e.id,
            type: index ? "Clock-out" : "Clock-in",
            terminal: queued ? "TERM-BTG-02" : "TERM-MKT-01",
            scanned_at,
            received_at: i === 6 && !index ? `${date}T09:10:02` : scanned_at,
          });
        }
      }
    });
  }
  return db;
}
