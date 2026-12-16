import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type FormEvent,
  type ButtonHTMLAttributes,
} from "react";
import { useSearchParams } from "react-router";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Inbox,
  Info,
  LockKeyhole,
  Search,
  Timer,
  TriangleAlert,
  X,
  type LucideIcon,
} from "lucide-react";
import { dateLabel, employee, type Employee, type Person, type Token } from "./model";
import { useStore } from "./store";

const palettes: Record<string, string[]> = {
  green: [
    "Active",
    "Present",
    "Approved",
    "Valid Token",
    "Synced",
    "Verified",
    "Online",
    "Allowed",
    "Valid",
    "Live",
    "Closed",
    "GET",
  ],
  amber: [
    "Pending",
    "Late",
    "Incomplete",
    "Expiring Soon",
    "Pending Check",
    "Deferred",
    "Offline Delayed",
    "PATCH",
    "Submitted",
  ],
  red: [
    "Absent",
    "Rejected",
    "Expired",
    "Revoked",
    "Post-Cutoff Flagged",
    "Offline",
    "Denied",
    "Missing",
    "Separated",
    "Overdue",
  ],
  blue: ["Leave Approved", "On Leave", "Converted", "Paid Days", "POST", "Team"],
  indigo: ["Self", "CREATE", "DECISION", "STATUS_CHANGE"],
};
export function tone(value: string) {
  return Object.keys(palettes).find((key) => palettes[key].includes(value)) ?? "slate";
}

export function Badge({
  children,
  color,
  dot = false,
  title,
}: {
  children: ReactNode;
  color?: string;
  dot?: boolean;
  title?: string;
}) {
  return (
    <span title={title} className={`badge ${color ?? tone(String(children))}`}>
      {dot && <i className="dot" />}
      {children}
    </span>
  );
}

export function Avatar({ person, size = 34 }: { person: Person; size?: number }) {
  const colors = ["indigo", "blue", "green", "violet", "slate", "amber"];
  const initials = person.name
    .split(" ")
    .map((s) => s.charAt(0))
    .join("");
  const style = { width: size, height: size, fontSize: size * 0.35 };
  return person.photo != null ? (
    <img alt="" className="avatar" src={`/people/${person.photo}.webp`} style={style} />
  ) : (
    <span className={`avatar ${colors[person.name.charCodeAt(0) % colors.length]}`} style={style}>
      {initials[0]}
      {initials.length > 1 && initials.at(-1)}
    </span>
  );
}

export function Identity({
  person,
  detail,
  size,
  action,
}: {
  person: Person;
  detail?: ReactNode;
  size?: number;
  action?: () => void;
}) {
  const content = (
    <>
      <Avatar person={person} size={size} />
      <span className="min-w-0">
        <strong className="block truncate">{person.name}</strong>
        {detail && <small className="block truncate">{detail}</small>}
      </span>
    </>
  );
  return action ? (
    <button type="button" onClick={action} className="identity interactive">
      {content}
    </button>
  ) : (
    <div className="identity">{content}</div>
  );
}

export function Heading({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="heading">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </div>
  );
}

export function PanelTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="panel-title">
      <h2>{children}</h2>
      {action}
    </div>
  );
}

export function Button({
  intent = "",
  icon: Icon,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  intent?: "primary" | "danger" | "tinted" | "quiet" | "";
  icon?: LucideIcon;
}) {
  return (
    <button type="button" {...props} className={`btn ${intent} ${props.className ?? ""}`}>
      {Icon && <Icon size={16} />}
      {children}
    </button>
  );
}

export function Filter({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
}) {
  return (
    <select
      aria-label={label}
      className="filter"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">{label}</option>
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
}

export function SearchBox({
  value,
  onChange,
  placeholder = "Search…",
}: {
  value: string;
  onChange: (q: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="search-box">
      <Search size={16} />
      <input
        type="search"
        placeholder={placeholder}
        aria-label={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

export function useTabs(tabs: Record<string, string>) {
  const [params, setParams] = useSearchParams();
  const active = params.get("tab") ?? "";
  const selected = Object.hasOwn(tabs, active) ? active : Object.keys(tabs)[0];
  const nav = (
    <nav className="tabs" aria-label="Section">
      {Object.entries(tabs).map(([key, name]) => (
        <button
          type="button"
          key={key}
          aria-current={selected === key ? "page" : undefined}
          onClick={() => setParams({ tab: key })}
        >
          {name}
        </button>
      ))}
    </nav>
  );
  return { selected, nav };
}

export function Table({
  columns,
  children,
  empty,
  message,
}: {
  columns: string[];
  children: ReactNode;
  empty?: boolean;
  message?: string;
}) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {columns.map((col, i) => (
              <th key={i} scope="col">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {empty ? (
            <tr>
              <td colSpan={columns.length}>
                <Empty text={message} />
              </td>
            </tr>
          ) : (
            children
          )}
        </tbody>
      </table>
    </div>
  );
}

export function usePages<T>(rows: T[], resetKey = "", size = 12) {
  const [position, setPosition] = useState({ page: 1, key: resetKey });
  const total = Math.ceil(rows.length / size);
  const page = Math.max(1, Math.min(total, position.key === resetKey ? position.page : 1));
  const from = (page - 1) * size;
  const go = (p: number) => setPosition({ page: p, key: resetKey });
  return {
    items: rows.slice(from, from + size),
    footer: rows.length > size && (
      <div className="pagination">
        <span>
          {from + 1}–{Math.min(from + size, rows.length)} of {rows.length} records
        </span>
        <div className="flex items-center gap-3">
          <button
            className="icon-btn outlined"
            disabled={page === 1}
            aria-label="Previous page"
            onClick={() => go(page - 1)}
          >
            <ChevronLeft />
          </button>
          {page} / {total}
          <button
            className="icon-btn outlined"
            disabled={page === total}
            aria-label="Next page"
            onClick={() => go(page + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
    ),
  };
}

export function Empty({
  text = "No matching records",
  icon: Icon = Inbox,
}: {
  text?: string;
  icon?: LucideIcon;
}) {
  return (
    <div className="empty">
      <Icon size={23} />
      {text}
    </div>
  );
}

export function Restricted() {
  return (
    <div className="panel">
      <Empty icon={LockKeyhole} text="This section is not available to your current role." />
    </div>
  );
}

export function Alert({
  children,
  type = "info",
}: {
  children: ReactNode;
  type?: "info" | "warn" | "error" | "success";
}) {
  const Icon = { info: Info, warn: TriangleAlert, error: AlertCircle, success: CircleCheck }[type];
  return (
    <div className={`callout ${type}`} role={type === "error" ? "alert" : "status"}>
      <Icon size={17} />
      <div>{children}</div>
    </div>
  );
}

export function Field({
  label,
  children,
  wide = false,
}: {
  label: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <label className={`field ${wide ? "col-span-full" : ""}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}

export function EmployeeOptions({ people }: { people?: Employee[] }) {
  const { db } = useStore();
  return (people ?? db.employees).map((e) => (
    <option key={e.id} value={e.id}>
      {e.name} · {e.id}
    </option>
  ));
}

export function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="detail">
      <small>{label}</small>
      <div>{children || "—"}</div>
    </div>
  );
}

export function Endpoint({ children }: { children: string }) {
  return <code className="endpoint">{children}</code>;
}

export function Dialog({
  title,
  subtitle,
  children,
  footer,
  onSubmit,
  drawer = false,
  wide = false,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  onSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  drawer?: boolean;
  wide?: boolean;
}) {
  const { close, error } = useStore();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`${drawer ? "drawer" : "modal"} ${wide ? "wide" : ""}`}
      aria-labelledby={titleId}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit?.(e);
        }}
      >
        <header>
          <div>
            <h2 id={titleId}>{title}</h2>
            {subtitle && <div className="mt-1 text-sm text-slate-500">{subtitle}</div>}
          </div>
          <button type="button" className="icon-btn" onClick={close} aria-label="Close">
            <X size={20} />
          </button>
        </header>
        <div className="dialog-body">{children}</div>
        {error && (
          <div className="px-6 pb-3">
            <Alert type="error">{error}</Alert>
          </div>
        )}
        {footer && <footer>{footer}</footer>}
      </form>
    </dialog>
  );
}

export function Actions({
  label,
  danger = false,
  disabled = false,
}: {
  label: string;
  danger?: boolean;
  disabled?: boolean;
}) {
  const { close } = useStore();
  return (
    <>
      <Button onClick={close}>Cancel</Button>
      <Button intent={danger ? "danger" : "primary"} type="submit" disabled={disabled}>
        {label}
      </Button>
    </>
  );
}

export function TimeStamp({ value }: { value: string }) {
  return (
    <time dateTime={value} title={value} className="mono whitespace-nowrap text-xs">
      {dateLabel(value, false)} · {value.slice(11)}
    </time>
  );
}

export function useCountdown(expires: number) {
  const [current, setCurrent] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setCurrent(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.ceil((expires - current) / 1000));
  const display = `${String(Math.floor(seconds / 60)).padStart(2, "0")}m ${String(seconds % 60).padStart(2, "0")}s`;
  return { seconds, display };
}

export function TimerLabel({ token }: { token: Token }) {
  const { seconds, display } = useCountdown(token.expires);
  return (
    <span
      title="Bearer token time remaining"
      className={`token-time ${!seconds ? "text-red-700" : seconds < 300 ? "text-amber-700" : ""}`}
    >
      {seconds > 0 && seconds < 300 ? <TriangleAlert size={14} /> : <Timer size={14} />}
      {token.revoked ? "Revoked" : seconds ? display : "Expired"}
    </span>
  );
}

export function Manager({ id }: { id: string }) {
  const { db } = useStore();
  return id ? (
    <span>
      {employee(db, id).name} <code>{id}</code>
    </span>
  ) : (
    <>—</>
  );
}
