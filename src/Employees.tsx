import { useState } from "react";
import {
  Building2,
  ChevronRight,
  History,
  LockKeyhole,
  Pencil,
  RefreshCw,
  UsersRound,
} from "lucide-react";
import {
  ADMIN,
  HR,
  TODAY,
  canSee,
  dateLabel,
  department,
  departments,
  employee,
  employmentTypes,
  leaveTypes,
  sites,
  statuses,
  type Employee,
  type EmploymentStatus,
} from "./model";
import { useStore } from "./store";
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
  Manager,
  PanelTitle,
  Restricted,
  SearchBox,
  Table,
  TimeStamp,
  usePages,
  useTabs,
} from "./ui";

function PermanentId({ id }: { id: string }) {
  return (
    <span
      title="Permanent ID - Never Reused"
      className="inline-flex items-center gap-1.5 align-middle"
    >
      <code>{id}</code>
      <LockKeyhole size={11} className="text-slate-400" />
    </span>
  );
}

function Directory({ people }: { people: Employee[] }) {
  const { open } = useStore();
  const [query, setQuery] = useState("");
  const [dept, setDept] = useState("");
  const [status, setStatus] = useState("");
  const list = people.filter(
    (e) =>
      (!dept || department(e.department).name === dept) &&
      (!status || e.status === status) &&
      `${e.id} ${e.name} ${e.position} ${e.manager} ${e.department}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const { items, footer } = usePages(list, query + dept + status);
  return (
    <section className="panel">
      <div className="toolbar">
        <SearchBox
          value={query}
          onChange={setQuery}
          placeholder="Search employees, IDs, or positions..."
        />
        <Filter
          label="All departments"
          value={dept}
          options={departments.map((d) => d.name)}
          onChange={setDept}
        />
        <Filter label="All statuses" value={status} options={statuses} onChange={setStatus} />
      </div>
      <Table
        columns={[
          "Employee",
          "Department",
          "Position",
          "Type",
          "Supervisor",
          "Status",
          "Synced",
          "",
        ]}
        empty={!items.length}
      >
        {items.map((e) => (
          <tr key={e.id} className="clickable" onClick={() => open("employee", e.id)}>
            <td>
              <Identity person={e} detail={<PermanentId id={e.id} />} />
            </td>
            <td>{department(e.department).name}</td>
            <td>{e.position}</td>
            <td>{e.type}</td>
            <td>
              <code>{e.manager || "—"}</code>
            </td>
            <td>
              <Badge dot>{e.status}</Badge>
            </td>
            <td>
              <TimeStamp value={e.synced} />
            </td>
            <td>
              <button className="row-chevron" aria-label={`View ${e.name}`}>
                <ChevronRight />
              </button>
            </td>
          </tr>
        ))}
      </Table>
      {footer}
    </section>
  );
}

function Departments({ people }: { people: Employee[] }) {
  return (
    <div className="departments">
      {departments.map((d) => {
        const roster = people.filter((e) => e.department === d.id && e.status !== "Separated");
        return (
          <section className="panel" key={d.id}>
            <PanelTitle action={<code>{d.id}</code>}>
              <Building2 size={18} className="text-indigo-600" />
              {d.name}
            </PanelTitle>
            <div className="p-5">
              <div className="group-line mb-5">
                <Manager id={d.manager} />
                <span className="flex items-center gap-1.5">
                  <UsersRound size={15} />
                  {roster.length}
                </span>
              </div>
              {d.positions.map((p) => (
                <div key={p} className="group-line">
                  {p}
                  <span className="badge slate">
                    {roster.filter((e) => e.position === p).length}
                  </span>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function Timeline({ id }: { id: string }) {
  const { db } = useStore();
  const events = db.history
    .filter((h) => h.employeeId === id)
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div>
      <Endpoint>{`GET /v1/employees/${id}/history`}</Endpoint>
      <ol className="timeline">
        {events.map((h, i) => (
          <li key={i}>
            <div className="group-line">
              <strong>{h.title}</strong>
              <small className="mono">{dateLabel(h.date)}</small>
            </div>
            <div>{h.detail}</div>
            <small>
              {h.reason} · {h.actor}
            </small>
          </li>
        ))}
      </ol>
    </div>
  );
}

function EmploymentHistory({ people }: { people: Employee[] }) {
  const [id, setId] = useState(people[0].id);
  const selected = people.find((e) => e.id === id) ?? people[0];
  return (
    <div className="panel">
      <div className="toolbar">
        <Identity person={selected} detail={<PermanentId id={selected.id} />} />
        <select
          className="filter ml-auto"
          aria-label="Employee history"
          value={selected.id}
          onChange={(e) => setId(e.target.value)}
        >
          <EmployeeOptions people={people} />
        </select>
      </div>
      <div className="section-line p-6">
        <Timeline id={selected.id} />
      </div>
    </div>
  );
}

export default function Employees() {
  const { db, role } = useStore();
  const { nav, selected } = useTabs({
    directory: "Employee Directory",
    departments: "Departments & Positions",
    history: "Employment History",
  });
  const people = db.employees.filter((e) => canSee(role, e));
  if (role === ADMIN) return <Restricted />;
  return (
    <>
      <Heading
        title="Employee Management"
        subtitle={`${people.length} employee records · Permanent IDs are never reused`}
      />
      {nav}
      {selected === "directory" ? (
        <Directory people={people} />
      ) : selected === "departments" ? (
        <Departments people={people} />
      ) : (
        <EmploymentHistory people={people} />
      )}
    </>
  );
}

export function EmployeeProfile({ id }: { id: string }) {
  const { db, role, open } = useStore();
  const e = employee(db, id);
  const shift = db.shifts.find((s) => s.id === db.employeeShifts[id])!;
  const conversion = db.conversions.find((c) => c.employeeId === id);
  return (
    <Dialog
      drawer
      title="Employee 201 Profile"
      subtitle={<PermanentId id={id} />}
      footer={
        role === HR && (
          <>
            <Button icon={RefreshCw} onClick={() => open("status", id)}>
              Change Status
            </Button>
            <Button intent="primary" icon={Pencil} onClick={() => open("update", id)}>
              Update Record
            </Button>
          </>
        )
      }
    >
      <div className="group-line">
        <Identity person={e} size={52} detail={e.position} />
        <Badge dot>{e.status}</Badge>
      </div>
      {e.status === "Incomplete" && (
        <Alert type="warn">This employee’s documents need follow-up in Onboarding.</Alert>
      )}
      <div className="details">
        <Detail label="Department">
          {department(e.department).name} <code>{e.department}</code>
        </Detail>
        <Detail label="Employment type">{e.type}</Detail>
        <Detail label="Immediate supervisor">
          <Manager id={e.manager} />
        </Detail>
        <Detail label="Site">{e.site}</Detail>
        <Detail label="Assigned shift">
          <code>{shift.id}</code> · {shift.start}–{shift.end}
        </Detail>
        <Detail label="Synced">
          <TimeStamp value={e.synced} />
        </Detail>
        {conversion && (
          <Detail label="Converted from">
            <code>{conversion.applicantId}</code>
          </Detail>
        )}
      </div>
      <div className="inset-box">
        <h3 className="mb-3">Remaining leave credits</h3>
        <div className="grid grid-cols-3 gap-3">
          {leaveTypes.map((t) => (
            <Detail key={t} label={t}>
              <span className="mono">{db.balances[id][t].toFixed(1)}</span>
            </Detail>
          ))}
        </div>
      </div>
      <div className="section-line">
        <h3 className="flex gap-2 items-center mb-1">
          <History size={16} />
          Employment history
        </h3>
        <Timeline id={id} />
      </div>
    </Dialog>
  );
}

export function EditEmployee({ id, changeStatus }: { id: string; changeStatus: boolean }) {
  const { db, submit } = useStore();
  const e = employee(db, id);
  const [dept, setDept] = useState(e.department);
  const [position, setPosition] = useState(e.position);
  const [manager, setManager] = useState(e.manager);
  const [status, setStatus] = useState<EmploymentStatus>(e.status);
  const [effective, setEffective] = useState(TODAY);
  const [reason, setReason] = useState("");
  const title = changeStatus ? "Change Status" : "Update Record";
  return (
    <Dialog
      title={title}
      subtitle={
        <Endpoint>
          {changeStatus ? `POST /v1/employees/${id}/status-changes` : `PATCH /v1/employees/${id}`}
        </Endpoint>
      }
      footer={
        <Actions label={title} disabled={!reason.trim() || (changeStatus && status === e.status)} />
      }
      onSubmit={(ev) => {
        const form = new FormData(ev.currentTarget);
        const fields = { id, effective, reason: reason.trim() };
        submit(
          changeStatus
            ? { kind: "status", ...fields, status }
            : {
                kind: "update",
                ...fields,
                data: {
                  name: String(form.get("name")).trim(),
                  position,
                  manager,
                  department: dept,
                  site: String(form.get("site")),
                  type: String(form.get("type")),
                },
              },
          { kind: "employee", id },
        );
      }}
    >
      <Identity person={e} detail={<PermanentId id={id} />} />
      <div className="form-grid">
        {changeStatus ? (
          <Field label="New status">
            <select
              value={status}
              onChange={(ev) => setStatus(ev.target.value as EmploymentStatus)}
            >
              {statuses.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
        ) : (
          <>
            <Field label="Full name">
              <input name="name" defaultValue={e.name} required maxLength={80} />
            </Field>
            <Field label="Site">
              <select name="site" defaultValue={e.site}>
                {sites.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field label="Department">
              <select
                value={dept}
                onChange={(ev) => {
                  const next = department(ev.target.value);
                  setDept(next.id);
                  setManager(next.manager === id ? "" : next.manager);
                  setPosition(next.positions[0]);
                }}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Position">
              <select value={position} onChange={(ev) => setPosition(ev.target.value)}>
                {department(dept).positions.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </Field>
            <Field label="Employment type">
              <select name="type" defaultValue={e.type}>
                {employmentTypes.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="Immediate supervisor">
              <select value={manager} onChange={(ev) => setManager(ev.target.value)}>
                <option value="">None</option>
                <EmployeeOptions
                  people={db.employees.filter((p) => p.id.startsWith("M") && p.id !== id)}
                />
              </select>
            </Field>
          </>
        )}
        <Field label="Effective date" wide={!changeStatus}>
          <input
            required
            type="date"
            value={effective}
            onChange={(e) => setEffective(e.target.value)}
          />
        </Field>
        <Field label="Reason" wide>
          <textarea
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explain this change for the audit ledger"
          />
        </Field>
      </div>
      <Alert>Attendance and Onboarding will be notified. The employee ID will not change.</Alert>
    </Dialog>
  );
}
