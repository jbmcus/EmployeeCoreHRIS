import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { execute, type Command } from "./actions";
import { createSeed } from "./seed";
import { HR, type Database, type Role } from "./model";

export type PopupName =
  | "notifications"
  | "help"
  | "privacy"
  | "decisions"
  | "applicant"
  | "add"
  | "employee"
  | "update"
  | "status"
  | "leave"
  | "request"
  | "cancel"
  | "scan"
  | "correct"
  | "log"
  | "delegate"
  | "shift"
  | "assign"
  | "audit"
  | "revoke";
export type Popup = { kind: PopupName; id?: string };
interface Store {
  db: Database;
  role: Role;
  setRole: (role: Role) => void;
  popup?: Popup;
  open: (kind: PopupName, id?: string) => void;
  close: () => void;
  error: string;
  flash: (message: string) => void;
  submit: (cmd: Command, next?: Popup | "keep") => string | undefined;
}
const Context = createContext<Store | null>(null);

export function useStore() {
  return useContext(Context)!;
}

export default function Provider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState(createSeed);
  const [role, setCurrentRole] = useState<Role>(HR);
  const [popup, setPopup] = useState<Popup>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{ message: string; error: boolean }>();
  const flash = (message: string) => setNotice(message ? { message, error: false } : undefined);
  const location = useLocation();
  const close = () => {
    setError("");
    setPopup(undefined);
  };
  const open = (kind: PopupName, id?: string) => {
    setError("");
    setPopup({ kind, id });
  };
  useEffect(() => {
    close();
    window.scrollTo(0, 0);
  }, [location.key]);
  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(undefined), 4200);
    return () => clearTimeout(timeout);
  }, [notice]);
  const setRole = (next: Role) => {
    setCurrentRole(next);
    close();
    flash(`Switched to ${next}`);
  };
  const submit: Store["submit"] = (command, next) => {
    try {
      const draft = structuredClone(db);
      const message = execute(draft, role, command);
      setDb(draft);
      setError("");
      if (next !== "keep") setPopup(next);
      if (!next || (next === "keep" && !popup)) flash(message);
      return message;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to save your changes.";
      if (popup) setError(message);
      else setNotice({ message, error: true });
    }
  };
  return (
    <Context.Provider value={{ db, role, setRole, popup, open, close, submit, error, flash }}>
      {children}
      {notice && (
        <div role={notice.error ? "alert" : "status"} className="toast">
          {notice.error ? <AlertCircle size={19} /> : <CheckCircle2 size={19} />}
          <span>{notice.message}</span>
          <button className="icon-btn" aria-label="Dismiss" onClick={() => setNotice(undefined)}>
            <X size={16} />
          </button>
        </div>
      )}
    </Context.Provider>
  );
}
