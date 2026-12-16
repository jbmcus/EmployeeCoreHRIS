import { useState } from "react";
import { Link } from "react-router";
import { Download, Monitor, Pencil, RefreshCw, UserRoundCheck } from "lucide-react";
import { ADMIN, HR, TODAY, employee, payroll } from "./model";
import { useStore } from "./store";
import {
  Actions,
  Alert,
  Badge,
  Button,
  Dialog,
  EmployeeOptions,
  Endpoint,
  Field,
  PanelTitle,
  Table,
  TimerLabel,
  TimeStamp,
  usePages,
} from "./ui";

export function ShiftsAndTerminals() {
  const { db, role, open, submit } = useStore();
  return (
    <div className="grid min-w-0 gap-5">
      <section className="panel">
        <PanelTitle
          action={
            <Link className="text-link" to="/security?tab=tokens">
              Token manager
            </Link>
          }
        >
          Terminals
        </PanelTitle>
        <Table columns={["Terminal", "Connection", "Queued", "Last sync", "Token TTL", ""]}>
          {db.terminals.map((t) => (
            <tr key={t.id}>
              <td>
                <div className="flex items-center gap-3">
                  <span className="mini-device">
                    <Monitor size={17} />
                  </span>
                  <div>
                    <strong>{t.location}</strong>
                    <small className="sub">
                      <code>{t.id}</code>
                    </small>
                  </div>
                </div>
              </td>
              <td>
                <Badge dot>{t.online ? "Online" : "Offline"}</Badge>
              </td>
              <td>
                <span className="mono">{t.queued.length}</span> events
              </td>
              <td>
                <TimeStamp value={t.lastSync} />
              </td>
              <td>
                <TimerLabel token={db.tokens.find((k) => k.id === t.id)!} />
              </td>
              <td className="actions">
                {(role === HR || role === ADMIN) && (
                  <Button
                    className="sm"
                    icon={RefreshCw}
                    onClick={() => submit({ kind: "sync", id: t.id })}
                  >
                    Trigger Terminal Sync
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </section>
      <section className="panel">
        <PanelTitle
          action={
            role === HR && (
              <Button
                className="sm"
                intent="tinted"
                icon={UserRoundCheck}
                onClick={() => open("assign")}
              >
                Assign Shift
              </Button>
            )
          }
        >
          Shift assignments
        </PanelTitle>
        <Table columns={["Shift", "Shift ID", "Start", "End", "Work date", "Employees", ""]}>
          {db.shifts.map((s) => (
            <tr key={s.id}>
              <td>
                <strong>{s.name}</strong>
              </td>
              <td>
                <code>{s.id}</code>
              </td>
              <td className="mono">{s.start}</td>
              <td className="mono">{s.end}</td>
              <td>
                {s.end < s.start ? (
                  <Badge color="indigo">Overnight · Start date</Badge>
                ) : (
                  "Same day"
                )}
              </td>
              <td>{Object.values(db.employeeShifts).filter((id) => id === s.id).length}</td>
              <td className="actions">
                {role === HR && (
                  <Button className="sm" icon={Pencil} onClick={() => open("shift", s.id)}>
                    Edit
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </section>
      <Alert>
        Overnight shifts are anchored to their start date. A 22:00 clock-in and 07:00 clock-out on
        the following morning count as one work date.
      </Alert>
    </div>
  );
}

export function EditShift({ id }: { id: string }) {
  const { db, submit } = useStore();
  const original = db.shifts.find((s) => s.id === id)!;
  const [start, setStart] = useState(original.start);
  const [end, setEnd] = useState(original.end);
  return (
    <Dialog
      title={`Edit ${original.name.toLowerCase()}`}
      subtitle={<code>{original.id}</code>}
      onSubmit={() => submit({ kind: "shift", shift: { ...original, start, end } })}
      footer={<Actions label="Save Shift" disabled={start === end} />}
    >
      <div className="form-grid">
        <Field label="Start time">
          <input required type="time" value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label="End time">
          <input required type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>
      </div>
      {end < start && (
        <Alert>Overnight shift · Clock-out is anchored to the previous start date.</Alert>
      )}
    </Dialog>
  );
}

export function AssignShift() {
  const { db, submit } = useStore();
  const [id, setId] = useState("E-00123");
  const [shift, setShift] = useState(db.employeeShifts[id]);
  return (
    <Dialog
      title="Assign Shift"
      onSubmit={() => submit({ kind: "assign", id, shift })}
      footer={<Actions label="Assign Shift" disabled={shift === db.employeeShifts[id]} />}
    >
      <Field label="Employee">
        <select
          value={id}
          onChange={(e) => {
            setId(e.target.value);
            setShift(db.employeeShifts[e.target.value]);
          }}
        >
          <EmployeeOptions people={db.employees.filter((e) => e.status !== "Separated")} />
        </select>
      </Field>
      <Field label="Shift">
        <select value={shift} onChange={(e) => setShift(e.target.value)}>
          {db.shifts.map((s) => (
            <option key={s.id} value={s.id}>
              {s.id} · {s.start}–{s.end}
            </option>
          ))}
        </select>
      </Field>
      <Alert>
        Changes apply to new attendance records. Historical shift assignments are preserved.
      </Alert>
    </Dialog>
  );
}

export function Payroll() {
  const { db } = useStore();
  const [cutoff, setCutoff] = useState(TODAY);
  const rows = payroll(db, cutoff);
  const { items, footer } = usePages(rows, cutoff);
  const flagged = db.attendance.filter(
    (r) => r.date <= cutoff && r.flag === "Post-Cutoff Flagged",
  ).length;
  function download() {
    const csv = [
      "employee_id,days,hours,late,leave_submitted,absent",
      ...rows.map((r) =>
        [r.employee_id, r.days, r.hours, r.late, r.leave_submitted, r.absent].join(","),
      ),
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `attendance-${cutoff}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className="grid gap-4 min-w-0">
      <section className="panel toolbar">
        <label className="flex gap-3 items-center text-[13px] font-medium">
          Cutoff date
          <input type="date" value={cutoff} onChange={(e) => setCutoff(e.target.value)} />
        </label>
        <span className="ml-auto">
          <Endpoint>{`GET /api/v1/attendance/export?cutoff=${cutoff}`}</Endpoint>
        </span>
        <Button intent="primary" icon={Download} onClick={download} disabled={!rows.length}>
          Download Cutoff CSV
        </Button>
      </section>
      {!!flagged && (
        <Alert type="warn">
          {flagged} post-cutoff record{flagged !== 1 && "s"} excluded pending review.
        </Alert>
      )}
      <section className="panel">
        <PanelTitle action={<small>{rows.length} employees</small>}>Export preview</PanelTitle>
        <Table
          columns={["Employee ID", "Days", "Hours", "Late", "Leave submitted", "Absent"]}
          empty={!items.length}
        >
          {items.map((row) => (
            <tr key={row.employee_id}>
              <td>
                <code>{row.employee_id}</code>
                <small className="sub">{employee(db, row.employee_id).name}</small>
              </td>
              {[row.days, row.hours, row.late, row.leave_submitted, row.absent].map((n, i) => (
                <td className="mono" key={i}>
                  {n}
                </td>
              ))}
            </tr>
          ))}
        </Table>
        {footer}
      </section>
    </div>
  );
}
