import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Plus,
  UserRoundCheck,
} from "lucide-react";
import { nextEmployeeId } from "./actions";
import {
  HR,
  dateLabel,
  docLabels,
  docStates,
  positions,
  sites,
  type Applicant,
  type DocState,
} from "./model";
import { useStore } from "./store";
import {
  Actions,
  Alert,
  Badge,
  Button,
  Detail,
  Dialog,
  Empty,
  Endpoint,
  Field,
  Filter,
  Heading,
  Identity,
  Restricted,
  SearchBox,
  Table,
  tone,
  usePages,
} from "./ui";

function ConversionLink({ applicantId }: { applicantId: string }) {
  const { db, open } = useStore();
  const id = db.conversions.find((c) => c.applicantId === applicantId)?.employeeId;
  return (
    <button type="button" className="text-link" onClick={() => open("employee", id)}>
      <code>{id}</code> <ArrowRight />
    </button>
  );
}

export default function Applicants() {
  const { db, role, open } = useStore();
  const [query, search] = useState("");
  const [status, setStatus] = useState("");
  const [site, setSite] = useState("");
  const list = db.applicants.filter(
    (a) =>
      (!status || status === a.status) &&
      (!site || site === a.site) &&
      `${a.name} ${a.id} ${a.email} ${a.position}`.toLowerCase().includes(query.toLowerCase()),
  );
  const { items, footer } = usePages(list, query + status + site);
  if (role !== HR) return <Restricted />;
  return (
    <>
      <Heading
        title="Applicant Management"
        subtitle="Track document readiness, start dates, and employee conversions."
      >
        <Button
          intent="primary"
          icon={Plus}
          onClick={() => open("add")}
          title="POST /v1/applicants"
        >
          Add Applicant
        </Button>
      </Heading>
      <section className="panel">
        <div className="toolbar">
          <SearchBox
            value={query}
            onChange={search}
            placeholder="Search applicants, IDs, or roles..."
          />
          <Filter label="All sites" options={sites} value={site} onChange={setSite} />
          <Filter
            label="All statuses"
            options={["Pending", "Deferred", "Converted"]}
            value={status}
            onChange={setStatus}
          />
        </div>
        <Table
          columns={[
            "Applicant",
            "Target role & site",
            "Document readiness",
            "Proposed start",
            "Status",
            "",
          ]}
          empty={!items.length}
        >
          {items.map((a) => (
            <tr key={a.id} className="clickable" onClick={() => open("applicant", a.id)}>
              <td>
                <Identity
                  person={a}
                  detail={
                    <>
                      <code>{a.id}</code> · {a.email}
                    </>
                  }
                />
              </td>
              <td>
                <strong>{a.position}</strong>
                <small className="sub">{a.site}</small>
              </td>
              <td>
                <div className="flex flex-col items-start gap-1">
                  {a.docs.map((s, i) => (
                    <span key={i} className="doc-summary" title={`DOC-0${i + 1} · ${docLabels[i]}`}>
                      <span>{i ? "Contract" : "Gov ID"}</span>
                      <Badge>{s}</Badge>
                    </span>
                  ))}
                </div>
              </td>
              <td>{dateLabel(a.start)}</td>
              <td>
                <Badge dot>{a.status}</Badge>
              </td>
              <td className="actions">
                {a.status === "Converted" ? (
                  <div onClick={(e) => e.stopPropagation()}>
                    <ConversionLink applicantId={a.id} />
                  </div>
                ) : (
                  <Button className="sm" intent="tinted" title="HR Start Decision">
                    Start Decision
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </Table>
        {footer}
      </section>
    </>
  );
}

export function AddApplicant() {
  const { submit } = useStore();
  return (
    <Dialog
      title="Add Applicant"
      subtitle={<Endpoint>POST /v1/applicants</Endpoint>}
      footer={<Actions label="Add Applicant" />}
      onSubmit={(e) => {
        const form = new FormData(e.currentTarget);
        const read = (name: string) => String(form.get(name)).trim();
        submit({
          kind: "add",
          data: {
            name: read("legalName"),
            email: read("contactEmail"),
            site: read("siteId"),
            position: read("role"),
            target: read("targetDate"),
          },
        });
      }}
    >
      <div className="form-grid">
        <Field label="Legal name" wide>
          <input
            name="legalName"
            placeholder="Full legal name"
            required
            pattern=".*\S.*"
            maxLength={80}
          />
        </Field>
        <Field label="Contact email" wide>
          <input name="contactEmail" type="email" placeholder="name@email.com" required />
        </Field>
        <Field label="Site">
          <select name="siteId" defaultValue="" required>
            <option value="" disabled>
              Select site
            </option>
            {sites.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="Target start date">
          <input type="date" name="targetDate" required />
        </Field>
        <Field label="Target role" wide>
          <select required name="role" defaultValue="">
            <option value="" disabled>
              Select position
            </option>
            {positions.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </Field>
      </div>
      <Alert>
        Onboarding will receive <code>applicant.created</code> and open a document checklist.
      </Alert>
    </Dialog>
  );
}

export function StartDecision({ id }: { id: string }) {
  const { db, submit } = useStore();
  const a = db.applicants.find((a) => a.id === id)!;
  const [defer, setDefer] = useState(false);
  const [status, setStatus] = useState<"Active" | "Incomplete">(
    a.docs.includes("Missing") ? "Incomplete" : "Active",
  );
  const [reason, setReason] = useState("");
  const closed = a.status === "Converted";
  return (
    <Dialog
      drawer
      title={closed ? "Applicant profile" : "HR Start Decision"}
      subtitle={<Endpoint>{`POST /v1/applicants/${id}/start-decision`}</Endpoint>}
      onSubmit={() =>
        submit({ kind: "start", id, status: defer ? "Deferred" : status, reason: reason.trim() })
      }
      footer={
        closed ? (
          <>
            <span>Linked employee</span>
            <ConversionLink applicantId={id} />
          </>
        ) : (
          <Actions
            label={defer ? "Defer Start" : "Approve Start & Convert"}
            disabled={defer && !reason.trim()}
          />
        )
      }
    >
      <div className="group-line">
        <Identity
          person={a}
          size={48}
          detail={
            <>
              <code>{id}</code> · {a.email}
            </>
          }
        />
        <Badge dot>{a.status}</Badge>
      </div>
      <div className="details">
        <Detail label="Target role">{a.position}</Detail>
        <Detail label="Site">{a.site}</Detail>
        <Detail label="Target date">{dateLabel(a.target)}</Detail>
        <Detail label="Proposed start">{dateLabel(a.start)}</Detail>
      </div>
      <div className="inset-box">
        <h3 className="mb-3">Onboarding documents</h3>
        {a.docs.map((s, i) => (
          <div key={i} className="group-line">
            <span>
              <code className="text-slate-500 mr-2">DOC-0{i + 1}</code>
              {docLabels[i]}
            </span>
            <Badge dot>{s}</Badge>
          </div>
        ))}
      </div>
      {a.feedback && (
        <Alert type="warn">
          <strong>Deferred:</strong> {a.feedback}
        </Alert>
      )}
      {!closed && (
        <>
          <div className="segments">
            <button type="button" aria-pressed={!defer} onClick={() => setDefer(false)}>
              Approve start
            </button>
            <button type="button" aria-pressed={defer} onClick={() => setDefer(true)}>
              Defer start
            </button>
          </div>
          {defer ? (
            <>
              <Field label="Deferral reason">
                <textarea
                  required
                  placeholder="Why can’t this applicant start yet?"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </Field>
              <Alert>
                The case will stay open. Onboarding will receive this reason for follow-up.
              </Alert>
            </>
          ) : (
            <>
              <div className="details">
                <Field label="Employee status">
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as typeof status)}
                  >
                    <option>Active</option>
                    <option>Incomplete</option>
                  </select>
                </Field>
                <Detail label="Permanent employee ID">
                  <code className="block mt-3">{nextEmployeeId(db)}</code>
                </Detail>
              </div>
              {a.docs.some((d) => d !== "Verified") && (
                <Alert type="warn">
                  Not all documents are verified. Choose Incomplete if documents will follow after
                  the start date.
                </Alert>
              )}
              <p>
                Approval converts this applicant to an employee, closes the case, and sends{" "}
                <code>employee.created</code> to Onboarding and Attendance.
              </p>
            </>
          )}
        </>
      )}
    </Dialog>
  );
}

function OnboardingCard({ a }: { a: Applicant }) {
  const { open, submit } = useStore();
  const closed = a.status === "Converted";
  function change(docs: DocState[], start: string) {
    submit({ kind: "documents", id: a.id, docs, start });
  }
  return (
    <article className="panel case-card">
      <div className="group-line">
        <Identity person={a} size={36} detail={<code>{a.id}</code>} />
        <Badge dot>{closed ? "Closed" : a.status}</Badge>
      </div>
      <div>
        <strong>{a.position}</strong>
        <small className="block mt-1">{a.site}</small>
      </div>
      {a.feedback && (
        <Alert type="warn">
          <strong>HR feedback:</strong> {a.feedback}
        </Alert>
      )}
      <div className="section-line">
        {a.docs.map((status, i) => (
          <label key={i} className="group-line">
            <span>
              {docLabels[i]}
              <small className="block">
                <code>DOC-0{i + 1}</code>
              </small>
            </span>
            <select
              title={`POST /v1/applicants/${a.id}/document-status`}
              aria-label={`${a.name} ${docLabels[i]}`}
              className={`doc-select ${tone(status)}`}
              value={status}
              onChange={(e) =>
                change(
                  a.docs.map((d, j) => (j === i ? (e.target.value as DocState) : d)),
                  a.start,
                )
              }
            >
              {docStates.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {closed ? (
        <>
          {a.docs.some((s) => s !== "Verified") && (
            <Alert type="warn">
              Follow up: {docLabels.filter((_, i) => a.docs[i] !== "Verified").join(", ")}
            </Alert>
          )}
          <div className="group-line">
            <span>Employee record</span>
            <ConversionLink applicantId={a.id} />
          </div>
        </>
      ) : (
        <>
          <Field label="Proposed start date">
            <input
              type="date"
              defaultValue={a.start}
              required
              onChange={(e) => {
                if (e.target.value && e.target.value.length === 10) change(a.docs, e.target.value);
              }}
              onBlur={(e) => {
                e.target.value = a.start;
              }}
            />
          </Field>
          <Button intent="tinted" onClick={() => open("applicant", a.id)}>
            HR Start Decision <ArrowRight size={15} />
          </Button>
        </>
      )}
    </article>
  );
}

export function Onboarding() {
  const { db, role, open } = useStore();
  if (role !== HR) return <Restricted />;
  const stages = [
    { name: "Pre-boarding", icon: FileText, color: "amber" },
    { name: "Start review", icon: UserRoundCheck, color: "indigo" },
    { name: "Day one · Closed", icon: CheckCircle2, color: "green" },
  ];
  return (
    <>
      <Heading title="Onboarding" subtitle="Pre-boarding & day-one pipeline">
        <Button intent="primary" icon={Plus} onClick={() => open("add")}>
          Add Applicant
        </Button>
      </Heading>
      <div className="pipeline">
        {stages.map(({ name, icon: Icon, color }, i) => {
          const cases = db.applicants.filter(
            (a) =>
              (a.status === "Converted"
                ? 2
                : a.docs.includes("Missing") || a.status === "Deferred"
                  ? 0
                  : 1) === i,
          );
          return (
            <section key={name}>
              <h2>
                <span className={`metric-icon ${color}`}>
                  <Icon size={17} />
                </span>
                {name}
                <span className="total">{cases.length}</span>
              </h2>
              {cases.map((a) => (
                <OnboardingCard key={a.id} a={a} />
              ))}
              {!cases.length && <Empty icon={ClipboardCheck} text="No cases in this stage" />}
            </section>
          );
        })}
      </div>
    </>
  );
}
