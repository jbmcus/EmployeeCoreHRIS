import { Fragment, useState } from "react";
import {
  ArrowRight,
  CalendarCheck2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Database as DatabaseIcon,
  Fingerprint,
  LockKeyhole,
  Server,
  UserRoundPlus,
} from "lucide-react";
import { ADMIN, HR, dateLabel, type Audit } from "./model";
import { personByName } from "./seed";
import { useStore } from "./store";
import {
  Avatar,
  Badge,
  Button,
  Detail,
  Dialog,
  Filter,
  Heading,
  Restricted,
  Table,
  TimeStamp,
  usePages,
} from "./ui";

function EventName({ event }: { event: string }) {
  const [Icon, color] = event.startsWith("employee")
    ? ([UserRoundPlus, "indigo"] as const)
    : event.startsWith("leave")
      ? ([CalendarCheck2, "green"] as const)
      : event.startsWith("attendance")
        ? ([Fingerprint, "blue"] as const)
        : ([ClipboardList, "violet"] as const);
  return (
    <div className="event-name">
      <span className={color}>
        <Icon size={16} />
      </span>
      {event}
    </div>
  );
}

function AuditDetails({ log }: { log: Audit }) {
  return (
    <div className="audit-details">
      <div className="diff">
        <div>
          <h3>Old value</h3>
          <pre>{JSON.stringify(log.oldValue, null, 2)}</pre>
        </div>
        <ArrowRight size={18} />
        <div>
          <h3>New value</h3>
          <pre>{JSON.stringify(log.newValue, null, 2)}</pre>
        </div>
      </div>
      <div className="details">
        <Detail label="Reason">{log.reason || "Not provided"}</Detail>
        <Detail label="Effective date">{dateLabel(log.effective)}</Detail>
        <Detail label="Changed by">{log.actor}</Detail>
        <Detail label="Changed at">
          <code>{log.at.replace("T", " ")}</code>
        </Detail>
      </div>
    </div>
  );
}

export function AuditDialog({ id }: { id: string }) {
  const { db } = useStore();
  const log = db.audit.find((a) => a.id === id)!;
  return (
    <Dialog
      title="Audit record"
      subtitle={
        <code>
          {log.id} · {log.source}
        </code>
      }
      wide
    >
      <EventName event={log.event} />
      <div className="details">
        <Detail label="Table">{log.table}</Detail>
        <Detail label="Record ID">
          <code>{log.record}</code>
        </Detail>
        <Detail label="Action">
          <Badge>{log.action}</Badge>
        </Detail>
        <Detail label="Policy">
          <span className="inline-flex items-center gap-1">
            <LockKeyhole size={13} /> Append-only
          </span>
        </Detail>
      </div>
      <AuditDetails log={log} />
    </Dialog>
  );
}

export function AuditTable({ records, compact = false }: { records: Audit[]; compact?: boolean }) {
  const { db, open } = useStore();
  const [expanded, setExpanded] = useState("");
  const columns = compact
    ? ["Event", "Record ID", "Source", "Changed by", "Timestamp", ""]
    : ["Log ID", "Table name", "Record ID", "Action", "Changed by", "Changed at", ""];
  return (
    <Table columns={columns} empty={records.length === 0}>
      {records.map((log) => {
        const Source = log.source === "Employee Core" ? DatabaseIcon : Server;
        const show = expanded === log.id;
        return (
          <Fragment key={log.id}>
            <tr
              className="clickable"
              onClick={() => (compact ? open("audit", log.id) : setExpanded(show ? "" : log.id))}
            >
              {compact ? (
                <>
                  <td>
                    <EventName event={log.event} />
                  </td>
                  <td>
                    <code>{log.record}</code>
                  </td>
                  <td>
                    <span className="flex items-center gap-2">
                      <Source size={14} className="text-slate-400" />
                      {log.source}
                    </span>
                  </td>
                </>
              ) : (
                <>
                  <td>
                    <code>{log.id}</code>
                  </td>
                  <td>
                    <strong>{log.table}</strong>
                    <small className="block mt-1">{log.source}</small>
                  </td>
                  <td>
                    <code>{log.record}</code>
                  </td>
                  <td>
                    <Badge>{log.action}</Badge>
                    <small className="block mt-1">{log.event}</small>
                  </td>
                </>
              )}
              <td>
                <span className="flex gap-2 items-center">
                  <Avatar person={personByName(db, log.actor)} size={25} />
                  {log.actor}
                </span>
              </td>
              <td>
                <TimeStamp value={log.at} />
              </td>
              <td>
                <button
                  className="row-chevron"
                  aria-label={`Details for ${log.id}`}
                  aria-expanded={compact ? undefined : show}
                >
                  {show ? <ChevronDown /> : <ChevronRight />}
                </button>
              </td>
            </tr>
            {show && (
              <tr>
                <td colSpan={columns.length} className="expanded-cell">
                  <AuditDetails log={log} />
                </td>
              </tr>
            )}
          </Fragment>
        );
      })}
    </Table>
  );
}

export default function AuditTrail() {
  const { db, role } = useStore();
  const [source, setSource] = useState("");
  const [table, setTable] = useState("");
  const [action, setAction] = useState("");
  const [actor, setActor] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const rows = db.audit.filter(
    (a) =>
      (!source || source === a.source) &&
      (!table || table === a.table) &&
      (!action || action === a.action) &&
      (!actor || actor === a.actor) &&
      (!from || a.at.slice(0, 10) >= from) &&
      (!to || a.at.slice(0, 10) <= to),
  );
  const { items, footer } = usePages(rows, [source, table, action, actor, from, to].join());
  if (role !== HR && role !== ADMIN) return <Restricted />;
  return (
    <>
      <Heading title="Audit Trail" subtitle="Employee Core and Attendance Service change history" />
      <div className="compliance">
        <LockKeyhole size={18} />
        <span>
          <strong>Immutable Audit Ledger</strong> - Append-Only System Records (Editing and deletion
          disabled per RA 10173 &amp; Internal Governance Policy).
        </span>
      </div>
      <section className="panel">
        <div className="toolbar">
          <Filter
            label="All sources"
            value={source}
            options={["Employee Core", "Attendance Service"]}
            onChange={setSource}
          />
          <Filter
            label="Table name"
            value={table}
            options={[
              ...new Set([
                "Employees",
                "LeaveRequests",
                "LeaveTransactions",
                "ATTENDANCE",
                "ApplicantConversions",
                ...db.audit.map((a) => a.table),
              ]),
            ]}
            onChange={setTable}
          />
          <Filter
            label="All actions"
            value={action}
            options={["CREATE", "UPDATE", "STATUS_CHANGE", "DECISION", "PATCH_CORRECTION"]}
            onChange={setAction}
          />
          <Filter
            label="Changed by"
            value={actor}
            options={[...new Set(db.audit.map((a) => a.actor))]}
            onChange={setActor}
          />
          <div className="date-group">
            <input
              type="date"
              title="Changed from"
              aria-label="Changed from"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
            <span>to</span>
            <input
              type="date"
              title="Changed through"
              aria-label="Changed through"
              min={from}
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>
          {(source || table || action || actor || from || to) && (
            <Button
              className="sm"
              intent="quiet"
              onClick={() => {
                setSource("");
                setTable("");
                setAction("");
                setActor("");
                setFrom("");
                setTo("");
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
        <AuditTable records={items} />
        {footer}
      </section>
    </>
  );
}
