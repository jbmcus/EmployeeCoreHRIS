import { createBrowserRouter } from "react-router";
import Shell from "../Shell";
import Dashboard from "../Dashboard";
import Applicants, { Onboarding } from "../Applicants";
import Employees from "../Employees";
import Leave from "../Leave";
import Attendance from "../Attendance";
import AuditTrail from "../Audit";
import Security from "../Security";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Shell,
    children: [
      { index: true, Component: Dashboard },
      { path: "applicants", Component: Applicants },
      { path: "employees", Component: Employees },
      { path: "leave", Component: Leave },
      { path: "onboarding", Component: Onboarding },
      { path: "attendance", Component: Attendance },
      { path: "audit", Component: AuditTrail },
      { path: "security", Component: Security },
      { path: "*", Component: Dashboard },
    ],
  },
]);
