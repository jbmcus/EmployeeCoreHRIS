import { useEffect, useRef, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import {
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  History,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldCheck,
  UserRoundPlus,
  UsersRound,
  ClipboardCheck,
  LockKeyhole,
  X,
  type LucideIcon,
} from "lucide-react";
import { ADMIN, HR, canSee, employee, openExceptions, roles, users } from "./model";
import Provider, { useStore, type PopupName } from "./store";
import { Avatar, Button, Dialog, Empty, Endpoint, Identity, TimeStamp } from "./ui";
import Overlays from "./Overlays";

const sections: { label: string; links: [string, string, LucideIcon][] }[] = [
  {
    label: "Workspace",
    links: [
      ["/", "Dashboard", LayoutDashboard],
      ["/applicants", "Applicant Management", UserRoundPlus],
      ["/employees", "Employee Management", UsersRound],
      ["/leave", "Leave Management", CalendarDays],
      ["/onboarding", "Onboarding", ClipboardCheck],
      ["/attendance", "Attendance", Clock3],
    ],
  },
  {
    label: "Administration",
    links: [
      ["/audit", "Audit Trail", History],
      ["/security", "API & Security", ShieldCheck],
    ],
  },
];

function Brand() {
  return (
    <NavLink to="/" className="brand" aria-label="CoreSync HRIS dashboard">
      <svg width="40" height="42" viewBox="0 0 40 42" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="brand" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#818cf8" />
            <stop offset=".54" stopColor="#5647f1" />
            <stop offset="1" stopColor="#3730c2" />
          </linearGradient>
        </defs>
        <path
          d="M17.6 2.5a5 5 0 0 1 4.8 0l14.1 7.7a2 2 0 0 1 0 3.6l-14.1 7.7a5 5 0 0 1-4.8 0L3.5 13.8a2 2 0 0 1 0-3.6z"
          fill="url(#brand)"
        />
        <path
          d="m6.2 17.9 11.4 6.2a5 5 0 0 0 4.8 0l11.4-6.2 2.7 1.5a2 2 0 0 1 0 3.5l-14.1 7.7a5 5 0 0 1-4.8 0L3.5 22.9a2 2 0 0 1 0-3.5z"
          fill="#6366f1"
        />
        <path
          d="m6.2 27 11.4 6.2a5 5 0 0 0 4.8 0L33.8 27l2.7 1.5a2 2 0 0 1 0 3.5l-14.1 7.7a5 5 0 0 1-4.8 0L3.5 32a2 2 0 0 1 0-3.5z"
          fill="#4338ca"
        />
      </svg>
      <div>
        CoreSync <span>HRIS</span>
        <small>Employee Core &amp; Attendance</small>
      </div>
    </NavLink>
  );
}

function Sidebar({
  collapsed,
  toggle,
  hide,
}: {
  collapsed: boolean;
  toggle: () => void;
  hide: () => void;
}) {
  const { db, role, open } = useStore();
  const badges: Record<string, [number, string, string]> = {
    "/applicants": [
      role === HR ? db.applicants.filter((a) => a.status === "Pending").length : 0,
      "Pending",
      "amber",
    ],
    "/leave": [
      role === ADMIN
        ? 0
        : db.leaves.filter(
            (l) => l.status === "Pending" && canSee(role, employee(db, l.employeeId)),
          ).length,
      "Pending",
      "amber",
    ],
    "/onboarding": [
      role === HR ? db.applicants.filter((a) => a.status !== "Converted").length : 0,
      "Active",
      "green",
    ],
    "/attendance": [openExceptions(db, role).length, "Exceptions", "red"],
  };
  return (
    <aside className="sidebar" id="sidebar">
      <div className="flex items-center justify-between" onClick={hide}>
        <Brand />
        <button className="mobile-only icon-btn" aria-label="Close sidebar">
          <X />
        </button>
      </div>
      <nav aria-label="Main navigation">
        {sections.map((group) => (
          <div key={group.label} className="nav-section">
            <div className="nav-label">{group.label}</div>
            {group.links.map(([path, name, Icon]) => {
              const [n, label, color] = badges[path] ?? [];
              const restricted =
                (["/applicants", "/onboarding"].includes(path) && role !== HR) ||
                (path === "/audit" && role !== ADMIN && role !== HR) ||
                (["/employees", "/leave"].includes(path) && role === ADMIN);
              const description = n ? `${name} · ${n} ${label}` : name;
              return (
                <NavLink
                  to={path}
                  key={path}
                  title={description}
                  aria-label={description}
                  onClick={hide}
                  className={({ isActive }) =>
                    `nav-link ${isActive ? "selected" : ""} ${restricted ? "limited" : ""}`
                  }
                >
                  <Icon />
                  <span>{name}</span>
                  {restricted ? (
                    <LockKeyhole className="ml-auto" size={14} />
                  ) : (
                    n > 0 && <span className={`nav-count ${color}`}>{n}</span>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="sidebar-footer">
        <button
          title="Help & shortcuts"
          className="nav-link"
          onClick={() => {
            hide();
            open("help");
          }}
        >
          <CircleHelp />
          <span>Help &amp; shortcuts</span>
        </button>
        <button
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="nav-link collapse-toggle"
          onClick={toggle}
        >
          {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          <span>Collapse sidebar</span>
        </button>
      </div>
    </aside>
  );
}

export function MenuBox({
  label,
  children,
  align = "right",
  className = "",
  name,
}: {
  label: ReactNode;
  children: ReactNode;
  align?: "left" | "right";
  className?: string;
  name: string;
}) {
  const [show, setShow] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!show) return;
    const outside = (e: MouseEvent) => {
      if (!container.current?.contains(e.target as Node)) setShow(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShow(false);
    };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", esc);
    };
  }, [show]);
  return (
    <div
      className="relative"
      ref={container}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setShow(false);
      }}
    >
      <button
        aria-label={name}
        type="button"
        className={className}
        aria-expanded={show}
        onClick={() => setShow(!show)}
      >
        {label}
        <ChevronDown size={15} />
      </button>
      {show && (
        <div
          className={`menu ${align === "right" ? "right-0" : "left-0"}`}
          onClick={() => setShow(false)}
        >
          {children}
        </div>
      )}
    </div>
  );
}

function RoleSwitcher() {
  const { role, setRole } = useStore();
  return (
    <MenuBox
      name={`Switch role: ${role}`}
      className="role-trigger"
      label={
        <>
          <Avatar person={users[role]} size={34} />
          <span>{role}</span>
        </>
      }
    >
      <div className="menu-title">Switch role</div>
      {roles.map((r) => (
        <button key={r} className="menu-row" onClick={() => setRole(r)}>
          <Identity person={{ ...users[r], name: r }} detail={users[r].name} size={32} />
          {r === role && <Check size={16} className="ml-auto text-indigo-600" />}
        </button>
      ))}
    </MenuBox>
  );
}

function GlobalSearch() {
  const { db, open, role, popup } = useStore();
  const [query, setQuery] = useState("");
  const [show, setShow] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const q = query.toLowerCase().trim();
  const navigate = useNavigate();
  const results: { title: string; detail: string; go: () => void }[] = [];
  function include(title: string, detail: string, kind: PopupName, id: string) {
    if (`${title} ${detail}`.toLowerCase().includes(q))
      results.push({ title, detail, go: () => open(kind, id) });
  }
  if (show) {
    if (q) {
      if (role === HR)
        db.applicants.forEach((a) => include(a.name, `${a.id} · Applicant`, "applicant", a.id));
      if (role !== ADMIN) {
        db.employees
          .filter((e) => canSee(role, e))
          .forEach((e) => include(e.name, `${e.id} · ${e.position}`, "employee", e.id));
        db.leaves
          .filter((l) => canSee(role, employee(db, l.employeeId)))
          .forEach((l) =>
            include(
              `${l.id} · ${employee(db, l.employeeId).name}`,
              `${l.employeeId} · ${l.type} leave`,
              "leave",
              l.id,
            ),
          );
      }
      db.events
        .filter(
          (ev) =>
            ev.event_id.toLowerCase().includes(q) && canSee(role, employee(db, ev.employee_id)),
        )
        .forEach((ev) =>
          include(ev.event_id, `${ev.employee_id} · Attendance event`, "log", ev.event_id),
        );
    }
    for (const group of sections)
      for (const [path, title] of group.links) {
        if (title.toLowerCase().includes(q))
          results.push({ title, detail: "Go to module", go: () => navigate(path) });
      }
  }
  const end = () => {
    setShow(false);
    setQuery("");
    setActive(0);
    input.current?.blur();
  };
  const choose = (i: number) => {
    results[i]?.go();
    end();
  };
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (!popup && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [popup]);
  return (
    <div
      className={`global-search ${show ? "searching" : ""}`}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setShow(false);
      }}
    >
      <Search size={18} />
      <input
        ref={input}
        value={query}
        aria-label="Global search"
        placeholder="Search by employeeId, applicantId, or event_id..."
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setShow(true);
        }}
        onFocus={() => setShow(true)}
        onKeyDown={(e) => {
          if (e.key === "Escape") end();
          if (e.key === "Enter" && results.length) choose(active);
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive(Math.min(active + 1, Math.min(results.length, 8) - 1));
          }
          if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive(Math.max(active - 1, 0));
          }
        }}
      />
      {show ? (
        <button className="icon-btn" aria-label="Close search" onClick={end}>
          <X size={16} />
        </button>
      ) : (
        <kbd>⌘ K</kbd>
      )}
      {show && (
        <div className="menu w-full left-0">
          <div className="menu-title">{q ? "Search results" : "Jump to"}</div>
          {results.slice(0, 8).map((r, i) => (
            <button
              className={`menu-row ${active === i ? "highlight" : ""}`}
              key={r.title + r.detail}
              onClick={() => choose(i)}
            >
              <span className="min-w-0 truncate">{r.title}</span>
              <small className="ml-auto">{r.detail}</small>
            </button>
          ))}
          {!results.length && <Empty text="No matching records" />}
        </div>
      )}
    </div>
  );
}

function useNotices() {
  const { db, role } = useStore();
  return db.notices
    .map((n, i) => ({ ...n, i }))
    .filter((n) => {
      if (role === HR) return true;
      if (role === ADMIN) return n.target.includes("System Admin");
      const leave = db.leaves.find((l) => l.id === n.record);
      return (
        n.record === users[role].id ||
        n.target.includes(users[role].id) ||
        (leave && canSee(role, employee(db, leave.employeeId)))
      );
    });
}

export function Notifications() {
  const { db, submit, open } = useStore();
  const notices = useNotices();
  const navigate = useNavigate();
  return (
    <Dialog title="Notifications" subtitle={<Endpoint>GET /v1/notifications</Endpoint>} drawer>
      <div className="flex items-center justify-between">
        <strong>{notices.filter((n) => !n.read).length} unread</strong>
        <button
          type="button"
          className="text-link"
          onClick={() => submit({ kind: "read", indexes: notices.map((n) => n.i) }, "keep")}
        >
          Mark all as read
        </button>
      </div>
      {!notices.length && <Empty text="No notifications yet" />}
      <div className="divide-y divide-slate-200">
        {notices.map((n) => (
          <button
            type="button"
            className="notice"
            key={n.i}
            onClick={() => {
              submit({ kind: "read", indexes: [n.i] }, "keep");
              if (n.record.startsWith("TERM")) navigate("/attendance?tab=terminals");
              else if (n.record.startsWith("LR")) open("leave", n.record);
              else if (db.applicants.some((a) => a.id === n.record)) open("applicant", n.record);
              else if (db.employees.some((e) => e.id === n.record)) open("employee", n.record);
              else navigate("/attendance?tab=exceptions");
            }}
          >
            <span className={`dot ${n.read ? "text-slate-300" : "text-indigo-600"}`} />
            <div className="flex-1">
              <strong>{n.title}</strong>
              <p>{n.message}</p>
              <small>
                {n.target} · <TimeStamp value={n.at} />
              </small>
            </div>
            <ChevronRight size={16} />
          </button>
        ))}
      </div>
    </Dialog>
  );
}

export function Help({ privacy = false }: { privacy?: boolean }) {
  const { close } = useStore();
  return (
    <Dialog
      title={privacy ? "RA 10173 · Data privacy" : "Help & shortcuts"}
      footer={<Button onClick={close}>Close</Button>}
    >
      {privacy ? (
        <>
          <h3 className="flex items-center gap-2">
            <ShieldCheck className="text-emerald-600" size={19} /> Data Privacy Act of 2012
          </h3>
          <p>
            Employee records are scoped by role. HR changes, approvals and attendance corrections
            create append-only entries. No role can edit or delete audit records.
          </p>
          <p>
            CoreSync is a client-side demonstration with sample data, not a certification of
            compliance. Do not enter real personnel information or credentials.
          </p>
        </>
      ) : (
        <>
          <div>
            <h3>Find a record</h3>
            <p>
              Use <kbd>Ctrl / ⌘ K</kbd> to search names, employee IDs, applicant IDs and event IDs.
              Use the arrow keys and Enter to open a result.
            </p>
          </div>
          <div>
            <h3>Switch roles</h3>
            <p>
              Use the profile menu to try the HR, supervisor, employee, and system administrator
              views. The same records are shared across roles.
            </p>
          </div>
          <div>
            <h3>Explore a payroll cycle</h3>
            <p>
              This workspace uses December 14, 2026 as today. API calls and tokens are simulated
              locally. Changes reset on page reload.
            </p>
          </div>
          <p>
            Press <kbd>Esc</kbd> to dismiss a panel or menu.
          </p>
        </>
      )}
    </Dialog>
  );
}

function Layout() {
  const { open, role } = useStore();
  const [collapsed, setCollapsed] = useState(() => window.matchMedia("(max-width: 999px)").matches);
  const [mobile, setMobile] = useState(false);
  const notices = useNotices();
  const { pathname } = useLocation();
  useEffect(() => setMobile(false), [pathname]);
  useEffect(() => {
    const compact = window.matchMedia("(max-width: 999px)");
    const resize = () => setCollapsed(compact.matches);
    compact.addEventListener("change", resize);
    return () => compact.removeEventListener("change", resize);
  }, []);
  return (
    <div className={`app-shell ${collapsed ? "is-collapsed" : ""} ${mobile ? "mobile-open" : ""}`}>
      {mobile && (
        <button
          className="sidebar-scrim"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <Sidebar
        collapsed={collapsed}
        toggle={() => setCollapsed(!collapsed)}
        hide={() => setMobile(false)}
      />
      <div className="workspace">
        <header className="utility-bar">
          <button
            className="mobile-only icon-btn"
            aria-label="Open navigation"
            onClick={() => setMobile(true)}
          >
            <Menu />
          </button>
          <GlobalSearch />
          <div className="utility-tools">
            <button
              className="privacy"
              title="RA 10173 Data Privacy Protected"
              onClick={() => open("privacy")}
            >
              <ShieldCheck size={16} />
              <span>
                RA 10173 <span>Data Privacy Protected</span>
              </span>
            </button>
            <button
              className="icon-btn bell"
              aria-label="Notifications"
              onClick={() => open("notifications")}
            >
              <Bell size={20} />
              {notices.some((n) => !n.read) && <i />}
            </button>
            <span className="separator" />
            <RoleSwitcher />
          </div>
        </header>
        <main>
          <Outlet key={role} />
        </main>
      </div>
      <Overlays />
    </div>
  );
}

export default function Shell() {
  return (
    <Provider>
      <Layout />
    </Provider>
  );
}
