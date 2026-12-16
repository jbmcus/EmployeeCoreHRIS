import { useStore } from "./store";
import { Help, Notifications } from "./Shell";
import { DecisionQueue } from "./Dashboard";
import { AddApplicant, StartDecision } from "./Applicants";
import { EditEmployee, EmployeeProfile } from "./Employees";
import { CancelLeave, FileLeave, LeaveDecision } from "./Leave";
import { AttendanceDetails, Correction, Delegate, ScanDialog } from "./Attendance";
import { AssignShift, EditShift } from "./Operations";
import { AuditDialog } from "./Audit";
import { RevokeToken } from "./Security";

export default function Overlays() {
  const { popup } = useStore();
  if (!popup) return null;
  const id = popup.id!;
  switch (popup.kind) {
    case "help":
      return <Help />;
    case "privacy":
      return <Help privacy />;
    case "notifications":
      return <Notifications />;
    case "decisions":
      return <DecisionQueue />;
    case "add":
      return <AddApplicant />;
    case "applicant":
      return <StartDecision id={id} />;
    case "employee":
      return <EmployeeProfile key={id} id={id} />;
    case "update":
      return <EditEmployee id={id} changeStatus={false} />;
    case "status":
      return <EditEmployee id={id} changeStatus />;
    case "request":
      return <FileLeave />;
    case "leave":
      return <LeaveDecision id={id} />;
    case "cancel":
      return <CancelLeave id={id} />;
    case "scan":
      return <ScanDialog />;
    case "correct":
      return <Correction id={id} />;
    case "log":
      return <AttendanceDetails id={id} />;
    case "delegate":
      return <Delegate id={id} />;
    case "shift":
      return <EditShift id={id} />;
    case "assign":
      return <AssignShift />;
    case "audit":
      return <AuditDialog id={id} />;
    case "revoke":
      return <RevokeToken id={id} />;
  }
}
