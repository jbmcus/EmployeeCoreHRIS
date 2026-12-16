// The client runs on the same business date as the example payroll cycle.
export const TODAY = "2026-12-14";
export const CUTOFF = "2026-12-11";
const started = Date.now();
const businessTime = Date.parse(`${TODAY}T17:30:00Z`);

export function now() {
  return new Date(businessTime + Date.now() - started).toISOString().slice(0, 19);
}

export function dateLabel(iso: string, year = true) {
  return new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: year ? "numeric" : undefined,
  });
}

export function dateRange(from: string, to: string) {
  if (from === to) return dateLabel(from, false);
  return `${dateLabel(from, false)}–${from.slice(0, 7) === to.slice(0, 7) ? Number(to.slice(8)) : dateLabel(to, false)}`;
}

export function addDays(date: string, days: number) {
  return new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);
}

export function weekdays(from: string, to: string) {
  const days: string[] = [];
  if (!from || !to || from > to || Date.parse(to) - Date.parse(from) > 366 * 86400000) return days;
  for (let day = from; day <= to; day = addDays(day, 1)) {
    if (![0, 6].includes(new Date(day).getUTCDay())) days.push(day);
  }
  return days;
}

export const roles = [
  "HR Staff - Admin",
  "Supervisor (M01)",
  "Employee (E104)",
  "System Admin",
] as const;
export type Role = (typeof roles)[number];
export const [HR, SUPERVISOR, EMPLOYEE, ADMIN] = roles;
export const users = {
  [HR]: { id: "HR01", name: "Sofia Garcia", title: "HR Administrator", photo: 2 },
  [SUPERVISOR]: { id: "M01", name: "Elena Gomez", title: "Engineering Manager", photo: 4 },
  [EMPLOYEE]: { id: "E104", name: "Juan Dela Cruz", title: "Software Engineer", photo: 1 },
  [ADMIN]: { id: "SYS01", name: "Rafael Lopez", title: "System Administrator", photo: 7 },
};

export const departments = [
  {
    id: "D-01",
    name: "Engineering",
    manager: "M01",
    positions: ["Software Engineer", "QA Engineer", "Product Designer", "Engineering Manager"],
  },
  {
    id: "D-02",
    name: "Operations",
    manager: "M02",
    positions: ["Field Technician", "Operations Analyst", "Site Coordinator", "Operations Manager"],
  },
  {
    id: "D-03",
    name: "Finance",
    manager: "M03",
    positions: ["Financial Analyst", "Accountant", "Payroll Specialist", "Finance Manager"],
  },
  {
    id: "D-04",
    name: "Human Resources",
    manager: "M04",
    positions: ["HR Specialist", "Recruiter", "HR Coordinator", "HR Manager"],
  },
];
export const positions = departments.flatMap((d) => d.positions);
export const sites = ["Makati HQ", "Batangas Branch"];
export const statuses = ["Active", "Incomplete", "On Leave", "Separated"] as const;
export const employmentTypes = ["Regular", "Probationary", "Contractual"];
export const docLabels = ["Government ID", "Signed Contract"];
export const docStates = ["Missing", "Submitted", "Verified"] as const;
export const leaveTypes = ["Vacation", "Sick", "Emergency"] as const;
export const attendanceStates = [
  "Present",
  "Late",
  "Leave Approved",
  "Absent",
  "Pending Check",
] as const;
export type EmploymentStatus = (typeof statuses)[number];
export type DocState = (typeof docStates)[number];
export type LeaveType = (typeof leaveTypes)[number];
export type AttendanceStatus = (typeof attendanceStates)[number];
export type Person = { name: string; photo?: number };
export type Applicant = Person & {
  id: string;
  email: string;
  site: string;
  position: string;
  target: string;
  start: string;
  docs: DocState[];
  status: "Pending" | "Deferred" | "Converted";
  feedback?: string;
};
export type Employee = Person & {
  id: string;
  department: string;
  position: string;
  type: string;
  manager: string;
  site: string;
  status: EmploymentStatus;
  synced: string;
};
export type Conversion = { applicantId: string; employeeId: string; date: string };
export type History = {
  employeeId: string;
  date: string;
  title: string;
  detail: string;
  reason: string;
  actor: string;
};
export interface LeaveRequest {
  id: string;
  employeeId: string;
  type: LeaveType;
  from: string;
  to: string;
  reason: string;
  status: "Pending" | "Approved" | "Rejected" | "Cancelled";
}
export interface Approval {
  leaveId: string;
  decision: "Approved" | "Rejected";
  actor: string;
  at: string;
  reason: string;
  override?: string;
  available: number;
}
export interface LeaveTransaction {
  leaveId: string;
  employeeId: string;
  type: LeaveType;
  paid: number;
  unpaid: number;
  balance: number;
  at: string;
  reversal?: boolean;
}
export type Shift = { id: string; name: string; start: string; end: string };
export type Terminal = {
  id: string;
  location: string;
  online: boolean;
  lastSync: string;
  queued: Omit<AttendanceEvent, "received_at" | "terminal">[];
};
export type Token = { id: string; name: string; expires: number; revoked: boolean };
export interface AttendanceEvent {
  event_id: string;
  employee_id: string;
  terminal: string;
  type: "Clock-in" | "Clock-out";
  scanned_at: string;
  received_at: string;
}
export interface Attendance {
  id: string;
  employeeId: string;
  date: string;
  shift: string;
  clockIn: string;
  clockOut: string;
  status: AttendanceStatus;
  flag: "Normal" | "Offline Delayed" | "Post-Cutoff Flagged";
  beforeLeave?: AttendanceStatus | null;
}
export interface Exception {
  id: string;
  level: number;
  deadline: number;
  delegate?: string;
  resolved?: boolean;
}
export const escalationPath = ["Immediate Supervisor", "Department Head", "HR"];
export interface Audit {
  id: string;
  source: "Employee Core" | "Attendance Service";
  table: string;
  record: string;
  action: "CREATE" | "UPDATE" | "STATUS_CHANGE" | "DECISION" | "PATCH_CORRECTION";
  event: string;
  oldValue: unknown;
  newValue: unknown;
  reason: string;
  effective: string;
  actor: string;
  at: string;
}
export type Notice = {
  title: string;
  message: string;
  target: string;
  at: string;
  record: string;
  read: boolean;
};
export interface Database {
  users: typeof users;
  roles: typeof roles;
  departments: typeof departments;
  positions: string[];
  employmentTypes: string[];
  employmentStatuses: typeof statuses;
  leaveTypes: typeof leaveTypes;
  applicants: Applicant[];
  employees: Employee[];
  conversions: Conversion[];
  history: History[];
  balances: Record<string, Record<LeaveType, number>>;
  leaves: LeaveRequest[];
  approvals: Approval[];
  transactions: LeaveTransaction[];
  audit: Audit[];
  shifts: Shift[];
  employeeShifts: Record<string, string>;
  terminals: Terminal[];
  events: AttendanceEvent[];
  attendance: Attendance[];
  approvedLeave: { leaveId: string; employeeId: string; days: string[] }[];
  logHistory: Audit[];
  exceptions: Exception[];
  tokens: Token[];
  notices: Notice[];
}

export function employee(db: Database, id: string) {
  return db.employees.find((e) => e.id === id)!;
}

export function department(id: string) {
  return departments.find((d) => d.id === id)!;
}

export function canSee(role: Role, e: Employee) {
  return (
    role === HR ||
    role === ADMIN ||
    e.id === users[role].id ||
    (role === SUPERVISOR && e.manager === users[role].id)
  );
}

export function canDecide(role: Role, e: Employee) {
  return role === HR || (role === SUPERVISOR && e.manager === users[role].id);
}

export function creditSplit(db: Database, request: LeaveRequest) {
  const days = weekdays(request.from, request.to).length;
  const available =
    db.approvals.find((a) => a.leaveId === request.id)?.available ??
    db.balances[request.employeeId][request.type];
  const paid = Math.min(days, available);
  return { days, available, paid, unpaid: days - paid, balance: available - paid };
}

export function openExceptions(db: Database, role: Role) {
  return db.exceptions.flatMap((item) => {
    const row = db.attendance.find((a) => a.id === item.id);
    if (!row || item.resolved || !canSee(role, employee(db, row.employeeId))) return [];
    return [{ ...item, row }];
  });
}

export function minutes(hhmm: string) {
  const [h, m] = hhmm.split(":");
  return Number(h) * 60 + Number(m);
}

// An overnight clock-out belongs to the date the employee started their shift.
export function workDate(shift: Shift, date: string, time: string) {
  return shift.end < shift.start && time < shift.start && minutes(time) < minutes(shift.end) + 240
    ? addDays(date, -1)
    : date;
}

export function payroll(db: Database, cutoff: string) {
  const rows = new Map<
    string,
    {
      employee_id: string;
      days: number;
      hours: number;
      late: number;
      leave_submitted: number;
      absent: number;
    }
  >();
  for (const row of db.attendance) {
    if (row.date > cutoff || row.flag === "Post-Cutoff Flagged") continue;
    const id = row.employeeId;
    const total = rows.get(id) ?? {
      employee_id: id,
      days: 0,
      hours: 0,
      late: 0,
      leave_submitted: 0,
      absent: 0,
    };
    if (row.status === "Present" || row.status === "Late") {
      total.days++;
      if (row.clockIn && row.clockOut) {
        const duration = (minutes(row.clockOut) - minutes(row.clockIn) + 1440) % 1440;
        total.hours += duration / 60;
      }
    }
    if (row.status === "Late") total.late++;
    if (row.status === "Leave Approved") total.leave_submitted++;
    if (row.status === "Absent") total.absent++;
    rows.set(id, total);
  }
  return [...rows.values()].map((r) => ({ ...r, hours: Number(r.hours.toFixed(2)) }));
}
