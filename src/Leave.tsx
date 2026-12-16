import { useState } from "react";
import { CalendarCheck2, Check, Clock3, Plus, TriangleAlert, X } from "lucide-react";
import {
  ADMIN,
  HR,
  TODAY,
  canDecide,
  canSee,
  creditSplit,
  dateLabel,
  dateRange,
  departments,
  employee,
  leaveTypes,
  users,
  weekdays,
  type LeaveRequest,
  type LeaveType,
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
  Restricted,
  SearchBox,
  Table,
  TimeStamp,
  usePages,
  useTabs,
} from "./ui";

function Requests({ requests }: { requests: LeaveRequest[] }) {
  const { db, role, open } = useStore();
  const [query, search] = useState("");
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const filtered = requests.filter(
    (r) =>
      (!status || r.status === status) &&
      (!type || r.type === type) &&
      `${r.id} ${r.employeeId} ${employee(db, r.employeeId).name}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const { items, footer } = usePages(filtered, query + status + type);
  return (
    <section className="panel">
      <div className="toolbar">
        <SearchBox value={query} onChange={search} placeholder="Search requests or employees..." />
        <Filter label="All leave types" options={leaveTypes} value={type} onChange={setType} />
        <Filter
          label="All statuses"
          options={["Pending", "Approved", "Rejected", "Cancelled"]}
          value={status}
          onChange={setStatus}
        />
      </div>
      <Table
        columns={["Employee", "Request ID", "Leave period", "Credits", "Status", ""]}
        empty={!items.length}
      >
        {items.map((l) => {
          const e = employee(db, l.employeeId);
          const { available, unpaid, paid, days } = creditSplit(db, l);
          return (
            <tr key={l.id} className="clickable" onClick={() => open("leave", l.id)}>
              <td>
                <Identity person={e} detail={<code>{e.id}</code>} />
              </td>
              <td>
                <code>{l.id}</code>
                <small className="sub">{l.type}</small>
              </td>
              <td>
                {dateRange(l.from, l.to)}, {l.to.slice(0, 4)}
                <small className="sub">
                  {days} weekday{days > 1 && "s"}
                </small>
              </td>
              <td>
                {l.status === "Approved" ? (
                  <div className="flex flex-col gap-1">
                    <Badge color="blue">{paid} Paid</Badge>
                    {!!unpaid && <Badge color="amber">{unpaid} Unpaid</Badge>}
                  </div>
                ) : (
                  <>
                    <span className="mono">{available.toFixed(1)}</span> available
                    {unpaid > 0 && l.status === "Pending" && (
                      <div className="mt-1">
                        <Badge
                          color="amber"
                          title={`Auto-splits ${paid} Paid / ${unpaid} Unpaid upon approval`}
                        >
                          <TriangleAlert size={12} />
                          {unpaid.toFixed(1)} Credit Short
                        </Badge>
                      </div>
                    )}
                  </>
                )}
              </td>
              <td>
                <Badge dot>{l.status}</Badge>
              </td>
              <td className="actions">
                <Button className="sm" intent={l.status === "Pending" ? "tinted" : "quiet"}>
                  {l.status === "Pending" && canDecide(role, e)
                    ? "Review & Decide"
                    : "View details"}
                </Button>
              </td>
            </tr>
          );
        })}
      </Table>
      {footer}
    </section>
  );
}

function Transactions({ requests }: { requests: LeaveRequest[] }) {
  const { db } = useStore();
  const rows = db.transactions.filter((t) => requests.some((l) => l.id === t.leaveId));
  return (
    <section className="panel">
      <Table
        columns={["Employee", "Request", "Type", "Paid days", "Unpaid days", "Balance", "Recorded"]}
        empty={!rows.length}
      >
        {rows.map((t, i) => (
          <tr key={i}>
            <td>
              <Identity person={employee(db, t.employeeId)} detail={<code>{t.employeeId}</code>} />
            </td>
            <td>
              <code>{t.leaveId}</code>
              {t.reversal && <small className="sub">Reversal</small>}
            </td>
            <td>{t.type}</td>
            <td className="mono">{t.paid}</td>
            <td className="mono">{t.unpaid}</td>
            <td className="mono">{t.balance.toFixed(1)}</td>
            <td>
              <TimeStamp value={t.at} />
            </td>
          </tr>
        ))}
      </Table>
    </section>
  );
}

export default function Leave() {
  const { db, role, open } = useStore();
  const [dept, setDept] = useState("");
  const { nav, selected } = useTabs({
    requests: "Leave Requests",
    transactions: "Leave Transactions",
  });
  const people = db.employees.filter((e) => canSee(role, e));
  const available = departments.filter((d) => people.some((e) => e.department === d.id));
  const requests = db.leaves.filter((l) =>
    people.some((e) => e.id === l.employeeId && (!dept || e.department === dept)),
  );
  if (role === ADMIN) return <Restricted />;
  return (
    <>
      <Heading title="Leave Management" subtitle="Department vacation credits and leave requests">
        <Button
          intent="primary"
          icon={Plus}
          title="POST /v1/leave-requests"
          onClick={() => open("request")}
        >
          File Leave Request
        </Button>
      </Heading>
      <div className="panel credit-strip">
        {available.map((d) => (
          <button
            key={d.id}
            aria-pressed={dept === d.id}
            onClick={() => setDept(dept === d.id ? "" : d.id)}
          >
            <span>{d.name}</span>
            <div>
              <strong className="mono">
                {people
                  .filter((e) => e.department === d.id && e.status !== "Separated")
                  .reduce((acc, e) => acc + db.balances[e.id].Vacation, 0)
                  .toFixed(1)}
              </strong>{" "}
              credits
            </div>
          </button>
        ))}
      </div>
      <div className="mb-6">
        <Alert>
          Short-credit requests remain submittable as Pending; excess approved days convert
          automatically to Unpaid Leave (no work, no pay).
        </Alert>
      </div>
      {nav}
      {selected === "requests" ? (
        <Requests requests={requests} />
      ) : (
        <Transactions requests={requests} />
      )}
    </>
  );
}

export function FileLeave() {
  const { db, role, submit } = useStore();
  const [employeeId, setEmployeeId] = useState(role === HR ? "E104" : users[role].id);
  const [type, setType] = useState<LeaveType>("Vacation");
  const [from, setFrom] = useState(TODAY);
  const [to, setTo] = useState(TODAY);
  const [reason, setReason] = useState("");
  const days = weekdays(from, to).length;
  const available = db.balances[employeeId][type];
  const short = days - available;
  return (
    <Dialog
      title="File Leave Request"
      subtitle={<Endpoint>POST /v1/leave-requests</Endpoint>}
      footer={<Actions label="Submit Request" disabled={!days || !reason.trim()} />}
      onSubmit={() =>
        submit({ kind: "request", data: { employeeId, type, from, to, reason: reason.trim() } })
      }
    >
      <div className="form-grid">
        <Field label="Employee" wide>
          <select
            value={employeeId}
            disabled={role !== HR}
            onChange={(e) => setEmployeeId(e.target.value)}
          >
            <EmployeeOptions
              people={db.employees.filter(
                (e) => e.status !== "Separated" && (role === HR || e.id === employeeId),
              )}
            />
          </select>
        </Field>
        <Field label="Leave type" wide>
          <select value={type} onChange={(e) => setType(e.target.value as LeaveType)}>
            {leaveTypes.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="Start date">
          <input
            required
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              if (to < e.target.value) setTo(e.target.value);
            }}
          />
        </Field>
        <Field label="End date">
          <input
            required
            type="date"
            value={to}
            min={from}
            onChange={(e) => setTo(e.target.value)}
          />
        </Field>
      </div>
      <div className="details inset-box">
        <Detail label="Requested weekdays">
          <span className="mono">{days}</span> day{days !== 1 && "s"}
        </Detail>
        <Detail label="Available balance">
          <span className="mono">{available.toFixed(1)}</span> credits
        </Detail>
      </div>
      {short > 0 && (
        <Alert type="warn">
          Short by {short.toFixed(1)} credit{short !== 1 && "s"}. Request will still submit as
          Pending and split into {available} Paid + {short} Unpaid if approved.
        </Alert>
      )}
      {!days && (
        <Alert type="error">
          Select a period of up to one year that includes at least one weekday.
        </Alert>
      )}
      <Field label="Reason">
        <textarea
          required
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Reason for leave"
        />
      </Field>
    </Dialog>
  );
}

export function LeaveDecision({ id }: { id: string }) {
  const { db, role, submit, open } = useStore();
  const l = db.leaves.find((r) => r.id === id)!;
  const e = employee(db, l.employeeId);
  const { days, available, paid, unpaid, balance } = creditSplit(db, l);
  const actionable = l.status === "Pending" && canDecide(role, e);
  const [override, setOverride] = useState(false);
  const [explanation, setExplanation] = useState("");
  const [reject, setReject] = useState(false);
  const [reason, setReason] = useState("");
  const canCancel =
    (role === HR || users[role].id === e.id) && ["Approved", "Pending"].includes(l.status);
  const decision = db.approvals.find((a) => a.leaveId === id);
  const split = (l.status === "Approved" || l.status === "Pending") && !reject;
  return (
    <Dialog
      drawer
      title={actionable ? "Review & Decide" : "Leave request"}
      subtitle={
        <code>
          {l.id} · {l.type} leave
        </code>
      }
      onSubmit={() =>
        actionable &&
        submit({
          kind: "decide",
          id,
          decision: reject ? "Rejected" : "Approved",
          reason: reason.trim(),
          override: override ? explanation.trim() : undefined,
        })
      }
      footer={
        (canCancel || actionable) && (
          <>
            {canCancel && (
              <button
                type="button"
                className="text-link mr-auto"
                onClick={() => open("cancel", id)}
              >
                Cancel Leave
              </button>
            )}
            {actionable && (
              <>
                <Button onClick={() => setReject(!reject)}>{reject ? "Back" : "Reject"}</Button>
                <Button
                  type="submit"
                  title={`POST /v1/leave-requests/${id}/decision`}
                  intent={reject ? "danger" : "primary"}
                  icon={reject ? X : Check}
                  disabled={(override && !explanation.trim()) || (reject && !reason.trim())}
                >
                  {reject ? "Confirm Rejection" : "Approve Leave"}
                </Button>
              </>
            )}
          </>
        )
      }
    >
      <div className="group-line">
        <Identity person={e} size={46} detail={<code>{e.id}</code>} />
        <Badge dot>{l.status}</Badge>
      </div>
      <div className="details">
        <Detail label="Start date">{dateLabel(l.from)}</Detail>
        <Detail label="End date">{dateLabel(l.to)}</Detail>
        <Detail label="Assigned manager">
          <Manager id={e.manager} />
        </Detail>
        <Detail label="Reason">{l.reason}</Detail>
      </div>
      <div className="inset-box">
        <h3 className="mb-4 flex items-center gap-2">
          <CalendarCheck2 size={17} />
          Credit breakdown
        </h3>
        <div className="group-line">
          Requested weekdays<strong className="mono">{days}</strong>
        </div>
        <div className="group-line">
          Available credits<strong className="mono">{available.toFixed(1)}</strong>
        </div>
        {split && (
          <div className="flex gap-2 my-4">
            <Badge color="blue">
              {paid} Paid Day{paid !== 1 && "s"}
            </Badge>
            {!!unpaid && (
              <Badge color="amber">
                {unpaid} Unpaid Day{unpaid !== 1 && "s"}
              </Badge>
            )}
          </div>
        )}
        <div className="group-line section-line">
          <span>
            {split
              ? l.status === "Approved"
                ? "New balance"
                : "Balance if approved"
              : "Credits preserved"}
          </span>
          <strong className="mono">{(split ? balance : available).toFixed(1)}</strong>
        </div>
      </div>
      {split && unpaid > 0 && l.status === "Pending" && (
        <Alert type="warn">
          <strong>{unpaid.toFixed(1)} Credit Short</strong> - Auto-splits {paid} Paid / {unpaid}{" "}
          Unpaid upon approval
        </Alert>
      )}
      {actionable && (
        <>
          {role === HR && (
            <div>
              <label className="check-label">
                <input
                  type="checkbox"
                  role="switch"
                  checked={override}
                  onChange={(e) => setOverride(e.target.checked)}
                />
                HR Override · Assigned manager unavailable
              </label>
              {override && (
                <div className="mt-3">
                  <Field label="Override reason">
                    <textarea
                      required
                      value={explanation}
                      onChange={(e) => setExplanation(e.target.value)}
                      placeholder="This will be recorded in the audit ledger"
                    />
                  </Field>
                </div>
              )}
            </div>
          )}
          {reject ? (
            <Field label="Rejection reason">
              <textarea
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Explain the rejection"
              />
            </Field>
          ) : (
            <p>
              Approval updates leave balances and sends approved weekdays to Attendance via{" "}
              <code>GET /v1/leave</code>.
            </p>
          )}
        </>
      )}
      {decision && (
        <div className="section-line">
          <h3 className="mb-2 flex items-center gap-2">
            <Clock3 size={15} />
            {decision.decision} by {decision.actor}
          </h3>
          <TimeStamp value={decision.at} />
          {decision.reason && <p>{decision.reason}</p>}
          {decision.override && <p>HR override: {decision.override}</p>}
        </div>
      )}
    </Dialog>
  );
}

export function CancelLeave({ id }: { id: string }) {
  const { db, open, submit } = useStore();
  const l = db.leaves.find((r) => r.id === id)!;
  return (
    <Dialog
      title="Cancel Leave"
      subtitle={<Endpoint>{`POST /v1/leave-requests/${id}/cancel`}</Endpoint>}
      onSubmit={() => submit({ kind: "cancel", id })}
      footer={
        <>
          <Button onClick={() => open("leave", id)}>Keep Request</Button>
          <Button type="submit" intent="danger">
            Cancel Leave
          </Button>
        </>
      }
    >
      <p>
        Cancel {employee(db, l.employeeId).name}’s {l.type.toLowerCase()} leave for{" "}
        {dateRange(l.from, l.to)}?
      </p>
      <Alert type="warn">
        {l.status === "Approved" && "Deducted credits will be restored. "}The manager and Attendance
        will be notified.
      </Alert>
    </Dialog>
  );
}
