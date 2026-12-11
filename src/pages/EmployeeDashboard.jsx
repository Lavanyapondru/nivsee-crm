import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";
import EmployeeLeave from "../components/EmployeeLeave";
import EmployeeTasks from "../components/EmployeeTasks";
import { motion, AnimatePresence } from "framer-motion";
import {
  LogIn, LogOut, Timer, Hourglass, Coffee, Play, ClipboardList,
  CheckCircle2, CalendarDays, Clock, UserRound, BadgeCheck, Save,
  AlertTriangle, History, Lock
} from "lucide-react";
import "./EmployeeDashboard.css";
import { MaterialReactTable } from "material-react-table";
import {
  connectNotificationSocket,
  disconnectNotificationSocket
} from "../services/notificationSocket";

import EmployeeNotifications from "../components/EmployeeNotifications";
import { subscribeToNewNotifications } from "../services/notificationSocket";
import EmployeeWorkUpdates from "../components/EmployeeWorkUpdates";
import Swal from "sweetalert2";


/* ---------- Constants & storage helpers ---------- */
const SESSION_KEY = "nivsee_employee_session";
const WORK_MS = 8 * 60 * 60 * 1000; // 8 hours of actual working time
const BREAK_MS = 1 * 60 * 60 * 1000; // 1 hour break allowance
const SHIFT_MS = WORK_MS + BREAK_MS; // 9-hour total attendance window

const EMPTY_REPORT = {
  classesConducted: "",
  topicsCovered: "",
  projectsWorked: "",
  tasksCompleted: "",
  pendingTasks: "",
  remarks: "",
};

const REPORT_FIELDS = [
  { name: "classesConducted", label: "Classes Conducted", icon: "bi-easel2", required: true,
    placeholder: "e.g. React batch – 2 sessions, Python batch – 1 session" },
  { name: "topicsCovered", label: "Topics Covered", icon: "bi-journal-bookmark", required: true,
    placeholder: "e.g. Hooks, Routing, API integration" },
  { name: "projectsWorked", label: "Projects Worked On", icon: "bi-kanban", required: true,
    placeholder: "e.g. NIVSEE CRM – employee dashboard" },
  { name: "tasksCompleted", label: "Tasks Completed", icon: "bi-check2-square", required: true,
    placeholder: "List the tasks you finished today" },
  { name: "pendingTasks", label: "Pending Tasks", icon: "bi-hourglass-split", required: true,
    placeholder: "List pending tasks (write 'None' if nothing is pending)" },
  { name: "remarks", label: "Additional Remarks", icon: "bi-chat-left-text", required: false,
    placeholder: "Anything else you would like to mention (optional)" },
];

const safeRead = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

// Local calendar date as YYYY-MM-DD (not UTC)
const dateKey = (ts = Date.now()) => {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
};

const pad = (n) => String(n).padStart(2, "0");
const formatDuration = (ms) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
};

const formatTime = (timestamp) => {
  if (!timestamp) return "--";

  return new Date(timestamp).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });
};

const formatTimeForStorage = (timestamp) => {
  return new Date(timestamp).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  }).toUpperCase();
};

const formatDate = (key) =>
  new Date(`${key}T00:00:00`).toLocaleDateString("en-IN", {
    weekday: "short", day: "2-digit", month: "short", year: "numeric",
  });

const toTimestamp = (value) => {
  if (value === null || value === undefined || value === "") {
    return 0;
  }

  const timestamp = Number(value);

  if (Number.isFinite(timestamp)) {
    return timestamp;
  }

  const parsed = new Date(value).getTime();

  return Number.isFinite(parsed) ? parsed : 0;
};

const breakMs = (record, currentTime) => {
  return (record?.breaks || []).reduce((total, item) => {
    const start = toTimestamp(item.start);
    const end = item.end
      ? toTimestamp(item.end)
      : currentTime;

    if (!start || !end || end < start) {
      return total;
    }

    return total + (end - start);
  }, 0);
};

// Build chronological work/break segments for the 9-hour SVG ring.
// Each segment is positioned from check-in; unused time remains red.
const buildRingSegments = (record, endPoint, shiftMs) => {
  const checkIn = toTimestamp(record?.checkIn);
  if (!checkIn || !endPoint || endPoint <= checkIn) return [];

  const shiftEnd = checkIn + shiftMs;
  const timelineEnd = Math.min(endPoint, shiftEnd);
  const breaks = [...(record?.breaks || [])]
    .map((item) => ({
      start: Math.max(checkIn, toTimestamp(item.start)),
      end: Math.min(
        timelineEnd,
        item.end ? toTimestamp(item.end) : endPoint
      ),
    }))
    .filter((item) => item.start > 0 && item.end > item.start)
    .sort((a, b) => a.start - b.start);

  const segments = [];
  let cursor = checkIn;

  const addSegment = (type, start, end) => {
    const safeStart = Math.max(checkIn, start);
    const safeEnd = Math.min(timelineEnd, end);
    if (safeEnd <= safeStart) return;

    const duration = safeEnd - safeStart;
    segments.push({
      type,
      duration,
      percent: (duration / shiftMs) * 100,
      offset: ((safeStart - checkIn) / shiftMs) * 100,
    });
  };

  breaks.forEach((item) => {
    const breakStart = Math.max(cursor, item.start);
    const breakEnd = Math.max(breakStart, item.end);

    if (breakStart > cursor) {
      addSegment("work", cursor, breakStart);
    }

    if (breakEnd > breakStart) {
      addSegment("break", breakStart, breakEnd);
    }

    cursor = Math.max(cursor, breakEnd);
  });

  if (timelineEnd > cursor) {
    addSegment("work", cursor, timelineEnd);
  }

  return segments;
};

const formatDateOnly = (value) => {
  if (!value) return "--";

  // MySQL DATE returned as YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    return value;
  }

  // Timestamp: convert to local calendar date
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "--";
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

/* ---------- Component ---------- */
export default function EmployeeDashboard() {
  const navigate = useNavigate();

const session = useMemo(() => safeRead(SESSION_KEY, null), []);

const employeeId = session?.employeeId;

const [records, setRecords] = useState([]);
const [attendanceLoading, setAttendanceLoading] = useState(true);
// Today's hourly Work Updates report
const [workUpdateReport, setWorkUpdateReport] = useState(null);
const [workUpdateLoading, setWorkUpdateLoading] = useState(true);
const [now, setNow] = useState(Date.now());

const [today, setToday] = useState(dateKey());
const [report, setReport] = useState(EMPTY_REPORT);
const [errors, setErrors] = useState({});
const [toast, setToast] = useState(null);
const [activeModule, setActiveModule] = useState("Dashboard");
// Change Password form state
const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: ""
});

const [passwordLoading, setPasswordLoading] = useState(false);
const [showPasswords, setShowPasswords] = useState(false);
const [employeeProfile, setEmployeeProfile] = useState(null);
const [profileLoading, setProfileLoading] = useState(true);
const [notificationUnreadCount, setNotificationUnreadCount] = useState(0);

const menuItems = [
  { name: "Dashboard", icon: "bi-grid" },
    { name: "Notifications", icon: "bi-bell" },
  { name: "Attendance", icon: "bi-clock-history" },
  { name: "My Profile", icon: "bi-person" },
  { name: "Work Updates", icon: "bi-clipboard-check" },
  { name: "Tasks & Projects", icon: "bi-kanban" },
  { name: "Leave Management", icon: "bi-calendar-check" },
  { name: "Change Password", icon: "bi-key" }
];

  // Route protection
  useEffect(() => {
    if (!session || session.role !== "employee") {
      navigate("/login/employee", { replace: true });
    }
  }, [session, navigate]);

  // Tick every second; the time is always derived from stored timestamps,
  // so refreshing never loses or skews the timer.
  useEffect(() => {
    const id = setInterval(() => {
      setNow(Date.now());
      setToday(dateKey());
    }, 1000);
    return () => clearInterval(id);
  }, []);


  // Connect employee to real-time notifications
useEffect(() => {
  const token = localStorage.getItem("nivsee_employee_token");

  if (!token || session?.role !== "employee") {
    return;
  }

  connectNotificationSocket(token);

  return () => {
    disconnectNotificationSocket();
  };
}, [session]);;

 // Load attendance records from reporting.json
useEffect(() => {
  if (!employeeId) {
    setAttendanceLoading(false);
    return;
  }

  const loadAttendance = async () => {
    try {
      setAttendanceLoading(true);

      const data = await api.getAttendance(employeeId);

      setRecords(data);
    } catch (error) {
      console.error("Attendance loading error:", error);
      showToast("warn", "Unable to load attendance records.");
    } finally {
      setAttendanceLoading(false);
    }
  };

  loadAttendance();
}, [employeeId]);


// Load the employee's Work Updates from MySQL.
// This runs independently of Check-In status.
useEffect(() => {
  if (!employeeId) {
    setWorkUpdateLoading(false);
    return;
  }

  let isMounted = true;

  const loadTodayWorkUpdates = async () => {
    try {
      setWorkUpdateLoading(true);

      const response = await api.getMyWorkUpdates();

      const workUpdates = Array.isArray(response)
        ? response
        : response.workUpdates ||
          response.reports ||
          response.data?.workUpdates ||
          response.data ||
          [];

      const todayReport = workUpdates.find((item) => {
        const reportDate = String(
          item.report_date || item.reportDate || item.date || ""
        ).slice(0, 10);

        return reportDate === today;
      });

      if (isMounted) {
        setWorkUpdateReport(todayReport || null);
      }
    } catch (error) {
      console.error("Work Updates loading error:", error);

      if (isMounted) {
        setWorkUpdateReport(null);
        showToast("warn", "Unable to verify today's Work Updates.");
      }
    } finally {
      if (isMounted) {
        setWorkUpdateLoading(false);
      }
    }
  };

  loadTodayWorkUpdates();

  return () => {
    isMounted = false;
  };
}, [employeeId, today]);

// Load the complete employee profile from the employee JSON Server.
useEffect(() => {
  if (!employeeId) {
    setProfileLoading(false);
    return;
  }

  const loadEmployeeProfile = async () => {
try {
    setProfileLoading(true);

    // Fetch employee profile using Employee JWT
    const currentEmployee = await api.getMyEmployeeProfile();

    // Save employee profile
    setEmployeeProfile(currentEmployee || null);

} catch (error) {
    console.error("Employee profile loading error:", error);

    setEmployeeProfile(null);

    showToast("warn", "Unable to load employee profile.");

} finally {
    setProfileLoading(false);
}
  };

  loadEmployeeProfile();
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [employeeId]);

  // const employeeId = session?.employeeId;
  const todayRecord = records.find(
    (r) => r.date === today && r.employeeId === employeeId
  );

  // Load saved report into the form whenever today's record changes
useEffect(() => {
  if (todayRecord?.report) {
    const savedReport = Object.fromEntries(
      Object.entries(todayRecord.report).filter(
        ([key]) => key in EMPTY_REPORT
      )
    );

    setReport({ ...EMPTY_REPORT, ...savedReport });
  } else {
    setReport(EMPTY_REPORT);
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [todayRecord?.date, todayRecord?.report]);


useEffect(() => {
  const fetchUnreadCount = async () => {
    try {
      const response = await api.getEmployeeUnreadNotificationCount();

      setNotificationUnreadCount(
        response.unreadCount ?? response.count ?? 0
      );
    } catch (error) {
      console.error("Unread count error:", error);
    }
  };

  fetchUnreadCount();

  const unsubscribe = subscribeToNewNotifications(() => {
    setNotificationUnreadCount((previous) => previous + 1);
  });

  return unsubscribe;
}, []);



  // Update today's attendance record in reporting.json
const updateToday = async (updates) => {
  const currentRecord = records.find(
    (r) => r.date === today && r.employeeId === employeeId
  );

  if (!currentRecord) {
    throw new Error("Today's attendance record was not found.");
  }

  const updatedRecord = await api.updateAttendance(
    currentRecord.id,
    updates
  );

  setRecords((previous) =>
    previous.map((r) =>
      r.id === updatedRecord.id ? updatedRecord : r
    )
  );

  return updatedRecord;
};

  const showToast = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3200);
  };


const handlePasswordFieldChange = (e) => {
    const { name, value } = e.target;

    setPasswordForm((previous) => ({
        ...previous,
        [name]: value
    }));
};

const handleChangePassword = async (e) => {
    e.preventDefault();

    const {
        currentPassword,
        newPassword,
        confirmPassword
    } = passwordForm;

    // Frontend validation
    if (!currentPassword || !newPassword || !confirmPassword) {
        showToast("warn", "Please fill in all password fields.");
        return;
    }

    if (newPassword.length < 8) {
        showToast(
            "warn",
            "New password must contain at least 8 characters."
        );
        return;
    }

    if (newPassword !== confirmPassword) {
        showToast(
            "warn",
            "New password and confirm password do not match."
        );
        return;
    }

    if (currentPassword === newPassword) {
        showToast(
            "warn",
            "New password must be different from current password."
        );
        return;
    }

    try {
        setPasswordLoading(true);

        const response = await api.changeEmployeePassword({
            currentPassword,
            newPassword,
            confirmPassword
        });

        // Clear form after successful password update
        setPasswordForm({
            currentPassword: "",
            newPassword: "",
            confirmPassword: ""
        });

        setShowPasswords(false);

        showToast(
            "ok",
            response.emailSent
                ? "Password updated successfully. Confirmation email sent."
                : "Password updated successfully. Email notification could not be sent."
        );

    } catch (error) {
        console.error("Change Password Error:", error);

        showToast(
            "warn",
            error.message || "Unable to change password."
        );

    } finally {
        setPasswordLoading(false);
    }
};


  /* ---------- Derived state ---------- */
/* ---------- Derived state ---------- */
const checkInTimestamp = Number(todayRecord?.checkIn);
const checkOutTimestamp = Number(todayRecord?.checkOut);

const hasValidCheckIn =
  Number.isFinite(checkInTimestamp) && checkInTimestamp > 0;

const checkedIn = !!todayRecord;
const checkedOut = !!todayRecord?.checkOut;
const workUpdateSubmitted = Boolean(workUpdateReport);

const canCheckIn =
  !checkedIn &&
  !attendanceLoading;
const openBreak = todayRecord?.breaks?.find((b) => !b.end);
// The new hourly Work Updates report is the only required work report.
const reportSubmitted = workUpdateSubmitted;
const status = !checkedIn
  ? "Not Checked In"
  : checkedOut
  ? "Checked Out"
  : openBreak
  ? "On Break"
  : "Working";

const endPoint =
  checkedOut && checkOutTimestamp > 0
    ? checkOutTimestamp
    : now;

const elapsed = checkedIn
  ? Math.max(0, endPoint - checkInTimestamp)
  : 0;

const totalBreak = checkedIn
  ? breakMs(todayRecord, endPoint)
  : 0;

// Actual working duration, excluding breaks
const workingDuration = Math.max(
  0,
  elapsed - totalBreak
);

// Remaining time is measured against the full 9-hour attendance window.
const remaining = Math.max(0, SHIFT_MS - elapsed);

// Overtime begins after the complete 9-hour shift.
const overtime = Math.max(0, elapsed - SHIFT_MS);

// Working progress is measured against the 8-hour net work target.
const workingProgress = Math.min(
  100,
  (workingDuration / WORK_MS) * 100
);

const expectedOut = hasValidCheckIn
  ? checkInTimestamp + SHIFT_MS
  : null;

const ringSegments = buildRingSegments(
  todayRecord,
  endPoint,
  SHIFT_MS
);

  /* ---------- Actions ---------- */


const handleCheckIn = async () => {
  // Do not allow multiple check-ins on the same day.
  if (attendanceLoading || checkedIn) return;

  try {
    const latest = await api.getAttendance(employeeId);

    const currentDate = dateKey();

    // Check only today's attendance.
    const existingTodayRecord = latest.find(
      (record) =>
        record.date === currentDate &&
        record.employeeId === employeeId
    );

    if (existingTodayRecord) {
      setRecords(latest);
      showToast("warn", "You have already checked in today.");
      return;
    }

    const ts = Date.now();

    const newRecord = await api.addAttendance({
      employeeId,
      employeeCode: session.employeeCode || "",
      employeeName: session.name || "",
      date: currentDate,
      checkIn: ts,
      checkInTime: formatTimeForStorage(ts),
      checkOut: null,
      checkOutTime: null,
      breaks: [],
      report: null,
      reportSubmitted: false,
    });

    setRecords((previous) => [...previous, newRecord]);

    showToast(
      "ok",
      `Checked in at ${formatTime(ts)}. Your 9-hour timer has started.`
    );

  } catch (error) {
    console.error("Check-in error:", error);
    showToast(
      "warn",
      error.message || "Unable to save check-in. Please try again."
    );
  }
};


const handleBreak = async () => {
  if (!checkedIn || checkedOut) return;

  const ts = Date.now();

  try {
    if (openBreak) {
      // End the currently running break
      const updatedBreaks = (todayRecord.breaks || []).map((b) =>
        b.end ? b : { ...b, end: ts }
      );

      await updateToday({
        breaks: updatedBreaks,
      });

      showToast("ok", "Break ended. Working time resumed.");
    } else {
      // Start a new break
      const updatedBreaks = [
        ...(todayRecord.breaks || []),
        { start: ts, end: null },
      ];

      await updateToday({
        breaks: updatedBreaks,
      });

      showToast("ok", "Break started. Working time paused.");
    }
  } catch (error) {
    console.error("Break update error:", error);
    showToast("warn", "Unable to update break details.");
  }
};

  const validateReport = () => {
    const e = {};
    REPORT_FIELDS.forEach((f) => {
      if (f.required && !report[f.name].trim()) e[f.name] = `${f.label} is required.`;
    });
    setErrors(e);
    return Object.keys(e).length === 0;
  };


const handleSubmitReport = async (ev) => {
  ev.preventDefault();

  if (!checkedIn || checkedOut) return;

  if (!validateReport()) {
    showToast("warn", "Please fill in all required report fields.");
    return;
  }

  const cleaned = Object.fromEntries(
    Object.entries(report).map(([k, v]) => [k, v.trim()])
  );

  const submittedAt = Date.now();

  try {
    await updateToday({
      report: {
        ...cleaned,
        submittedAt: submittedAt,
        submittedTime: formatTimeForStorage(submittedAt)
      },
      reportSubmitted: true
    });

    showToast(
      "ok",
      "Daily work report saved. You can now check out."
    );

  } catch (error) {
    console.error("Report update error:", error);
    showToast("warn", "Unable to save your work report.");
  }
};


const handleCheckOut = async () => {
  if (!checkedIn || checkedOut || !hasValidCheckIn) return;

  const ts = Date.now();
  const elapsedTime = ts - checkInTimestamp;
  const isEarlyCheckout = elapsedTime < SHIFT_MS;

  let earlyCheckoutReason = "";

  // Ask for a reason only when checkout is before the 9-hour window.
  if (isEarlyCheckout) {
    const result = await Swal.fire({
      title: "Request Early Logout",
      text: "You have not completed your 9-hour attendance window. Please provide a reason.",
      input: "textarea",
      inputPlaceholder: "Enter your reason for early Logout...",
      inputAttributes: {
        "aria-label": "Reason for early Logout"
      },
      showCloseButton: true,
closeButtonHtml: '<span aria-hidden="true">&times;</span>',
showCancelButton: true,

confirmButtonText: "Confirm Early Logout",
cancelButtonText: "Continue Working",

buttonsStyling: false,

customClass: {
  popup: "nivsee-early-checkout-popup",
  title: "nivsee-early-checkout-title",
  htmlContainer: "nivsee-early-checkout-content",
  input: "nivsee-early-checkout-input",
  actions: "nivsee-early-checkout-actions",
  confirmButton: "nivsee-early-checkout-confirm",
  cancelButton: "nivsee-early-checkout-cancel",
  closeButton: "nivsee-early-checkout-close",
},

showClass: {
  popup: "nivsee-swal-show",
},

hideClass: {
  popup: "nivsee-swal-hide",
},
      showCancelButton: true,
      confirmButtonText: "Confirm Early Checkout",
      cancelButtonText: "Continue Working",
      confirmButtonColor: "#0EA5E9",
      background: "#08202F",
      color: "#E8F5FA",
      inputValidator: (value) => {
        if (!value || !value.trim()) {
          return "Please enter a reason before Logout.";
        }

        if (value.trim().length < 5) {
          return "Please enter a little more detail.";
        }

        return null;
      }
    });

    if (!result.isConfirmed) return;

    earlyCheckoutReason = result.value.trim();
  }

  try {
    // Backend closes any active break and saves checkout details.
    await updateToday({
      checkOut: ts,
      earlyCheckoutReason
    });

    await Swal.fire({
      icon: "success",
      title: isEarlyCheckout
        ? "Early Logout Completed"
        : "You Logout Successfully",
      text: isEarlyCheckout
        ? "Your early Logout reason has been saved."
        : "Your 9-hour attendance window is complete.",
      confirmButtonColor: "#0EA5E9",
      background: "#08202F",
      color: "#E8F5FA"
    });

  } catch (error) {
    console.error("Check-out error:", error);

    showToast(
      "warn",
      error.message || "Unable to save log-out. Please try again."
    );
  }
};

const handleLogout = () => {
  // Disconnect the employee notification socket
  disconnectNotificationSocket();

  // Clear employee authentication data
  localStorage.removeItem("nivsee_employee_token");
  localStorage.removeItem("nivsee_employee_session");
  localStorage.removeItem("nivsee_employee_id");

  // Redirect and reload the application
  window.location.replace("/login/employee");
};
  const onField = (e) => {
    setReport((p) => ({ ...p, [e.target.name]: e.target.value }));
    if (errors[e.target.name]) setErrors((p) => ({ ...p, [e.target.name]: undefined }));
  };

  if (!session || session.role !== "employee") return null;

  const history = records
    .filter((r) => r.employeeId === employeeId)
    .sort((a, b) => b.checkIn - a.checkIn);

  const statusClass = status.toLowerCase().replace(/\s+/g, "-");
  const statusIcon = {
    "Not Checked In": <Clock size={16} />,
    Working: <Play size={16} />,
    "On Break": <Coffee size={16} />,
    "Checked Out": <CheckCircle2 size={16} />,
  }[status];

const ringR = 92;


  return (
    <section className="emp-dashboard">
      <div className="emp-layout">
        <aside className="emp-sidebar">
          <div className="emp-brand">
            <div className="emp-brand-mark">N</div>
            <div>
              <h4>NIVSEE CRM</h4>
              <span>EMPLOYEE PORTAL</span>
            </div>
          </div>

          <nav className="emp-navigation" aria-label="Employee dashboard navigation">
          {menuItems.map((item) => (
  <button
    key={item.name}
    onClick={() => setActiveModule(item.name)}
    className={`sidebar-menu-item ${
  activeModule === item.name ? "active" : ""
}`}
  >
    <i className={`bi ${item.icon}`}></i>

    <span>{item.name}</span>

    {item.name === "Notifications" &&
      notificationUnreadCount > 0 && (
        <span className="notification-sidebar-badge">
          {notificationUnreadCount > 99
            ? "99+"
            : notificationUnreadCount}
        </span>
      )}
  </button>
))}
          </nav>
  
  <button
    type="button"
    className="emp-topbar-logout mt-5"
    onClick={handleLogout}
  >
    <LogOut size={18} />
    Exit
  </button>

          <div className="emp-sidebar-footer">
            <span className="emp-sidebar-dot" />
            Employee Workspace
          </div>
        </aside>

        <main className="emp-main">
          <motion.div
            className="emp-topbar"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <div>
              <span className="emp-eyebrow">EMPLOYEE PORTAL</span>
              <h1>{activeModule}</h1>
              <p>{formatDate(today)}</p>
            </div>
            <div className="emp-topbar-right">
  <span className={`emp-status ${statusClass}`}>
    <span className="emp-dot" />
    {statusIcon}
    {status}
  </span>

  <button
    type="button"
    className="emp-topbar-logout"
    onClick={handleLogout}
  >
    <LogOut size={16} />
   Exit
  </button>
</div>
          </motion.div>

          {activeModule === "Dashboard" && (
            <motion.div
              className="emp-module-content"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
            >
              <div className="emp-welcome-card">
                <div>
                  <span className="emp-eyebrow">YOUR WORKSPACE</span>
                  <h2>Welcome, {employeeProfile?.name || session.name || "Employee"}!</h2>
                  <p>Here's your attendance and work summary for today.</p>
                </div>
                <div className="emp-welcome-icon"><UserRound size={34} /></div>
              </div>

              <div className="row g-4 mt-1">
                <div className="col-md-6 col-xl-4">
                  <div className="emp-overview-card">
                    <span className="emp-overview-icon"><Clock size={20} /></span>
                    <small>Today's Status</small>
                    <strong>{status}</strong>
                    <button type="button" onClick={() => setActiveModule("Attendance")}>
                      View attendance <i className="bi bi-arrow-right" />
                    </button>
                  </div>
                </div>
                <div className="col-md-6 col-xl-4">
                  <div className="emp-overview-card">
                    <span className="emp-overview-icon"><Timer size={20} /></span>
                    <small>Working Time</small>
                     <strong>{formatDuration(workingDuration)}</strong>
                    <span className="emp-overview-caption">of 08:00:00 work target</span>
                    <button type="button" onClick={() => setActiveModule("Attendance")}>
                      Open timer <i className="bi bi-arrow-right" />
                    </button>
                  </div>
                </div>
                <div className="col-md-6 col-xl-4">
                  <div className="emp-overview-card">
                    <span className="emp-overview-icon"><ClipboardList size={20} /></span>
                    <small>Daily Work Report</small>
<strong> {workUpdateLoading ? "Loading..."
    : workUpdateSubmitted
    ? "Submitted"
    : "Pending"}
</strong>                    
<span className="emp-overview-caption">
  Nine hourly work updates
</span>                    <button type="button" onClick={() => setActiveModule("Work Updates")}>
                      {reportSubmitted ? "View report" : "Add work update"} <i className="bi bi-arrow-right" />
                    </button>
                  </div>
                </div>
              </div>

<div className="emp-card emp-quick-card mt-4">
  <h5 className="emp-card-title">
    <BadgeCheck size={19} /> Quick Actions
  </h5>

  <div className="emp-quick-actions">

    <button
      type="button"
      onClick={() => setActiveModule("Attendance")}
    >
      <Timer size={18} />
      Attendance
    </button>

    <button
      type="button"
      onClick={() => setActiveModule("My Profile")}
    >
      <UserRound size={18} />
      My Profile
    </button>

    <button
      type="button"
      onClick={() => setActiveModule("Tasks & Projects")}
    >
      <ClipboardList size={18} />
      Tasks & Projects
    </button>

    <button
      type="button"
      onClick={() => setActiveModule("Leave Management")}
    >
      <CalendarDays size={18} />
      Leave Management
    </button>

    <button
      type="button"
      onClick={() => setActiveModule("Work Updates")}
    >
      <ClipboardList size={18} />
      Work Updates
    </button>

  </div>
</div>

            </motion.div>
          )}


{activeModule === "Notifications" && (
  <EmployeeNotifications
    onUnreadCountChange={setNotificationUnreadCount}
  />
)}

          {activeModule === "Attendance" && (
            <motion.div
              className="emp-module-content"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
            >
              {attendanceLoading && (
                <div className="emp-loading">Loading attendance records...</div>
              )}
             
<div className="row g-4">

  {/* Timer Card - First Column */}
  <div className="col-lg-6">
    <motion.div
      className="emp-card emp-timer-card h-100"
      initial={{ opacity: 0, y: 25 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1 }}
    >
      <h5 className="emp-card-title">
        <Timer size={18} /> Working Timer (8 hrs work + 1 hr break)
      </h5>

  <div className="emp-ring">
  <svg viewBox="0 0 220 220">
    {/* Red base: all unelapsed time in the 9-hour shift */}
    <circle
      cx="110"
      cy="110"
      r={ringR}
      pathLength="100"
      fill="none"
      stroke="#EF4444"
      strokeWidth="11"
      transform="rotate(-90 110 110)"
    />

    {/* Chronological work (green) and break (yellow) intervals */}
    {ringSegments.map((segment, index) => (
      <circle
        key={`${segment.type}-${index}`}
        cx="110"
        cy="110"
        r={ringR}
        pathLength="100"
        fill="none"
        stroke={segment.type === "break" ? "#FACC15" : "#22C55E"}
        strokeWidth="11"
        strokeLinecap="round"
        strokeDasharray={`${segment.percent} ${100 - segment.percent}`}
        strokeDashoffset={-segment.offset}
        transform="rotate(-90 110 110)"
        style={{
          transition: "stroke-dasharray 1s linear, stroke-dashoffset 1s linear",
        }}
      />
    ))}
  </svg>

  <div className="emp-ring-text">
    <small>{openBreak ? "On Break" : "Working Time"}</small>

    <strong>{formatDuration(workingDuration)}</strong>

    <span>{Math.floor(workingProgress)}% of 8 hrs</span>
  </div>
</div>

      <div className="emp-time-grid">
        <div className="emp-time-box">
          <Hourglass size={18} />
          <small>Remaining</small>
          <strong>{formatDuration(remaining)}</strong>
        </div>

        <div className="emp-time-box">
          <Coffee size={18} />
          <small>Break Time</small>
          <strong>{formatDuration(totalBreak)}</strong>
        </div>
      </div>

      {overtime > 0 && (
        <div className="emp-note ok">
          <CheckCircle2 size={16} />
          9-hour target completed (+{formatDuration(overtime)} extra)
        </div>
      )}

      {/* Actions */}
      <div className="emp-actions">
   <button
  type="button"
  className="emp-btn in"
  onClick={handleCheckIn}
  disabled={!canCheckIn}
>
  <LogIn size={18} /> Login
</button>
        <button
          type="button"
          className="emp-btn brk"
          onClick={handleBreak}
          disabled={!checkedIn || checkedOut}
        >
          {openBreak ? (
            <>
              <Play size={18} /> End Break
            </>
          ) : (
            <>
              <Coffee size={18} /> Take Break
            </>
          )}
        </button>

       <button
  type="button"
  className="emp-btn out"
  onClick={handleCheckOut}
  disabled={!checkedIn || checkedOut || !hasValidCheckIn}
>
  <LogOut size={18} />  Logout
</button>
      </div>

      {/* {checkedIn && !checkedOut && !reportSubmitted && (
        <div className="emp-note warn">
          <Lock size={16} />
          Check Out unlocks after you submit today's work report.
        </div>
      )} */}

      {checkedIn && checkedOut && (
        <div className="emp-note ok">
          <CheckCircle2 size={16} />
          You have Logged out for today. See you tomorrow!
        </div>
      )}
    </motion.div>
  </div>

  {/* Today's Attendance - Second Column */}
  <div className="col-lg-6">
    <motion.div
      className="emp-card h-70"
      initial={{ opacity: 0, y: 25 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.2 }}
    >
      <h5 className="emp-card-title">
        <Clock size={18} /> Today's Attendance
      </h5>

      <ul className="emp-summary">
        <li>
          <span>Status</span>
          <b className={`pill ${statusClass}`}>{status}</b>
        </li>

        <li>
          <span>Login Time</span>
          <b>
            {todayRecord?.checkInTime ||
              (typeof todayRecord?.checkIn === "number"
                ? formatTime(todayRecord.checkIn)
                : todayRecord?.checkIn || "--")}
          </b>
        </li>

        <li>
          <span>Logout Time</span>
          <b>
            {todayRecord?.checkOutTime ||
              (typeof todayRecord?.checkOut === "number"
                ? formatTime(todayRecord.checkOut)
                : todayRecord?.checkOut || "--")}
          </b>
        </li>

        <li>
          <span>Expected Logout (9 hrs)</span>
          <b>{formatTime(expectedOut)}</b>
        </li>

        <li>
          <span>Work Report</span>
          <b
            className={`pill ${
              reportSubmitted ? "working" : "not-checked-in"
            }`}
          >
            {reportSubmitted ? "Submitted" : "Pending"}
          </b>
        </li>
      </ul>
    </motion.div>
  </div>

       


{/* Attendance History - MRT Table */}
<div className="col-12">
  <motion.div
    className="emp-card emp-history-card"
    initial={{ opacity: 0, y: 25 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay: 0.25 }}
  >
    <h5 className="emp-card-title">
      <History size={18} /> Attendance History
    </h5>

    {history.length === 0 ? (
      <div className="emp-empty small">
        <p>No attendance records yet.</p>
      </div>
    ) : (
      <div className="emp-attendance-mrt">
        <MaterialReactTable
          columns={[
            {
              accessorFn: (row) => formatDate(row.date),
              id: "date",
              header: "Date",
              size: 180,
            },
            {
              accessorFn: (row) =>
                row.checkInTime ||
                (typeof row.checkIn === "number"
                  ? formatTime(row.checkIn)
                  : row.checkIn || "--"),
              id: "checkIn",
              header: "Check-In",
            },
            {
              accessorFn: (row) =>
                row.checkOutTime ||
                (typeof row.checkOut === "number"
                  ? formatTime(row.checkOut)
                  : row.checkOut || "--"),
              id: "checkOut",
              header: "Check-Out",
            },

{
  accessorFn: (row) => {
    if (row.checkoutType === "early_checkout") {
      return "Early Checkout";
    }

    if (row.checkoutType === "normal") {
      return "Normal";
    }

    return row.checkOut ? "Normal" : "--";
  },
  id: "checkoutType",
  header: "Checkout Type",
},
{
  accessorFn: (row) =>
    row.checkoutType === "early_checkout"
      ? row.earlyCheckoutReason || "Reason not provided"
      : "--",
  id: "earlyCheckoutReason",
  header: "Early Checkout Reason",
  size: 250,
},

 {
  accessorFn: (row) => {
    const endTime =
      row.checkOut || (row.date === today ? now : row.checkIn);

    const totalAttendance = Math.max(
      0,
      Number(endTime) - Number(row.checkIn)
    );

    const totalBreak = breakMs(row, Number(endTime));

    const workingHours = Math.max(
      0,
      totalAttendance - totalBreak
    );

    return formatDuration(workingHours);
  },
  id: "worked",
  header: "Working Hours",
},
            {
              accessorFn: (row) => {
                const isToday = row.date === today;

                return row.checkOut
                  ? "Checked Out"
                  : isToday
                  ? status
                  : "Missed Check-Out";
              },
              id: "status",
              header: "Status",
              Cell: ({ cell }) => {
                const value = cell.getValue();

                const className = value
                  .toLowerCase()
                  .replace(/\s+/g, "-");

                return (
                  <span className={`emp-mrt-status ${className}`}>
                    {value}
                  </span>
                );
              },
            },
            {
              accessorFn: (row) =>
                row.reportSubmitted ? "Submitted" : "Pending",
              id: "report",
              header: "Work Report",
              Cell: ({ cell }) => {
                const submitted = cell.getValue() === "Submitted";

                return (
                  <span
                    className={`emp-mrt-status ${
                      submitted ? "submitted" : "pending"
                    }`}
                  >
                    {cell.getValue()}
                  </span>
                );
              },
            },
          ]}
          data={history}
          enableColumnFilters
          enableGlobalFilter
          enableSorting
          enablePagination
          enableDensityToggle={false}
          enableFullScreenToggle={false}
          initialState={{
            density: "comfortable",
            pagination: {
              pageIndex: 0,
              pageSize: 5,
            },
          }}
          muiTablePaperProps={{
            elevation: 0,
            sx: {
              backgroundColor: "transparent",
              color: "#E8F5FA",
              border: "1px solid #59F2FE26",
              borderRadius: "14px",
              overflow: "hidden",
            },
          }}
          muiTableContainerProps={{
            sx: {
              backgroundColor: "#08202F",
              maxWidth: "100%",
              overflowX: "auto",
            },
          }}
          muiTableHeadCellProps={{
            sx: {
              backgroundColor: "#0C3045",
              color: "#59F2FE",
              fontSize: "12px",
              fontWeight: 700,
              borderBottom: "1px solid #59F2FE33",
              whiteSpace: "nowrap",
            },
          }}
          muiTableBodyCellProps={{
            sx: {
              backgroundColor: "#08202F",
              color: "#E8F5FA",
              fontSize: "13px",
              borderBottom: "1px solid #ffffff12",
              whiteSpace: "nowrap",
            },
          }}
          muiTableBodyRowProps={{
            sx: {
              "&:hover td": {
                backgroundColor: "#10384A",
              },
            },
          }}
          muiTopToolbarProps={{
            sx: {
              backgroundColor: "#0C3045",
              color: "#E8F5FA",
              "& .MuiSvgIcon-root": {
                color: "#59F2FE",
              },
            },
          }}
          muiBottomToolbarProps={{
            sx: {
              backgroundColor: "#0C3045",
              color: "#B7CAD5",
              "& .MuiSvgIcon-root": {
                color: "#59F2FE",
              },
            },
          }}
          muiSearchTextFieldProps={{
            placeholder: "Search attendance...",
            size: "small",
            variant: "outlined",
            sx: {
              "& .MuiOutlinedInput-root": {
                color: "#FFFFFF",
                backgroundColor: "#071B2B",
                "& fieldset": {
                  borderColor: "#59F2FE35",
                },
                "&:hover fieldset": {
                  borderColor: "#59F2FE",
                },
                "&.Mui-focused fieldset": {
                  borderColor: "#59F2FE",
                },
              },
            },
          }}
        />
      </div>
    )}
  </motion.div>
</div>



</div>

            </motion.div>
          )}

       
{activeModule === "Work Updates" && (
  <motion.div
    className="emp-module-content"
    initial={{ opacity: 0, y: 14 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.35 }}
  >
    {/* New hourly Work Updates module */}
    <EmployeeWorkUpdates
  report={workUpdateReport}
  loading={workUpdateLoading}
  checkedIn={checkedIn}
  checkedOut={checkedOut}
  onSubmitted={(savedReport) => {
    setWorkUpdateReport(savedReport);
    showToast("ok", "Work Updates submitted. Check In is now available.");
  }}
/>


  </motion.div>
)}


{activeModule === "My Profile" && (
  <motion.div
    className="emp-module-content"
    initial={{ opacity: 0, y: 14 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.35 }}
  >
    {profileLoading ? (
      <div className="emp-card emp-loading">
        Loading employee profile...
      </div>
    ) : employeeProfile ? (
      <>
        {/* Profile Banner */}
        <div className="profile-hero">
          <div className="profile-hero-bg" />

          <div className="profile-hero-content">
            <div className="profile-avatar">
              {employeeProfile.photoPath ? (
                <img
                  src={`${import.meta.env.VITE_API_URL}/${String(
                    employeeProfile.photoPath
                  ).replace(/^\/+/, "")}`}
                  alt={employeeProfile.name}
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              ) : (
                <span>
                  {employeeProfile.name?.charAt(0)?.toUpperCase() || "E"}
                </span>
              )}
            </div>

            <div className="profile-hero-info">
              <span className="profile-label">EMPLOYEE PROFILE</span>
              <h2>{employeeProfile.name || "--"}</h2>

              <p>
                {employeeProfile.designation || "Employee"}
                {employeeProfile.department &&
                  ` • ${employeeProfile.department}`}
              </p>

              <div className="profile-hero-tags">
                <span>
                  <i className="bi bi-person-badge" />
                  {employeeProfile.employeeCode || "--"}
                </span>

                <span className="profile-active-tag">
                  <i className="bi bi-circle-fill" />
                  {employeeProfile.status || "Active"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Contact Summary */}
        <div className="profile-summary-grid">
          <div className="profile-summary-card">
            <div className="profile-summary-icon">
              <i className="bi bi-envelope" />
            </div>
            <div>
              <span>Email Address</span>
              <strong>{employeeProfile.email || "--"}</strong>
            </div>
          </div>

          <div className="profile-summary-card">
            <div className="profile-summary-icon">
              <i className="bi bi-telephone" />
            </div>
            <div>
              <span>Phone Number</span>
              <strong>{employeeProfile.phone || "--"}</strong>
            </div>
          </div>
        </div>

        {/* Personal Details */}
        <div className="emp-card profile-details-card">
          <div className="profile-section-heading">
            <div className="profile-section-icon">
              <i className="bi bi-person-vcard" />
            </div>
            <div>
              <h5>Personal Information</h5>
              <p>Your personal and contact details</p>
            </div>
          </div>

          <div className="profile-details-grid">
            <div className="profile-detail">
              <span>Full Name</span>
              <strong>{employeeProfile.name || "--"}</strong>
            </div>

            <div className="profile-detail">
              <span>Employee Code</span>
              <strong>{employeeProfile.employeeCode || "--"}</strong>
            </div>

            <div className="profile-detail">
              <span>Email Address</span>
              <strong>{employeeProfile.email || "--"}</strong>
            </div>

            <div className="profile-detail">
              <span>Phone Number</span>
              <strong>{employeeProfile.phone || "--"}</strong>
            </div>
<div className="profile-detail">
  <span>Date of Birth</span>
  <strong>{formatDateOnly(employeeProfile.dateOfBirth)}</strong>
</div>

            <div className="profile-detail">
              <span>Gender</span>
              <strong>{employeeProfile.gender || "--"}</strong>
            </div>

            <div className="profile-detail">
              <span>Blood Group</span>
              <strong>{employeeProfile.bloodGroup || "--"}</strong>
            </div>

            <div className="profile-detail">
              <span>Emergency Contact</span>
              <strong>{employeeProfile.emergencyContact || "--"}</strong>
            </div>

            <div className="profile-detail profile-address">
              <span>Residential Address</span>
              <strong>{employeeProfile.address || "--"}</strong>
            </div>
          </div>
        </div>

        {/* Employment Details */}
        <div className="emp-card profile-details-card">
          <div className="profile-section-heading">
            <div className="profile-section-icon">
              <i className="bi bi-briefcase" />
            </div>
            <div>
              <h5>Employment Information</h5>
              <p>Your professional and organization details</p>
            </div>
          </div>

          <div className="profile-details-grid">
            <div className="profile-detail">
              <span>Department</span>
              <strong>{employeeProfile.department || "--"}</strong>
            </div>

            <div className="profile-detail">
              <span>Designation</span>
              <strong>{employeeProfile.designation || "--"}</strong>
            </div>

            <div className="profile-detail">
              <span>Joining Date</span>
              <strong>{employeeProfile.joiningDate
                ? String(employeeProfile.joiningDate).slice(0, 10)
                : "--"}</strong>
            </div>

            <div className="profile-detail">
              <span>Account Status</span>
              <strong className="profile-status-text">
                {employeeProfile.status || "--"}
              </strong>
            </div>
          </div>
        </div>
      </>
    ) : (
      <div className="emp-card emp-empty">
        <i className="bi bi-person-exclamation" />
        <p>Unable to load your employee profile.</p>
      </div>
    )}
  </motion.div>
)}

          {activeModule === "Leave Management" && (
          <EmployeeLeave
          employeeRecordId={session?.employeeId}
          employeeId={
          employeeProfile?.employeeDetails?.employeeId ||
          employeeProfile?.employeeId ||
          session?.employeeCode ||
          employeeProfile?.id
          }
         employeeName={employeeProfile?.name || session?.name}
        />
        )}

        {/* Employee Tasks Module */}
{activeModule === "Tasks & Projects" && (
  <EmployeeTasks
    employeeId={employeeId}
    checkedOut={checkedOut}
    checkedIn={checkedIn}
  />
)}

          {/* {activeModule === "Leave Management" && (
            <div className="emp-card emp-placeholder">
              <span className="emp-placeholder-icon"><CalendarDays size={30} /></span>
              <h3>Leave Management</h3>
              <p>Leave balances, applications and approval status will appear here when the leave management API is added.</p>
              <span className="emp-coming-soon">Module setup pending</span>
            </div>
          )} */}

         
{activeModule === "Change Password" && (
    <motion.div
        className="emp-module-content"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
    >
        <div className="emp-card change-password-card">

            <div className="change-password-heading">
                <div className="change-password-icon">
                    <Lock size={25} />
                </div>

                <div>
                    <h4>Change Password</h4>
                    <p>
                        Update your account password securely.
                    </p>
                </div>
            </div>

            <form onSubmit={handleChangePassword}>

                {/* Current Password */}
                <div className="change-password-field">
                    <label htmlFor="currentPassword">
                        Current Password
                    </label>

                    <input
                        id="currentPassword"
                        type={showPasswords ? "text" : "password"}
                        name="currentPassword"
                        value={passwordForm.currentPassword}
                        onChange={handlePasswordFieldChange}
                        placeholder="Enter current password"
                        autoComplete="current-password"
                        required
                        disabled={passwordLoading}
                    />
                </div>

                {/* New Password */}
                <div className="change-password-field">
                    <label htmlFor="newPassword">
                        New Password
                    </label>

                    <input
                        id="newPassword"
                        type={showPasswords ? "text" : "password"}
                        name="newPassword"
                        value={passwordForm.newPassword}
                        onChange={handlePasswordFieldChange}
                        placeholder="Enter new password"
                        autoComplete="new-password"
                        minLength={8}
                        required
                        disabled={passwordLoading}
                    />
                </div>

                {/* Confirm Password */}
                <div className="change-password-field">
                    <label htmlFor="confirmPassword">
                        Confirm New Password
                    </label>

                    <input
                        id="confirmPassword"
                        type={showPasswords ? "text" : "password"}
                        name="confirmPassword"
                        value={passwordForm.confirmPassword}
                        onChange={handlePasswordFieldChange}
                        placeholder="Confirm new password"
                        autoComplete="new-password"
                        minLength={8}
                        required
                        disabled={passwordLoading}
                    />
                </div>

                {/* Show Password */}
                <div className="change-password-show">
                    <input
                        id="showPasswords"
                        type="checkbox"
                        checked={showPasswords}
                        onChange={(e) =>
                            setShowPasswords(e.target.checked)
                        }
                    />

                    <label htmlFor="showPasswords">
                        Show passwords
                    </label>
                </div>

                <div className="change-password-info">
                    <Lock size={16} />

                    <span>
                        Your new password must contain at least
                        8 characters.
                    </span>
                </div>

                <button
                    type="submit"
                    className="change-password-submit"
                    disabled={passwordLoading}
                >
                    {passwordLoading ? (
                        <>
                            <span className="spinner-border spinner-border-sm" />
                            Updating Password...
                        </>
                    ) : (
                        <>
                            <Lock size={17} />
                            Update Password
                        </>
                    )}
                </button>

            </form>
        </div>
    </motion.div>
)}

        </main>
      </div>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            className={`emp-toast ${toast.type}`}
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
          >
            {toast.type === "ok" ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
