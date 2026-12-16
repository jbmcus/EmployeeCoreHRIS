import { useId, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  ChevronRight,
  Clock3,
  FileDown,
  Fingerprint,
  LockKeyhole,
  Monitor,
  Plus,
  TriangleAlert,
  UserRoundPlus,
  UsersRound,
} from "lucide-react";
import {
  ADMIN,
  HR,
  EMPLOYEE,
  TODAY,
  attendanceStates,
  canSee,
  creditSplit,
  dateRange,
  employee,
  openExceptions,
  users,
  type Applicant,
  type LeaveRequest,
} from "./model";
import { useStore } from "./store";
import { MenuBox } from "./Shell";
import { Avatar, Badge, Dialog, Empty, Heading, PanelTitle, TimerLabel } from "./ui";
import { AuditTable } from "./Audit";

function Sparkline({ values }: { values: number[] }) {
  const id = useId();
  const min = Math.min(...values);
  const scale = Math.max(Math.max(...values) - min, 1);
  const points = values.map((v, i) => [
    (i * 104) / (values.length - 1) + 2,
    37 - (30 * (v - min)) / scale,
  ]);
  const path = points.reduce((line, [x, y], i) => {
    if (!i) return `M${x} ${y}`;
    const [px, py] = points[i - 1];
    const [bx, by] = points[Math.max(0, i - 2)];
    const [nx, ny] = points[Math.min(points.length - 1, i + 1)];
    return `${line} C${px + (x - bx) / 6} ${py + (y - by) / 6} ${x - (nx - px) / 6} ${y - (ny - py) / 6} ${x} ${y}`;
  }, "");
  return (
    <svg className="spark" viewBox="0 0 108 48" aria-hidden="true" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".25" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
        </linearGradient>
      </defs>
      <path d={`${path} V48 H2Z`} fill={`url(#${id})`} />
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function QuickActions() {
  const { open, role } = useStore();
  const nav = useNavigate();
  return (
    <MenuBox
      name="Quick actions"
      label={
        <>
          <Plus size={18} />
          Quick actions
        </>
      }
      className="btn primary quick-trigger"
    >
      {role === HR && (
        <button className="menu-row" onClick={() => open("add")}>
          <UserRoundPlus />
          Add applicant
        </button>
      )}
      {role !== ADMIN && (
        <button className="menu-row" onClick={() => open("request")}>
          <CalendarDays />
          File leave request
        </button>
      )}
      {(role === HR || role === ADMIN) && (
        <button className="menu-row" onClick={() => open("scan")}>
          <Fingerprint />
          Simulate terminal scan
        </button>
      )}
      {role === HR && (
        <button className="menu-row" onClick={() => nav("/attendance?tab=payroll")}>
          <FileDown />
          Payroll export
        </button>
      )}
      {role !== ADMIN && (
        <button className="menu-row" onClick={() => nav("/employees")}>
          <UsersRound />
          Employee directory
        </button>
      )}
      {role === ADMIN && (
        <button className="menu-row" onClick={() => nav("/security?tab=tokens")}>
          <Clock3 />
          Manage tokens
        </button>
      )}
    </MenuBox>
  );
}

function useSummary() {
  const { role, db } = useStore();
  const people = db.employees.filter((e) => e.status !== "Separated" && canSee(role, e));
  const ids = new Set(people.map((e) => e.id));
  const applicants = role === HR ? db.applicants.filter((a) => a.status === "Pending") : [];
  const requests =
    role === ADMIN ? [] : db.leaves.filter((l) => l.status === "Pending" && ids.has(l.employeeId));
  const counts = attendanceStates.map(
    (s) =>
      db.attendance.filter((r) => r.date === TODAY && ids.has(r.employeeId) && r.status === s)
        .length,
  );
  const decisions: (Applicant | LeaveRequest)[] = [];
  for (let i = 0; i < Math.max(applicants.length, requests.length); i++) {
    if (applicants[i]) decisions.push(applicants[i]);
    if (requests[i]) decisions.push(requests[i]);
  }
  return { applicants, requests, counts, decisions, people };
}

function Metrics() {
  const { db, role } = useStore();
  const { applicants, requests, counts, people } = useSummary();
  const incomplete = people.filter((e) => e.status === "Incomplete").length;
  const shorts = requests.filter((l) => creditSplit(db, l).unpaid > 0).length;
  const departments = new Set(people.map((e) => e.department)).size;
  const percent = ((counts[0] / (people.length || 1)) * 100).toFixed(1);
  const cards = [
    {
      title: "Active headcount",
      value: people.length,
      icon: UsersRound,
      color: "indigo",
      path: "/employees",
      info: (
        <>
          {departments} department{departments !== 1 && "s"}
          {incomplete > 0 && (
            <>
              {" "}
              <b>·</b> <span className="text-amber-700">{incomplete} incomplete</span>
            </>
          )}
        </>
      ),
      history: [128, 129, 132, 131, 133, 136, 135, 138, 139, 138, 141],
    },
    {
      title: "Pending conversions",
      value: applicants.length,
      icon: UserRoundPlus,
      color: "violet",
      path: "/applicants",
      info: "Awaiting HR start decision",
      history: [0, 0.3, 1, 0.5, 1, 1.7, 1.4, 1.1, 1.8, 2.3, 1.7],
    },
    {
      title: "Pending leave requests",
      value: requests.length,
      icon: CalendarClock,
      color: "amber",
      path: "/leave",
      info: shorts ? (
        <>
          <TriangleAlert size={14} className="text-amber-500" />
          {shorts} short-credit request{shorts !== 1 && "s"}
        </>
      ) : (
        "Awaiting approval"
      ),
      history: [1.2, 1.8, 1.4, 1.3, 2, 2.6, 2.2, 1.8, 2.3, 2.8, 2.5],
    },
    {
      title: "Today’s attendance",
      value: counts[0],
      icon: Clock3,
      color: "green",
      path: "/attendance",
      info: (
        <>
          <span className="text-emerald-700 font-semibold">{percent}%</span> present today
        </>
      ),
      suffix: `/ ${people.length}`,
      history: [109, 113, 112, 115, 114, 118, 123, 121, 119, 124, 125],
    },
  ];
  const visible =
    role === HR
      ? cards
      : role === ADMIN
        ? [
            { ...cards[0], path: "/attendance" },
            {
              ...cards[1],
              path: "/attendance?tab=terminals",
              title: "Online terminals",
              value: db.terminals.filter((t) => t.online).length,
              info: `${db.terminals.length} registered terminals`,
            },
            {
              ...cards[2],
              path: "/attendance?tab=exceptions",
              title: "Open exceptions",
              value: openExceptions(db, role).length,
              info: "In the escalation queue",
            },
            cards[3],
          ]
        : [
            cards[0],
            {
              ...cards[1],
              title: "Vacation credits",
              info: "Available leave days",
              value: db.balances[users[role].id].Vacation,
              path: "/leave",
            },
            cards[2],
            cards[3],
          ];
  return (
    <div className="metrics">
      {visible.map(({ title, value, icon: Icon, color, path, info, history, suffix }) => (
        <Link key={title} to={path} className={`metric panel ${color}-metric`}>
          <div className="metric-label">
            <span className={`metric-icon ${color}`}>
              <Icon size={19} />
            </span>
            {title === "Pending leave requests" ? (
              <span>
                Pending leave<span className="leave-suffix"> requests</span>
              </span>
            ) : (
              title
            )}
          </div>
          <div className="metric-body">
            <div className="metric-value">
              {value}
              {suffix && <small>{suffix}</small>}
            </div>
            {role === HR && <Sparkline values={[...history, value]} />}
          </div>
          <div className="metric-info">{info}</div>
        </Link>
      ))}
    </div>
  );
}

function ReviewRow({ item }: { item: Applicant | LeaveRequest }) {
  const { db, open, role } = useStore();
  const hire = "docs" in item;
  const person = hire ? item : employee(db, item.employeeId);
  const split = !hire && creditSplit(db, item);
  const review = () => open(hire ? "applicant" : "leave", item.id);
  return (
    <div className="review-row">
      <Avatar person={person} size={38} />
      <button className="min-w-0 flex-1 text-left" onClick={review} type="button">
        <span className="review-name">
          <strong>{person.name}</strong>
          <code>{person.id}</code>
        </span>
        <span className="review-detail">
          {hire ? (
            <>
              Start decision <b>·</b> {item.position}
            </>
          ) : (
            <>
              {item.type} leave <b>·</b> {dateRange(item.from, item.to)}
              {split && split.unpaid > 0 && (
                <span
                  className="short-warning"
                  title={`${split.unpaid.toFixed(1)} credit short · Auto-splits ${split.paid} paid / ${split.unpaid} unpaid`}
                >
                  <TriangleAlert size={13} /> <span>{split.unpaid} credit short</span>
                </span>
              )}
            </>
          )}
        </span>
      </button>
      <button
        type="button"
        aria-label={`Review ${person.name}`}
        onClick={review}
        className="review-btn"
      >
        {role === EMPLOYEE ? "View" : "Review"}
        <ChevronRight size={14} />
      </button>
    </div>
  );
}

export function DecisionQueue() {
  const { decisions } = useSummary();
  const [tab, setTab] = useState("All");
  const filtered = decisions.filter(
    (item) => tab === "All" || (tab === "Start decisions") === "docs" in item,
  );
  return (
    <Dialog drawer title="Pending decisions" subtitle="HR start decisions and leave requests">
      <div className="segments">
        {["All", "Start decisions", "Leave requests"].map((t) => (
          <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className="queue-list">
        {filtered.map((item) => (
          <ReviewRow key={item.id} item={item} />
        ))}
        {!filtered.length && <Empty text="No decisions pending" />}
      </div>
    </Dialog>
  );
}

function Pending() {
  const { decisions } = useSummary();
  const { open, role } = useStore();
  return (
    <section className="panel pending">
      <PanelTitle
        action={
          <button className="text-link" onClick={() => open("decisions")}>
            View all <ArrowRight />
          </button>
        }
      >
        {role === EMPLOYEE ? "My requests" : "Pending decisions"}{" "}
        <span className="total">{decisions.length}</span>
      </PanelTitle>
      <div className="queue-list">
        {decisions.slice(0, 4).map((item) => (
          <ReviewRow key={item.id} item={item} />
        ))}
        {!decisions.length && <Empty text="All caught up. No pending decisions." />}
      </div>
    </section>
  );
}

function AttendanceOverview() {
  const { db, role } = useStore();
  const { counts } = useSummary();
  const exceptions = openExceptions(db, role);
  const labels = ["Present", "Late", "On leave", "Absent", "Pending"];
  const colors = ["#10b981", "#f59e0b", "#3b82f6", "#f16369", "#94a3b8"];
  return (
    <section className="panel overview">
      <PanelTitle
        action={
          <Link className="text-link" to="/attendance">
            View log <ArrowRight />
          </Link>
        }
      >
        Attendance overview{" "}
        <span className="live">
          <i className="dot" />
          Live
        </span>
      </PanelTitle>
      <div className="distribution">
        <div className="distribution-bar">
          {counts.map(
            (count, i) =>
              count > 0 && (
                <Link
                  key={i}
                  to={`/attendance?status=${encodeURIComponent(attendanceStates[i])}`}
                  style={{ flexGrow: count, background: colors[i] }}
                  title={`${count} ${attendanceStates[i]}`}
                  aria-label={`${count} ${attendanceStates[i]}`}
                />
              ),
          )}
        </div>
        <div className="distribution-stats">
          {counts.map((count, i) => (
            <Link key={i} to={`/attendance?status=${encodeURIComponent(attendanceStates[i])}`}>
              <span>
                <i className="dot" style={{ color: colors[i] }} />
                {labels[i]}
              </span>
              <strong>{count}</strong>
            </Link>
          ))}
        </div>
      </div>
      {role !== EMPLOYEE && (
        <div className="terminal-block">
          <div className="terminal-head">
            <h3>Terminal sync</h3>
            <Link to="/attendance?tab=terminals" className="muted-link">
              Manage <ChevronRight size={14} />
            </Link>
          </div>
          {db.terminals.map((t) => (
            <Link to="/attendance?tab=terminals" className="terminal-mini" key={t.id}>
              <span className="mini-device">
                <Monitor size={17} />
              </span>
              <div className="min-w-0">
                <strong>{t.location}</strong>
                <small>
                  <code>{t.id}</code>
                  {t.queued.length > 0 && <span> · {t.queued.length} queued</span>}
                </small>
              </div>
              <Badge dot>{t.online ? "Online" : "Offline"}</Badge>
              <TimerLabel token={db.tokens.find((k) => k.id === t.id)!} />
            </Link>
          ))}
        </div>
      )}
      {exceptions.length > 0 && (
        <Link to="/attendance?tab=exceptions" className="attention-strip">
          <TriangleAlert size={16} />
          {exceptions.length} attendance exception{exceptions.length !== 1 && "s"}
          <span>
            View queue <ArrowRight size={15} />
          </span>
        </Link>
      )}
    </section>
  );
}

export default function Dashboard() {
  const { db, role } = useStore();
  return (
    <>
      <Heading title="Dashboard">
        <div className="today">
          <CalendarDays size={16} />
          Monday, December 14, 2026
        </div>
        <QuickActions />
      </Heading>
      <div className="dashboard">
        <Metrics />
        <div className={`dashboard-grid ${role === ADMIN ? "single" : ""}`}>
          {role !== ADMIN && <Pending />}
          <AttendanceOverview />
        </div>
        {(role === HR || role === ADMIN) && (
          <section className="panel recent">
            <PanelTitle
              action={
                <Link className="text-link" to="/audit">
                  View audit trail <ArrowRight />
                </Link>
              }
            >
              Recent audit activity
              <span title="Immutable, append-only records">
                <LockKeyhole size={14} className="text-slate-400" />
              </span>
            </PanelTitle>
            <AuditTable records={db.audit.slice(0, 5)} compact />
          </section>
        )}
      </div>
    </>
  );
}
