import { useState } from "react";
import {
  ChevronRight,
  KeyRound,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
} from "lucide-react";
import { ADMIN, HR, TODAY, users, type Token } from "./model";
import { useStore } from "./store";
import {
  Actions,
  Alert,
  Badge,
  Button,
  Dialog,
  Empty,
  Endpoint,
  Filter,
  Heading,
  PanelTitle,
  Restricted,
  SearchBox,
  Table,
  useCountdown,
  useTabs,
} from "./ui";

const abilities = [
  "View attendance",
  "Edit attendance",
  "Read 201 files",
  "Approve leave",
  "Edit audit logs",
  "Manage tokens",
];
const matrix = [
  ["Employee", "Self", "Denied", "Self", "Denied", "Denied", "Denied"],
  ["Supervisor", "Team", "Denied", "Team", "Team", "Denied", "Denied"],
  ["HR Staff", "Allowed", "Allowed", "Allowed", "Allowed", "Denied", "Denied"],
  ["System Admin", "Allowed", "Denied", "Denied", "Denied", "Denied", "Allowed"],
  ["Terminal Service", "Denied", "Denied", "Denied", "Denied", "Denied", "Denied"],
  ["Leave Check Service", "Denied", "Denied", "Denied", "Denied", "Denied", "Denied"],
  ["Payroll Export Service", "Allowed", "Denied", "Denied", "Denied", "Denied", "Denied"],
];
const scopes = [
  "Visibility is limited to personal attendance records and the employee’s own 201 file.",
  "Team access includes direct reports. A supervisor cannot approve their own leave.",
  "HR can maintain employee records and correct attendance with a mandatory reason.",
  "System administrators manage service tokens but cannot change attendance or read 201 files.",
  "Terminals may only append scan events. They cannot modify a daily attendance record.",
  "This service reads only the approved leave dates required for absence checks.",
  "Read access is limited to the attendance fields in the cutoff export.",
];

function Permissions() {
  const [group, setGroup] = useState("");
  const [cell, setCell] = useState([2, 1]);
  const [row, col] = cell;
  return (
    <div className="grid gap-4">
      <section className="panel">
        <PanelTitle
          action={
            <Filter
              label="All roles"
              options={["Human roles", "Service accounts"]}
              value={group}
              onChange={(value) => {
                setGroup(value);
                setCell([value === "Service accounts" ? 4 : 0, 0]);
              }}
            />
          }
        >
          Least-privilege matrix
        </PanelTitle>
        <Table columns={["Role / service", ...abilities]}>
          {matrix.map(
            ([role, ...grants], i) =>
              (!group || (group === "Human roles") === i < 4) && (
                <tr key={role}>
                  <td>
                    <strong>{role}</strong>
                    <small className="sub">{i < 4 ? "Human role" : "Service account"}</small>
                  </td>
                  {grants.map((grant, j) => (
                    <td key={j}>
                      <button
                        className="permission"
                        aria-label={`${role}: ${abilities[j]} ${grant}`}
                        aria-pressed={row === i && col === j}
                        onClick={() => setCell([i, j])}
                      >
                        <Badge>{grant}</Badge>
                      </button>
                    </td>
                  ))}
                </tr>
              ),
          )}
        </Table>
      </section>
      <div className="panel p-5">
        <h3 className="flex gap-2 items-center">
          <LockKeyhole size={16} className="text-indigo-500" />
          {matrix[row][0]} · {abilities[col]} <Badge>{matrix[row][col + 1]}</Badge>
        </h3>
        <p className="text-[13px] text-slate-500 mt-2">
          {col === 4
            ? "Audit records are append-only. No human role or service account can edit or delete them."
            : scopes[row]}
        </p>
      </div>
    </div>
  );
}

function TokenCard({ token }: { token: Token }) {
  const { role, submit, open } = useStore();
  const { seconds, display } = useCountdown(token.expires);
  const state = token.revoked
    ? "Revoked"
    : !seconds
      ? "Expired"
      : seconds < 300
        ? "Expiring Soon"
        : "Valid Token";
  const [result, setResult] = useState("");
  const admin = role === ADMIN;
  function validate() {
    setResult(
      seconds > 0 && !token.revoked
        ? `200 OK {"valid": true, "expires_in": ${seconds}}`
        : `401 Unauthorized {"valid": false, "reason": "${token.revoked ? "key_revoked" : "token_expired"}"}`,
    );
  }
  return (
    <article className="panel token-card">
      <div className="group-line">
        <div className="flex gap-3 items-center">
          <span className="metric-icon indigo">
            <KeyRound size={17} />
          </span>
          <div>
            <h3>{token.name}</h3>
            <small>
              <code>{token.id}</code>
            </small>
          </div>
        </div>
        <Badge dot>{state}</Badge>
      </div>
      <div>
        <div className="group-line mb-2">
          <small>60-minute lifetime</small>
          <strong className="mono">{display}</strong>
        </div>
        <div
          className="progress"
          role="progressbar"
          aria-label="Token lifetime"
          aria-valuemax={3600}
          aria-valuenow={seconds}
        >
          <div
            style={{
              width: `${Math.min(100, seconds / 36)}%`,
              background: seconds < 300 ? "#f59e0b" : "#10b981",
            }}
          />
        </div>
      </div>
      {state === "Expiring Soon" && <Alert type="warn">Renewal required in under 5 minutes.</Alert>}
      {(state === "Expired" || state === "Revoked") && (
        <Alert type="error">401 Unauthorized · Issue a new token to restore access.</Alert>
      )}
      <div className="flex flex-wrap gap-2 mt-auto">
        <Button
          className="sm"
          icon={ShieldCheck}
          title="GET /api/v1/auth/token/validate"
          onClick={validate}
        >
          Validate Token
        </Button>
        <Button
          className="sm"
          intent="tinted"
          icon={RefreshCw}
          disabled={!admin}
          onClick={() => submit({ kind: "token", id: token.id, revoke: false })}
        >
          Issue New Token
        </Button>
        <Button
          className="sm revoke"
          disabled={!admin || token.revoked}
          icon={ShieldOff}
          onClick={() => open("revoke", token.id)}
        >
          {token.id.startsWith("TERM") ? "Revoke Terminal Key" : "Revoke Key"}
        </Button>
      </div>
      {result && <pre aria-live="polite">{result}</pre>}
    </article>
  );
}

function Tokens() {
  const { db, role } = useStore();
  if (role !== HR && role !== ADMIN) return <Restricted />;
  return (
    <div className="grid gap-4">
      {role !== ADMIN && (
        <Alert>
          Validation is available to HR. Switch to System Admin to issue tokens or revoke keys.
        </Alert>
      )}
      <div className="token-list">
        {db.tokens.map((t) => (
          <TokenCard key={`${t.id}-${t.expires}`} token={t} />
        ))}
      </div>
      <div className="flex flex-wrap gap-4">
        <Endpoint>POST /api/v1/auth/token</Endpoint>
        <Endpoint>GET /api/v1/auth/token/validate</Endpoint>
      </div>
    </div>
  );
}

export function RevokeToken({ id }: { id: string }) {
  const { submit } = useStore();
  return (
    <Dialog
      title="Revoke key?"
      subtitle={<code>{id}</code>}
      onSubmit={() => submit({ kind: "token", id, revoke: true })}
      footer={<Actions label="Revoke Key" danger />}
    >
      <Alert type="error">
        This immediately invalidates the service token. Requests will be denied until a new token is
        issued.
      </Alert>
    </Dialog>
  );
}

interface Contract {
  path: string;
  method: "POST" | "GET" | "PATCH";
  target: string;
  request: unknown;
  response: unknown;
}

function useContracts() {
  const { db, role } = useStore();
  const hr = role === HR;
  const applicant = db.applicants.find((a) => a.id === "A001")!;
  const leave = db.leaves.find((l) => l.id === "LR-2026-088")!;
  const sampleId = role === ADMIN ? "{employeeId}" : role === HR ? "E104" : users[role].id;
  const time = db.attendance.find((r) => r.employeeId === "E-00123" && r.date === TODAY)!;
  const event = db.events.find((e) => e.event_id === "9f2c-0071")!;
  const contracts: Contract[] = [
    {
      method: "GET",
      path: "/v1/notifications",
      target: "Signed-in user",
      request: {},
      response: { notifications: hr ? db.notices.slice(0, 2) : [] },
    },
    {
      method: "POST",
      path: "/v1/applicants",
      target: "Onboarding · applicant.created",
      request: {
        legalName: "Maria Santos",
        contactEmail: "maria.santos@email.com",
        siteId: "Makati HQ",
        role: "Software Engineer",
        targetDate: "2026-12-20",
      },
      response: { applicantId: applicant.id, status: hr ? applicant.status : "Pending" },
    },
    {
      method: "POST",
      path: "/v1/applicants/{applicantId}/start-decision",
      target: "Onboarding, Attendance · employee.created",
      request: { applicantId: "A001", decision: "approve", status: "Active" },
      response: {
        employeeId:
          (hr && db.conversions.find((c) => c.applicantId === "A001")?.employeeId) || "E106",
      },
    },
    {
      method: "POST",
      path: "/v1/applicants/{applicantId}/document-status",
      target: "HR · applicant.document_updated",
      request: { applicantId: "A001", document: "DOC-02", status: "Submitted" },
      response: { documents: hr ? applicant.docs : ["Verified", "Submitted"] },
    },
    {
      method: "PATCH",
      path: "/v1/employees/{employeeId}",
      target: "Onboarding, Attendance · employee.updated",
      request: {
        employeeId: sampleId,
        position: "Software Engineer",
        effectiveDate: TODAY,
        reason: "Internal transfer",
      },
      response: { synced: true },
    },
    {
      method: "POST",
      path: "/v1/employees/{employeeId}/status-changes",
      target: "Onboarding, Attendance · employee.status_changed",
      request: { status: "Active", effectiveDate: TODAY, reason: "Completed onboarding" },
      response: { employeeId: sampleId, status: "Active" },
    },
    {
      method: "GET",
      path: "/v1/employees/{employeeId}/history",
      target: "Authorized 201 file viewer",
      request: { employeeId: sampleId },
      response: { history: db.history.filter((h) => h.employeeId === sampleId) },
    },
    {
      method: "POST",
      path: "/v1/leave-requests",
      target: "Immediate supervisor, HR · leave.submitted",
      request: {
        employeeId: "E104",
        type: "Vacation",
        start: TODAY,
        end: "2026-12-16",
        reason: "Family commitment",
      },
      response: { leaveId: leave.id, status: role === ADMIN ? "Pending" : leave.status },
    },
    {
      method: "POST",
      path: "/v1/leave-requests/{leaveId}/decision",
      target: "Employee, Attendance · leave.decision",
      request: { leaveId: leave.id, decision: "Approved" },
      response: { paid: 2, unpaid: 1, balance: 0 },
    },
    {
      method: "POST",
      path: "/v1/leave-requests/{leaveId}/cancel",
      target: "Manager, Attendance · leave.cancelled",
      request: { leaveId: leave.id },
      response: { status: "Cancelled" },
    },
    {
      method: "GET",
      path: "/v1/leave",
      target: "Attendance · Leave Check Service",
      request: { employeeId: sampleId, date: TODAY },
      response: {
        approved: db.approvedLeave.some((l) => l.employeeId === sampleId && l.days.includes(TODAY)),
      },
    },
    {
      method: "POST",
      path: "/api/v1/attendance/events",
      target: "Attendance · attendance.scanned",
      request: event,
      response: { acknowledged: true, duplicate: true, saved: false },
    },
    {
      method: "PATCH",
      path: "/api/v1/attendance/{id}",
      target: "LOG_HISTORY, AuditLogs · attendance.patched",
      request: { clock_out: "17:02", reason: "Confirmed against register" },
      response: { id: time.id, status: hr ? time.status : "Present" },
    },
    {
      method: "GET",
      path: "/api/v1/attendance/export?cutoff={date}",
      target: "Payroll Export Service",
      request: { cutoff: TODAY },
      response: {
        format: "text/csv",
        columns: "employee_id,days,hours,late,leave_submitted,absent",
      },
    },
    {
      method: "POST",
      path: "/api/v1/auth/token",
      target: "Terminal Service · token.issued",
      request: { terminal: "TERM-MKT-01" },
      response: { token_type: "Bearer", expires_in: 3600 },
    },
    {
      method: "GET",
      path: "/api/v1/auth/token/validate",
      target: "Calling service",
      request: {},
      response: { valid: true, expires_in: 2340 },
    },
  ];
  return contracts;
}

function Explorer() {
  const contracts = useContracts();
  const [query, search] = useState("");
  const [method, setMethod] = useState("");
  const list = contracts.filter(
    (c) =>
      (!method || c.method === method) &&
      `${c.path} ${c.target}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <section className="panel api-list">
      <div className="toolbar">
        <SearchBox value={query} onChange={search} placeholder="Find endpoint or event..." />
        <Filter
          label="All methods"
          options={["GET", "POST", "PATCH"]}
          value={method}
          onChange={setMethod}
        />
      </div>
      {["Employee Core API", "Attendance API"].map((name, i) => {
        const group = list.filter((c) => c.path.startsWith("/api/") === (i === 1));
        return (
          group.length > 0 && (
            <div key={name}>
              <h3>{name}</h3>
              {group.map((c) => (
                <details key={c.path}>
                  <summary>
                    <Badge>{c.method}</Badge>
                    <code>{c.path}</code>
                    <ChevronRight className="ml-auto" size={16} />
                  </summary>
                  <div>
                    <div className="group-line flex-wrap">
                      <code>Authorization: Bearer {"<service_token>"}</code>
                      <small>Target: {c.target}</small>
                    </div>
                    <div className="form-grid mt-4">
                      <div>
                        <h3>Sample request</h3>
                        <pre>{JSON.stringify(c.request, null, 2)}</pre>
                      </div>
                      <div>
                        <h3>Sample response</h3>
                        <pre>{JSON.stringify(c.response, null, 2)}</pre>
                      </div>
                    </div>
                  </div>
                </details>
              ))}
            </div>
          )
        );
      })}
      {!list.length && <Empty text="No matching endpoints" />}
    </section>
  );
}

export default function Security() {
  const { nav, selected } = useTabs({
    rbac: "RBAC & Service Permissions",
    tokens: "Bearer Token Manager",
    explorer: "REST API Contract Explorer",
  });
  return (
    <>
      <Heading
        title="API & Security"
        subtitle="Review access scopes, service credentials, and API contracts."
      />
      {nav}
      {selected === "rbac" ? <Permissions /> : selected === "tokens" ? <Tokens /> : <Explorer />}
    </>
  );
}
