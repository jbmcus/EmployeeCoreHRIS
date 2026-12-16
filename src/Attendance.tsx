import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { ArrowRight, Check, ChevronRight, Fingerprint, Pencil, ScanLine } from "lucide-react";
import {
  ADMIN,
  CUTOFF,
  EMPLOYEE,
  HR,
  TODAY,
  attendanceStates,
  canDecide,
  canSee,
  dateLabel,
  department,
  employee,
  escalationPath,
  openExceptions,
  workDate,
  type AttendanceStatus,
} from "./model";
import { useStore } from "./store";
import { type Scan } from "./actions";
import {
  Actions,
  Alert,
  Badge,
  Button,
  Detail,
  Dialog,
  EmployeeOptions,
  Endpoint,
  Field,
  Filter,
  Heading,
  Identity,
  Restricted,
  SearchBox,
  Table,
  useCountdown,
  usePages,
  useTabs,
} from "./ui";
import { Payroll, ShiftsAndTerminals } from "./Operations";

function DailyLog() {
  const { db, role, open } = useStore();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [flag, setFlag] = useState("");
  const status = params.get("status") || "";
  const date = params.get("date") ?? TODAY;
  const change = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next, { replace: true });
  };
  const rows = db.attendance.filter((a) => {
    const e = employee(db, a.employeeId);
    return (
      canSee(role, e) &&
      (!date || date === a.date) &&
      (!status || status === a.status) &&
      (!flag || flag === a.flag) &&
      `${e.name} ${e.id} ${a.shift}`.toLowerCase().includes(query.toLowerCase())
    );
  });
  const { items, footer } = usePages(rows, query + flag + date + status);
  return (
    <section className="panel">
      <div className="toolbar">
        <SearchBox value={query} onChange={setQuery} placeholder="Search employees or shifts..." />
        <input
          type="date"
          title="Work date"
          aria-label="Work date"
          value={date}
          onChange={(e) => change("date", e.target.value)}
        />
        <Filter
          label="All statuses"
          value={status}
          options={attendanceStates}
          onChange={(s) => change("status", s)}
        />
        <Filter
          label="All sync flags"
          value={flag}
          options={["Normal", "Offline Delayed", "Post-Cutoff Flagged"]}
          onChange={setFlag}
        />
      </div>
      <Table
        columns={[
          "Work date",
          "Employee",
          "Shift",
          "Clock-in",
          "Clock-out",
          "Status",
          "Sync flag",
          "",
        ]}
        empty={!items.length}
      >
        {items.map((row) => {
          const person = employee(db, row.employeeId);
          return (
            <tr key={row.id} className="clickable" onClick={() => open("log", row.id)}>
              <td>{dateLabel(row.date)}</td>
              <td>
                <Identity person={person} detail={<code>{person.id}</code>} />
              </td>
              <td>
                <code>{row.shift}</code>
              </td>
              <td className="mono">{row.clockIn || "—"}</td>
              <td className="mono">{row.clockOut || "—"}</td>
              <td>
                <Badge dot>{row.status}</Badge>
              </td>
              <td>
                {row.flag === "Normal" ? (
                  <span className="text-slate-500">Normal</span>
                ) : (
                  <Badge>{row.flag}</Badge>
                )}
              </td>
              <td className="actions">
                {role === HR ? (
                  <button
                    className="icon-btn"
                    title="Correct attendance"
                    aria-label={`Correct attendance for ${person.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      open("correct", row.id);
                    }}
                  >
                    <Pencil size={15} />
                  </button>
                ) : (
                  <button className="row-chevron" aria-label={`View attendance for ${person.name}`}>
                    <ChevronRight />
                  </button>
                )}
              </td>
            </tr>
          );
        })}
      </Table>
      {footer}
    </section>
  );
}

export function AttendanceDetails({ id }: { id: string }) {
  const { db, open, role } = useStore();
  const event = db.events.find((ev) => ev.event_id === id);
  const row = event
    ? db.attendance.find((a) => {
        const shift = db.shifts.find((s) => s.id === a.shift)!;
        return (
          a.employeeId === event.employee_id &&
          a.date === workDate(shift, event.scanned_at.slice(0, 10), event.scanned_at.slice(11, 16))
        );
      })
    : db.attendance.find((a) => a.id === id);
  const e = employee(db, row?.employeeId ?? event!.employee_id);
  const events = row
    ? db.events.filter((ev) => {
        const shift = db.shifts.find((s) => s.id === row.shift)!;
        return (
          ev.employee_id === row.employeeId &&
          row.date === workDate(shift, ev.scanned_at.slice(0, 10), ev.scanned_at.slice(11, 16))
        );
      })
    : [event!];
  return (
    <Dialog
      title="Attendance record"
      drawer
      subtitle={<code>{row?.id ?? id}</code>}
      footer={
        role === HR &&
        row && (
          <Button icon={Pencil} intent="primary" onClick={() => open("correct", row.id)}>
            Correct Attendance
          </Button>
        )
      }
    >
      <div className="group-line">
        <Identity person={e} detail={<code>{e.id}</code>} size={44} />
        {row && <Badge dot>{row.status}</Badge>}
      </div>
      {row && (
        <>
          <div className="details">
            <Detail label="Work date">{dateLabel(row.date)}</Detail>
            <Detail label="Shift">
              <code>{row.shift}</code>
            </Detail>
            <Detail label="Clock-in">
              <code>{row.clockIn || "—"}</code>
            </Detail>
            <Detail label="Clock-out">
              <code>{row.clockOut || "—"}</code>
            </Detail>
            <Detail label="Sync flag">
              <Badge>{row.flag}</Badge>
            </Detail>
          </div>
          {row.flag === "Post-Cutoff Flagged" && (
            <Alert type="warn">
              This event was received after payroll cutoff and is excluded from export until
              resolved.
            </Alert>
          )}
        </>
      )}
      <h3 className="section-line">Attendance events</h3>
      {!events.length && <p>No terminal scans on this work date.</p>}
      {events.map((ev) => (
        <div className="inset-box" key={ev.event_id}>
          <div className="group-line">
            <strong>{ev.type}</strong>
            <code>{ev.event_id}</code>
          </div>
          <div className="group-line">
            Terminal<code>{ev.terminal}</code>
          </div>
          <div className="group-line">
            scanned_at<code>{ev.scanned_at}</code>
          </div>
          <div className="group-line">
            received_at<code>{ev.received_at}</code>
          </div>
        </div>
      ))}
    </Dialog>
  );
}

const modes: Scan["mode"][] = [
  "Valid scan",
  "Duplicate event_id",
  "Offline queued scan",
  "No clock-in leave check",
];
function eventId() {
  return crypto
    .randomUUID()
    .slice(0, 9)
    .replace(/^(.{4})(.{4}).$/, "$1-$2");
}

export function ScanDialog() {
  const { db, submit, close } = useStore();
  const [scan, setScan] = useState<Scan>(() => ({
    kind: "scan",
    mode: modes[0],
    employeeId: "E104",
    terminal: "TERM-MKT-01",
    eventId: eventId(),
    time: "07:55",
    date: TODAY,
    type: "Clock-in",
    pending: false,
  }));
  const [result, setResult] = useState("");
  const navigate = useNavigate();
  const check = scan.mode === modes[3];
  const duplicate = scan.mode === modes[1];
  const offline = scan.mode === modes[2];
  const update = (patch: Partial<Scan>) => {
    setResult("");
    setScan({ ...scan, ...patch });
  };
  const doScan = () => {
    const response = submit(scan, "keep");
    setResult(response ?? "");
    if (response?.startsWith("201")) setScan({ ...scan, eventId: eventId() });
  };
  const view = () => {
    const shift = db.shifts.find((s) => s.id === db.employeeShifts[scan.employeeId])!;
    const date = check ? scan.date : workDate(shift, scan.date, scan.time);
    navigate(`/attendance?date=${date}`);
    close();
  };
  return (
    <Dialog
      title="Simulate Terminal Scan"
      subtitle={<Endpoint>{check ? "GET /v1/leave" : "POST /api/v1/attendance/events"}</Endpoint>}
      footer={
        <>
          {result && !duplicate && (
            <button type="button" className="text-link mr-auto" onClick={view}>
              View log <ArrowRight />
            </button>
          )}
          <Button onClick={close}>Close</Button>
          <Button type="submit" intent="primary" icon={ScanLine}>
            {check ? "Check Leave" : "Simulate Scan"}
          </Button>
        </>
      }
      onSubmit={doScan}
    >
      <Field label="Scenario">
        <select
          value={scan.mode}
          onChange={(e) => {
            const mode = e.target.value as Scan["mode"];
            update({
              mode,
              date: mode === modes[2] ? CUTOFF : TODAY,
              eventId: eventId(),
              pending: false,
              employeeId: "E104",
            });
          }}
        >
          {modes.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </Field>
      {duplicate ? (
        <div className="inset-box">
          <div className="group-line">
            Existing event_id<code>9f2c-0071</code>
          </div>
          <div className="group-line">
            Employee<code>E-00123</code>
          </div>
          <div className="group-line">
            Saved events<code>{db.events.length}</code>
          </div>
        </div>
      ) : (
        <>
          <div className="form-grid">
            <Field label="Employee" wide>
              <select
                value={scan.employeeId}
                onChange={(e) => update({ employeeId: e.target.value })}
              >
                <EmployeeOptions people={db.employees.filter((p) => p.status !== "Separated")} />
              </select>
            </Field>
            {!check && (
              <>
                <Field label="Scan type">
                  <select
                    value={scan.type}
                    onChange={(e) =>
                      update({
                        type: e.target.value as Scan["type"],
                        time: e.target.value === "Clock-in" ? "07:55" : "17:05",
                      })
                    }
                  >
                    <option>Clock-in</option>
                    <option>Clock-out</option>
                  </select>
                </Field>
                <Field label="Terminal">
                  <select
                    value={scan.terminal}
                    onChange={(e) => update({ terminal: e.target.value })}
                  >
                    {db.terminals.map((t) => (
                      <option key={t.id}>{t.id}</option>
                    ))}
                  </select>
                </Field>
              </>
            )}
            <Field label={check ? "Work date" : "Scan date"}>
              <input
                type="date"
                required
                value={scan.date}
                max={offline ? TODAY : undefined}
                onChange={(e) => update({ date: e.target.value })}
              />
            </Field>
            {check ? (
              <Field label="Leave service">
                <select
                  value={scan.pending ? "pending" : "ok"}
                  onChange={(e) => update({ pending: e.target.value === "pending" })}
                >
                  <option value="ok">Available</option>
                  <option value="pending">Unavailable</option>
                </select>
              </Field>
            ) : (
              <>
                <Field label="Scan time">
                  <input
                    type="time"
                    required
                    value={scan.time}
                    onChange={(e) => update({ time: e.target.value })}
                  />
                </Field>
                <Field label="event_id" wide>
                  <input
                    className="mono"
                    value={scan.eventId}
                    required
                    maxLength={48}
                    onChange={(e) => update({ eventId: e.target.value })}
                  />
                </Field>
              </>
            )}
          </div>
          {offline && (
            <Alert type="warn">
              Received today. Scans for work dates on or before {dateLabel(CUTOFF)} are flagged
              after cutoff.
            </Alert>
          )}
          {check && (
            <Alert>
              Try E-00126 for approved leave or E105 for no leave on Dec 14. An unavailable service
              returns Pending Check.
            </Alert>
          )}
        </>
      )}
      {result && (
        <Alert type="success">
          <span className="mono">{result}</span>
        </Alert>
      )}
    </Dialog>
  );
}

export function Correction({ id }: { id: string }) {
  const { db, submit } = useStore();
  const row = db.attendance.find((r) => r.id === id)!;
  const [reason, setReason] = useState("");
  return (
    <Dialog
      title="HR Attendance Correction"
      subtitle={<Endpoint>{`PATCH /api/v1/attendance/${id}`}</Endpoint>}
      footer={<Actions label="Save Correction" disabled={!reason.trim()} />}
      onSubmit={(e) => {
        const data = new FormData(e.currentTarget);
        submit({
          kind: "correct",
          id,
          data: {
            clockIn: String(data.get("clock_in")),
            clockOut: String(data.get("clock_out")),
            status: data.get("status") as AttendanceStatus,
          },
          reason: reason.trim(),
        });
      }}
    >
      <Identity
        person={employee(db, row.employeeId)}
        detail={`${row.employeeId} · ${dateLabel(row.date)} · ${row.shift}`}
      />
      <div className="form-grid">
        <Field label="Clock-in">
          <input type="time" name="clock_in" defaultValue={row.clockIn} />
        </Field>
        <Field label="Clock-out">
          <input type="time" name="clock_out" defaultValue={row.clockOut} />
        </Field>
        <Field label="Status" wide>
          <select name="status" defaultValue={row.status}>
            {attendanceStates.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="Reason for correction" wide>
          <textarea
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explain the correction"
          />
        </Field>
      </div>
      <Alert>
        The original values and this reason will be retained in LOG_HISTORY and AuditLogs.
      </Alert>
    </Dialog>
  );
}

function Sla({ deadline }: { deadline: number }) {
  const { display, seconds } = useCountdown(deadline);
  return (
    <Badge color={seconds <= 0 ? "red" : seconds < 600 ? "amber" : "slate"}>
      <span className="mono">{seconds ? display : "Overdue"}</span>
    </Badge>
  );
}

function Exceptions() {
  const { db, role, open, submit } = useStore();
  const rows = openExceptions(db, role);
  return (
    <>
      <div className="compliance">
        <span className="flex items-center gap-2 flex-wrap">
          <strong>Escalation route</strong> · Immediate Supervisor <ArrowRight size={14} />{" "}
          Department Head <ArrowRight size={14} /> HR
        </span>
      </div>
      <section className="panel">
        <Table
          columns={[
            "Employee",
            "Exception",
            "Department & shift",
            "Assigned to",
            "SLA remaining",
            "Actions",
          ]}
          empty={!rows.length}
          message="No exceptions awaiting review"
        >
          {rows.map((item) => {
            const { row } = item;
            const e = employee(db, row.employeeId);
            const target =
              item.delegate ??
              (item.level === 0
                ? e.manager
                : item.level === 1
                  ? department(e.department).manager
                  : "HR");
            return (
              <tr key={item.id}>
                <td>
                  <Identity
                    person={e}
                    detail={<code>{e.id}</code>}
                    action={() => open("log", row.id)}
                  />
                </td>
                <td>
                  <Badge>{row.flag === "Post-Cutoff Flagged" ? row.flag : row.status}</Badge>
                  <small className="sub">{dateLabel(row.date)}</small>
                </td>
                <td>
                  {department(e.department).name}
                  <small className="sub">
                    <code>{row.shift}</code>
                  </small>
                </td>
                <td>
                  <strong>
                    {item.delegate ? employee(db, item.delegate).name : escalationPath[item.level]}
                  </strong>
                  <small className="sub">
                    {item.delegate && "Delegate · "}
                    <code>{target || "HR"}</code>
                  </small>
                </td>
                <td>
                  <Sla deadline={item.deadline} />
                </td>
                <td>
                  {canDecide(role, e) ? (
                    <div className="flex items-center gap-2">
                      <Button className="sm" onClick={() => open("delegate", row.id)}>
                        Assign Delegate
                      </Button>
                      {item.level < 2 && (
                        <button
                          className="text-link"
                          onClick={() =>
                            submit({ kind: "exception", id: row.id, action: "Escalate" })
                          }
                        >
                          Escalate
                        </button>
                      )}
                      <button
                        className="icon-btn"
                        aria-label="Resolve exception"
                        title="Resolve exception"
                        onClick={() => submit({ kind: "exception", id: row.id, action: "Resolve" })}
                      >
                        <Check size={17} />
                      </button>
                    </div>
                  ) : (
                    "View only"
                  )}
                </td>
              </tr>
            );
          })}
        </Table>
      </section>
    </>
  );
}

export function Delegate({ id }: { id: string }) {
  const { db, submit } = useStore();
  const row = db.attendance.find((r) => r.id === id)!;
  const e = employee(db, row.employeeId);
  const [delegate, setDelegate] = useState("");
  return (
    <Dialog
      title="Assign Delegate"
      footer={<Actions label="Assign Delegate" disabled={!delegate} />}
      onSubmit={() => submit({ kind: "exception", id, action: "Delegate", delegate })}
    >
      <Identity person={e} detail={`${row.status} · ${dateLabel(row.date)}`} />
      <Field label="Delegate">
        <select value={delegate} required onChange={(e) => setDelegate(e.target.value)}>
          <option value="">Choose a delegate</option>
          <EmployeeOptions
            people={db.employees.filter((p) => p.id !== e.id && p.id.startsWith("M"))}
          />
        </select>
      </Field>
      <Alert>The delegate receives the exception with the current SLA deadline.</Alert>
    </Dialog>
  );
}

export default function Attendance() {
  const { role, open } = useStore();
  const { nav, selected } = useTabs({
    log: "Daily Attendance Log",
    exceptions: "Exception Escalation Queue",
    terminals: "Shifts & Terminals",
    payroll: "Payroll Export",
  });
  return (
    <>
      <Heading title="Attendance" subtitle="Daily time records, exceptions, and device sync">
        {(role === HR || role === ADMIN) && (
          <Button intent="primary" icon={Fingerprint} onClick={() => open("scan")}>
            Simulate Terminal Scan
          </Button>
        )}
      </Heading>
      {nav}
      {selected === "log" ? (
        <DailyLog />
      ) : selected === "exceptions" ? (
        <Exceptions />
      ) : selected === "terminals" ? (
        role === EMPLOYEE ? (
          <Restricted />
        ) : (
          <ShiftsAndTerminals />
        )
      ) : role === HR ? (
        <Payroll />
      ) : (
        <Restricted />
      )}
    </>
  );
}
