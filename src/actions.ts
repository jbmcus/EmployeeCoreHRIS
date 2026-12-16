import {
  ADMIN,
  HR,
  TODAY,
  CUTOFF,
  canDecide,
  creditSplit,
  department,
  departments,
  employee,
  escalationPath,
  now,
  users,
  weekdays,
  workDate,
  type Applicant,
  type Attendance,
  type Audit,
  type Database,
  type DocState,
  type Employee,
  type EmploymentStatus,
  type LeaveRequest,
  type Role,
  type Shift,
} from "./model";

export type Scan = {
  kind: "scan";
  mode: "Valid scan" | "Duplicate event_id" | "Offline queued scan" | "No clock-in leave check";
  employeeId: string;
  terminal: string;
  eventId: string;
  time: string;
  date: string;
  type: "Clock-in" | "Clock-out";
  pending: boolean;
};
type EmployeeFields = Pick<
  Employee,
  "name" | "site" | "department" | "position" | "manager" | "type"
>;
export type Command =
  | { kind: "add"; data: Pick<Applicant, "name" | "email" | "site" | "position" | "target"> }
  | { kind: "documents"; id: string; docs: DocState[]; start: string }
  | { kind: "start"; id: string; status: "Active" | "Incomplete" | "Deferred"; reason: string }
  | { kind: "update"; id: string; data: EmployeeFields; effective: string; reason: string }
  | { kind: "status"; id: string; status: EmploymentStatus; effective: string; reason: string }
  | { kind: "request"; data: Omit<LeaveRequest, "id" | "status"> }
  | {
      kind: "decide";
      id: string;
      decision: "Approved" | "Rejected";
      reason: string;
      override?: string;
    }
  | { kind: "cancel"; id: string }
  | Scan
  | {
      kind: "correct";
      id: string;
      data: Pick<Attendance, "clockIn" | "clockOut" | "status">;
      reason: string;
    }
  | {
      kind: "exception";
      id: string;
      action: "Delegate" | "Escalate" | "Resolve";
      delegate?: string;
    }
  | { kind: "shift"; shift: Shift }
  | { kind: "assign"; id: string; shift: string }
  | { kind: "sync"; id: string }
  | { kind: "token"; id: string; revoke: boolean }
  | { kind: "read"; indexes: number[] };

export function nextEmployeeId(db: Database) {
  const max = Math.max(
    ...db.employees.map((e) => (/^E\d+$/.test(e.id) ? Number(e.id.slice(1)) : 0)),
  );
  return `E${max + 1}`;
}

function assert(
  condition: unknown,
  message = "Your current role cannot perform this action.",
): asserts condition {
  if (!condition) throw new Error(message);
}

function trackException(db: Database, row: Attendance) {
  const old = db.exceptions.find((ex) => ex.id === row.id);
  const needsReview =
    ["Absent", "Late", "Leave Approved"].includes(row.status) || row.flag === "Post-Cutoff Flagged";
  if (old) old.resolved = !needsReview;
  else if (needsReview)
    db.exceptions.unshift({ id: row.id, level: 0, deadline: Date.now() + 3600000 });
}

function propagateLeave(db: Database, request: LeaveRequest, approve: boolean) {
  const { employeeId, id: leaveId } = request;
  const days = weekdays(request.from, request.to);
  if (approve) db.approvedLeave.push({ leaveId, employeeId, days });
  else db.approvedLeave = db.approvedLeave.filter((l) => l.leaveId !== leaveId);
  for (const date of days) {
    let row = db.attendance.find((r) => r.employeeId === employeeId && r.date === date);
    if (row?.clockIn) continue;
    if (approve) {
      if (!row) {
        row = {
          id: `AT-${date.replaceAll("-", "")}-${employeeId}`,
          date,
          employeeId,
          shift: db.employeeShifts[employeeId],
          clockIn: "",
          clockOut: "",
          status: "Leave Approved",
          flag: "Normal",
          beforeLeave: null,
        };
        db.attendance.push(row);
      } else if (row.status !== "Leave Approved") {
        row.beforeLeave = row.status;
        row.status = "Leave Approved";
      }
    } else {
      if (
        !row ||
        row.status !== "Leave Approved" ||
        db.approvedLeave.some((l) => l.employeeId === employeeId && l.days.includes(date))
      )
        continue;
      // A planned work date with no original attendance row disappears on cancellation.
      if (row.beforeLeave === null) {
        db.attendance.splice(db.attendance.indexOf(row), 1);
        continue;
      }
      row.status = row.beforeLeave ?? "Pending Check";
      delete row.beforeLeave;
    }
    if (date <= TODAY) trackException(db, row);
  }
}

// Each command runs against a private copy. Only publish it after all related records succeed.
export function execute(db: Database, role: Role, cmd: Command): string {
  const user = users[role];
  const actor = user.name;
  const at = now();
  const log = (
    table: string,
    record: string,
    action: Audit["action"],
    event: string,
    oldValue: unknown,
    newValue: unknown,
    reason = "",
    effective = TODAY,
  ) => {
    const source = /^[A-Z_]+$/.test(table) ? "Attendance Service" : "Employee Core";
    const entry: Audit = {
      id: `LOG-${Number(db.audit[0].id.slice(4)) + 1}`,
      source,
      table,
      record,
      action,
      event,
      oldValue: structuredClone(oldValue),
      newValue: structuredClone(newValue),
      reason,
      effective,
      actor,
      at,
    };
    db.audit.unshift(entry);
    if (source === "Attendance Service") db.logHistory.unshift(entry);
  };
  const notify = (title: string, message: string, target: string, record: string) => {
    db.notices.unshift({ title, message, target, record, at, read: false });
  };
  switch (cmd.kind) {
    case "read":
      cmd.indexes.forEach((i) => {
        db.notices[i].read = true;
      });
      return "";
    case "add": {
      assert(role === HR);
      const { data } = cmd;
      assert(
        data.name && data.position && data.email && data.target && data.site,
        "Complete all applicant fields.",
      );
      assert(
        !db.applicants.some((a) => a.email.toLowerCase() === data.email.toLowerCase()),
        "An applicant already uses this email.",
      );
      const id = `A${String(db.applicants.length).padStart(3, "0")}`;
      const applicant: Applicant = {
        id,
        ...data,
        start: data.target,
        docs: ["Missing", "Missing"],
        status: "Pending",
      };
      db.applicants.unshift(applicant);
      log("Applicants", id, "CREATE", "applicant.created", null, applicant);
      notify(
        "New applicant",
        `${data.name} · ${id} · Document collection requested`,
        "Onboarding",
        id,
      );
      return `${id} added. Onboarding notified.`;
    }
    case "documents": {
      assert(role === HR);
      const a = db.applicants.find((a) => a.id === cmd.id)!;
      const before = { docs: a.docs, start: a.start };
      assert(cmd.start, "Choose a proposed start date.");
      if (a.status !== "Converted") a.start = cmd.start;
      a.docs = cmd.docs;
      log("Applicants", a.id, "UPDATE", "applicant.document_updated", before, {
        docs: a.docs,
        start: a.start,
      });
      notify("Onboarding updated", `${a.name} · Documents and start date updated`, "HR", a.id);
      return `Onboarding updated for ${a.name}.`;
    }
    case "start": {
      assert(role === HR);
      const a = db.applicants.find((a) => a.id === cmd.id)!;
      assert(a.status !== "Converted", "This case is already closed.");
      const old = { status: a.status };
      if (cmd.status === "Deferred") {
        assert(cmd.reason.trim(), "Enter a deferral reason.");
        a.status = "Deferred";
        a.feedback = cmd.reason;
        log(
          "Applicants",
          a.id,
          "DECISION",
          "applicant.deferred",
          old,
          { status: a.status },
          cmd.reason,
        );
        notify("Start deferred", `${a.name} · ${cmd.reason}`, "Onboarding", a.id);
        return `${a.id} deferred. Onboarding notified for follow-up.`;
      }
      const id = nextEmployeeId(db);
      const dept = departments.find((d) => d.positions.includes(a.position)) ?? departments[0];
      const e: Employee = {
        id,
        name: a.name,
        photo: a.photo,
        type: "Regular",
        site: a.site,
        department: dept.id,
        position: a.position,
        manager: dept.manager,
        status: cmd.status,
        synced: at,
      };
      const conversion = { applicantId: a.id, employeeId: id, date: a.start };
      db.employees.unshift(e);
      db.conversions.unshift(conversion);
      db.employeeShifts[id] = "SH-DAY";
      db.balances[id] = { Vacation: 10, Sick: 10, Emergency: 3 };
      const reason = `Converted from ${a.id}`;
      db.history.unshift({
        employeeId: id,
        date: a.start,
        title: "Employee created",
        detail: `${a.position} · ${cmd.status}`,
        reason,
        actor,
      });
      a.status = "Converted";
      delete a.feedback;
      log(
        "ApplicantConversions",
        a.id,
        "DECISION",
        "applicant.converted",
        old,
        conversion,
        "Start approved",
        a.start,
      );
      log("Employees", id, "CREATE", "employee.created", null, e, reason, a.start);
      notify(
        "New employee created",
        `${a.name} · ${a.id} → ${id} · ${cmd.status}`,
        "Onboarding, Attendance",
        id,
      );
      return `${a.name} converted to ${id}. Onboarding and Attendance notified.`;
    }
    case "update":
    case "status": {
      assert(role === HR);
      assert(cmd.reason.trim() && cmd.effective, "An effective date and reason are required.");
      const e = employee(db, cmd.id);
      const before = { ...e };
      let title: string;
      let detail: string;
      if (cmd.kind === "status") {
        assert(cmd.status !== e.status, "Choose a different employment status.");
        title = "Status changed";
        detail = `${e.status} → ${cmd.status}`;
        e.status = cmd.status;
      } else {
        assert(cmd.data.name && cmd.data.position, "Name and position cannot be blank.");
        title = "Record updated";
        detail = (Object.keys(cmd.data) as (keyof EmployeeFields)[])
          .flatMap((key) => {
            if (before[key] === cmd.data[key]) return [];
            const display = (v: string) =>
              key === "department" ? department(v).name : v || "None";
            return [`${display(before[key])} → ${display(cmd.data[key])}`];
          })
          .join(" · ");
        assert(detail, "Change at least one field before saving.");
        Object.assign(e, cmd.data);
      }
      e.synced = at;
      db.history.unshift({
        employeeId: e.id,
        date: cmd.effective,
        title,
        detail,
        reason: cmd.reason,
        actor,
      });
      log(
        "Employees",
        e.id,
        cmd.kind === "status" ? "STATUS_CHANGE" : "UPDATE",
        cmd.kind === "status" ? "employee.status_changed" : "employee.updated",
        before,
        e,
        cmd.reason,
        cmd.effective,
      );
      notify(title, `${e.name} · ${detail}`, "Attendance, Onboarding", e.id);
      return `${e.id} updated. Attendance and Onboarding notified.`;
    }
    case "request": {
      const e = employee(db, cmd.data.employeeId);
      assert(role === HR || e.id === user.id);
      assert(
        cmd.data.reason.trim() && weekdays(cmd.data.from, cmd.data.to).length,
        "Select a valid weekday range and enter a reason.",
      );
      const id = `LR-2026-${String(Math.max(...db.leaves.map((l) => Number(l.id.split("-").at(-1)))) + 1).padStart(3, "0")}`;
      const request: LeaveRequest = { ...cmd.data, id, status: "Pending" };
      db.leaves.unshift(request);
      log("LeaveRequests", id, "CREATE", "leave.submitted", null, request, request.reason);
      notify(
        "Leave approval requested",
        `${e.name} · ${request.type} leave · ${id}`,
        [e.manager, "HR"].filter(Boolean).join(", "),
        id,
      );
      return `${id} submitted as Pending.`;
    }
    case "decide":
    case "cancel": {
      const request = db.leaves.find((l) => l.id === cmd.id)!;
      const e = employee(db, request.employeeId);
      const old = { ...request };
      const balances = db.balances[e.id];
      const { available, paid, unpaid, balance } = creditSplit(db, request);
      const transaction = (reversal: boolean) => {
        const multiplier = reversal ? -1 : 1;
        const tx = {
          leaveId: cmd.id,
          employeeId: e.id,
          type: request.type,
          paid: paid * multiplier,
          unpaid: unpaid * multiplier,
          balance: balances[request.type],
          at,
          reversal,
        };
        db.transactions.unshift(tx);
        log(
          "LeaveTransactions",
          cmd.id,
          "CREATE",
          reversal ? "leave.restored" : "leave.deducted",
          null,
          tx,
        );
        propagateLeave(db, request, !reversal);
      };
      if (cmd.kind === "cancel") {
        assert(role === HR || user.id === e.id);
        assert(["Pending", "Approved"].includes(request.status), "Leave is already closed.");
        if (request.status === "Approved") {
          balances[request.type] += paid;
          transaction(true);
        }
        request.status = "Cancelled";
        log("LeaveRequests", cmd.id, "STATUS_CHANGE", "leave.cancelled", old, request);
        notify(
          "Leave cancelled",
          `${e.name} · ${request.id}`,
          `${e.manager || "Manager"}, Attendance`,
          request.id,
        );
        return "Leave cancelled. Manager and Attendance notified.";
      }
      assert(canDecide(role, e));
      assert(request.status === "Pending", "This leave request has already been decided.");
      if (cmd.override !== undefined)
        assert(role === HR && cmd.override.trim(), "HR override requires a reason.");
      if (cmd.decision === "Rejected") assert(cmd.reason.trim(), "Enter a rejection reason.");
      db.approvals.unshift({
        leaveId: cmd.id,
        decision: cmd.decision,
        actor,
        at,
        reason: cmd.reason,
        override: cmd.override,
        available,
      });
      request.status = cmd.decision;
      if (cmd.decision === "Approved") {
        balances[request.type] = balance;
        transaction(false);
      }
      const reason = [cmd.override && `HR override: ${cmd.override}`, cmd.reason]
        .filter(Boolean)
        .join(" · ");
      log(
        "LeaveRequests",
        cmd.id,
        "DECISION",
        "leave.decision",
        old,
        { ...request, override: cmd.override },
        reason,
      );
      notify(
        `Leave ${cmd.decision.toLowerCase()}`,
        `${e.name} · ${cmd.id}`,
        `${e.id}${cmd.decision === "Approved" ? ", Attendance" : ""}`,
        request.id,
      );
      return cmd.decision === "Approved"
        ? `Approved · ${paid} paid, ${unpaid} unpaid · ${balance.toFixed(1)} credits left.`
        : "Request rejected. Credits unchanged.";
    }
    case "scan": {
      assert(role === HR || role === ADMIN);
      const e = employee(db, cmd.employeeId);
      const shift = db.shifts.find((s) => s.id === db.employeeShifts[e.id])!;
      const check = cmd.mode === "No clock-in leave check";
      const offline = cmd.mode === "Offline queued scan";
      const date = check ? cmd.date : workDate(shift, cmd.date, cmd.time);
      const id = `AT-${date.replaceAll("-", "")}-${e.id}`;
      const previous = db.attendance.find((a) => a.id === id);
      const row: Attendance = previous
        ? { ...previous }
        : {
            id,
            date,
            employeeId: e.id,
            shift: shift.id,
            clockIn: "",
            clockOut: "",
            status: "Pending Check",
            flag: "Normal",
          };
      let result: string;
      if (check) {
        assert(
          !row.clockIn,
          "A clock-in exists for this employee and date. Choose a different date.",
        );
        const onLeave = db.approvedLeave.some(
          (l) => l.employeeId === e.id && l.days.includes(date),
        );
        row.status = cmd.pending ? "Pending Check" : onLeave ? "Leave Approved" : "Absent";
        result = `GET /v1/leave · ${e.id} · ${date} → ${row.status}`;
        log("ATTENDANCE", id, "UPDATE", "attendance.leave_checked", previous ?? null, row);
      } else {
        const event_id = cmd.mode === "Duplicate event_id" ? "9f2c-0071" : cmd.eventId.trim();
        assert(event_id && cmd.time, "Enter an event ID and scan time.");
        if (db.events.some((event) => event.event_id === event_id))
          return "200 OK Acknowledged - Duplicate Ignored, Not Saved Again";
        const token = db.tokens.find((t) => t.id === cmd.terminal)!;
        assert(
          !token.revoked && token.expires > Date.now(),
          "401 Unauthorized · Ask System Admin to issue a new terminal token.",
        );
        const scanned_at = `${cmd.date}T${cmd.time}:00`;
        assert(!offline || scanned_at < at, "Offline scans must precede the receipt time.");
        const received_at = offline ? at : scanned_at;
        const event = {
          event_id,
          employee_id: e.id,
          terminal: cmd.terminal,
          type: cmd.type,
          scanned_at,
          received_at,
        };
        db.events.unshift(event);
        if (cmd.type === "Clock-in") {
          row.clockIn = cmd.time;
          row.status = cmd.time > shift.start || date !== cmd.date ? "Late" : "Present";
        } else {
          row.clockOut = cmd.time;
          if (!row.clockIn) row.status = "Pending Check";
        }
        row.flag = offline
          ? date <= CUTOFF
            ? "Post-Cutoff Flagged"
            : "Offline Delayed"
          : "Normal";
        log("ATTENDANCE_EVENTS", event_id, "CREATE", "attendance.scanned", null, event);
        result = `201 Created · ${row.status} · ${row.flag} · scanned_at ${scanned_at} · received_at ${received_at}`;
      }
      if (previous) Object.assign(previous, row);
      else db.attendance.unshift(row);
      trackException(db, row);
      return result;
    }
    case "correct": {
      assert(role === HR);
      assert(cmd.reason.trim(), "A reason is required for corrections.");
      const row = db.attendance.find((a) => a.id === cmd.id)!;
      const before = { ...row };
      Object.assign(row, cmd.data);
      log(
        "ATTENDANCE",
        row.id,
        "PATCH_CORRECTION",
        "attendance.patched",
        before,
        row,
        cmd.reason,
        row.date,
      );
      trackException(db, row);
      return "Correction saved to Log History and the audit ledger.";
    }
    case "exception": {
      const item = db.exceptions.find((x) => x.id === cmd.id)!;
      const row = db.attendance.find((a) => a.id === cmd.id)!;
      const e = employee(db, row.employeeId);
      assert(canDecide(role, e));
      const before = { ...item };
      if (cmd.action === "Delegate") {
        assert(cmd.delegate, "Choose a delegate.");
        item.delegate = cmd.delegate;
      } else if (cmd.action === "Escalate") {
        assert(item.level < escalationPath.length - 1);
        item.level++;
        item.deadline = Date.now() + 3600000;
        delete item.delegate;
      } else {
        item.resolved = true;
        if (row.flag === "Post-Cutoff Flagged") row.flag = "Offline Delayed";
      }
      log("ATTENDANCE", row.id, "UPDATE", "attendance.exception_updated", before, item, cmd.action);
      notify(
        `Exception ${cmd.action.toLowerCase()}d`,
        `${e.name} · ${row.status}`,
        item.delegate || escalationPath[item.level],
        row.id,
      );
      return "Exception queue updated.";
    }
    case "shift": {
      assert(role === HR);
      const shift = db.shifts.find((s) => s.id === cmd.shift.id)!;
      assert(cmd.shift.start !== cmd.shift.end, "Choose different start and end times.");
      log("SHIFTS", shift.id, "UPDATE", "shift.updated", shift, cmd.shift);
      Object.assign(shift, cmd.shift);
      return "Shift schedule updated.";
    }
    case "assign": {
      assert(role === HR);
      log(
        "EMPLOYEE_SHIFTS",
        cmd.id,
        "UPDATE",
        "shift.assigned",
        db.employeeShifts[cmd.id],
        cmd.shift,
      );
      db.employeeShifts[cmd.id] = cmd.shift;
      return `${cmd.id} assigned to ${cmd.shift}.`;
    }
    case "sync": {
      assert(role === HR || role === ADMIN);
      const t = db.terminals.find((t) => t.id === cmd.id)!;
      const token = db.tokens.find((k) => k.id === t.id)!;
      assert(
        !token.revoked && token.expires > Date.now(),
        "401 Unauthorized · Issue a new token under API & Security first.",
      );
      const before = { ...t, queued: t.queued.length };
      for (const event of t.queued) {
        execute(db, role, {
          kind: "scan",
          mode: "Offline queued scan",
          terminal: t.id,
          type: event.type,
          eventId: event.event_id,
          employeeId: event.employee_id,
          date: event.scanned_at.slice(0, 10),
          time: event.scanned_at.slice(11, 16),
          pending: false,
        });
      }
      t.online = true;
      t.lastSync = at;
      t.queued = [];
      log("TERMINALS", t.id, "UPDATE", "terminal.synced", before, { ...t, queued: 0 });
      notify(
        "Terminal synced",
        `${t.location} · ${before.queued} events synced`,
        "HR, System Admin",
        t.id,
      );
      return `${t.location} synced · ${before.queued} queued events processed.`;
    }
    case "token": {
      assert(role === ADMIN);
      const token = db.tokens.find((t) => t.id === cmd.id)!;
      const before = { ...token };
      token.revoked = cmd.revoke;
      token.expires = cmd.revoke ? 0 : Date.now() + 3600000;
      const terminal = db.terminals.find((t) => t.id === cmd.id);
      if (terminal && cmd.revoke) terminal.online = false;
      log(
        "SERVICE_TOKENS",
        cmd.id,
        "STATUS_CHANGE",
        cmd.revoke ? "token.revoked" : "token.issued",
        before,
        token,
      );
      return cmd.revoke
        ? `Key revoked for ${cmd.id}.`
        : `New 60-minute token issued for ${cmd.id}.`;
    }
  }
}
