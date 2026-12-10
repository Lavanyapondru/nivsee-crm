
import { useCallback, useEffect, useMemo, useState } from "react";
import { MaterialReactTable } from "material-react-table";
import { api } from "../services/api";
import { Link } from "react-router-dom";
import {
  RefreshCw,
  CalendarDays,
  FileText,
  Users,
  CheckCircle2,
  Eye,
  X,
  Image as ImageIcon,
  Search,
} from "lucide-react";
// import "./AdminDashboard.css";

const API_URL = import.meta.env.VITE_API_URL;

const getLocalDateKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const formatDate = (value) => {
  if (!value) return "--";

  const dateString = String(value).slice(0, 10);
  const [year, month, day] = dateString.split("-");

  if (!year || !month || !day) return dateString;

  return `${day}-${month}-${year}`;
};

const formatTime = (value) => {
  if (!value) return "--";

  const [hours, minutes] = String(value).split(":");
  const hour = Number(hours);

  if (Number.isNaN(hour)) return value;

  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;

  return `${displayHour}:${minutes} ${period}`;
};

const formatSubmittedAt = (value) => {
  if (!value) return "--";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "--";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getScreenshotUrl = (path) => {
  if (!path) return "";

  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  return `${API_URL}${path.startsWith("/") ? "" : "/"}${path}`;
};

function AdminDailyWorkReports() {
const today = getLocalDateKey();

const [reports, setReports] = useState([]);

const [employees, setEmployees] = useState([]);
const [attendanceRecords, setAttendanceRecords] = useState([]);

const [totalEmployees, setTotalEmployees] = useState(0);
const [workingEmployeeIds, setWorkingEmployeeIds] = useState([]);

const [loading, setLoading] = useState(true);
const [refreshing, setRefreshing] = useState(false);
const [error, setError] = useState("");

const [historyFromDate, setHistoryFromDate] = useState("");
const [historyToDate, setHistoryToDate] = useState("");
const [employeeSearch, setEmployeeSearch] = useState("");

const [selectedReport, setSelectedReport] = useState(null);

const loadReports = useCallback(async (showRefresh = false) => {
  try {
    if (showRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    const [employeeData, attendanceData, reportResponse] =
      await Promise.all([
        api.getAllEmployees(),
        api.getAllAttendance(),
        api.getAllWorkUpdates(),
      ]);

      console.log("EMPLOYEE API RESPONSE:", employeeData);
console.log("FIRST EMPLOYEE OBJECT:", employeeData?.[0]);

console.log("ATTENDANCE EMPLOYEE ID:", attendanceData?.[0]?.employeeId);
console.log("EMPLOYEE DATABASE ID:", employeeData?.[0]?.id);

   
setEmployees(Array.isArray(employeeData) ? employeeData : []);

setAttendanceRecords(
  Array.isArray(attendanceData) ? attendanceData : []
);

setTotalEmployees(
  Array.isArray(employeeData) ? employeeData.length : 0
);


    const attendance = Array.isArray(attendanceData)
      ? attendanceData
      : [];

    // Employees who checked in today
    const workingIds = [
      ...new Set(
        attendance
          .filter((record) => {
            const attendanceDate = String(
              record.date ||
              record.attendance_date ||
              record.attendanceDate ||
              ""
            ).slice(0, 10);

            const checkIn =
              record.checkIn ||
              record.check_in ||
              record.check_in_time;

            return attendanceDate === today && Boolean(checkIn);
          })
          .map((record) =>
            String(
              record.employee_id ||
              record.employeeId ||
              record.employeeRecordId ||
              ""
            )
          )
          .filter(Boolean)
      ),
    ];

    setWorkingEmployeeIds(workingIds);

   const reportData = Array.isArray(reportResponse.data)
  ? reportResponse.data
  : [];

setReports(reportData);
 } catch (err) {
  console.error("Admin Work Updates Error:", err);

  setError(err.message || "Unable to load work updates.");

  setReports([]);
  setWorkingEmployeeIds([]);
  setEmployees([]);
  setAttendanceRecords([]);
}finally {
    setLoading(false);
    setRefreshing(false);
  }
}, [today]);


  useEffect(() => {
    loadReports();
  }, [loadReports]);




const buildWorkRows = (dateFilter) => {
  const attendanceRows = attendanceRecords
    .filter((record) => {
      const attendanceDate = String(
        record.date ||
        record.attendance_date ||
        record.attendanceDate ||
        ""
      ).slice(0, 10);

      const checkIn =
        record.checkIn ||
        record.check_in ||
        record.check_in_time;

      return dateFilter(attendanceDate) && Boolean(checkIn);
    })
    .map((record) => {
      const employeeId = String(
        record.employeeId ||
        record.employee_id ||
        record.employeeRecordId ||
        ""
      );

      const attendanceDate = String(
        record.date ||
        record.attendance_date ||
        record.attendanceDate ||
        ""
      ).slice(0, 10);

      const matchedReport = reports.find((report) => {
        const reportEmployeeId = String(
          report.employee_id || report.employeeId || ""
        );

        const reportDate = String(report.report_date || "").slice(0, 10);

        return (
          reportEmployeeId === employeeId &&
          reportDate === attendanceDate
        );
      });

    const employee = employees.find(
  (item) => String(item.id) === employeeId
);

      return {
        ...(matchedReport || {}),
        employee_id: employeeId,
        employeeName:
          matchedReport?.employeeName ||
          record.employeeName ||
          employee?.name ||
          "Unknown Employee",
        employeeCode:
          matchedReport?.employeeCode ||
          record.employeeCode ||
          employee?.employeeCode ||
          employee?.employee_code ||
          "-",
        employeeEmail:
          matchedReport?.employeeEmail ||
          employee?.email ||
          "-",
        department:
          matchedReport?.department ||
          record.department ||
          employee?.department ||
          "-",
        designation:
          matchedReport?.designation ||
          record.designation ||
          employee?.designation ||
          "-",
        report_date: attendanceDate,
        entries: matchedReport?.entries || [],
        status: matchedReport ? "Submitted" : "Pending",
        isPending: !matchedReport,
      };
    });

  // Keep existing submitted reports even if an attendance
  // record is not available for that employee/date.
  const attendanceKeys = new Set(
    attendanceRows.map(
      (row) => `${row.employee_id}_${row.report_date}`
    )
  );

  const unmatchedSubmittedReports = reports
    .filter((report) => {
      const reportDate = String(report.report_date || "").slice(0, 10);
      const employeeId = String(
        report.employee_id || report.employeeId || ""
      );

      return (
        dateFilter(reportDate) &&
        !attendanceKeys.has(`${employeeId}_${reportDate}`)
      );
    })
    .map((report) => ({
      ...report,
      status: "Submitted",
      isPending: false,
    }));

  return [...attendanceRows, ...unmatchedSubmittedReports];
};

console.log("FIRST EMPLOYEE:", employees?.[0]);

console.log(
  "ALL EMPLOYEE IDs:",
  employees?.map((emp) => ({
    id: emp.id,
    name: emp.name,
    employeeCode: emp.employeeCode
  }))
);

console.log(
  "ALL ATTENDANCE IDs:",
  attendanceRecords?.map((att) => ({
    employeeId: att.employeeId,
    employeeCode: att.employeeCode,
    employeeName: att.employeeName,
    date: att.date
  }))
);

const todayReports = useMemo(() => {
  return buildWorkRows((date) => date === today);
}, [attendanceRecords, reports, employees, today]);

const previousReports = useMemo(() => {
  return buildWorkRows((date) => {
    if (!date || date >= today) return false;

    if (historyFromDate && date < historyFromDate) {
      return false;
    }

    if (historyToDate && date > historyToDate) {
      return false;
    }

    return true;
  });
}, [
  attendanceRecords,
  reports,
  employees,
  today,
  historyFromDate,
  historyToDate,
]);

// ADD CONSOLE LOGS HERE
console.log("Today's Work Rows:", todayReports);
console.log("Previous Work Rows:", previousReports);

console.log(
  "Today's Pending Rows:",
  todayReports.filter((row) => row.isPending)
);

console.log(
  "Previous Pending Rows:",
  previousReports.filter((row) => row.isPending)
);


const searchedTodayReports = useMemo(() => {
  const search = employeeSearch.trim().toLowerCase();

  if (!search) return todayReports;

  return todayReports.filter((report) =>
    [
      report.employeeName,
      report.employeeCode,
      report.employeeEmail,
      report.department,
      report.designation,
    ].some((value) =>
      String(value || "").toLowerCase().includes(search)
    )
  );
}, [todayReports, employeeSearch]);

const searchedPreviousReports = useMemo(() => {
  const search = employeeSearch.trim().toLowerCase();

  if (!search) return previousReports;

  return previousReports.filter((report) =>
    [
      report.employeeName,
      report.employeeCode,
      report.employeeEmail,
      report.department,
      report.designation,
    ].some((value) =>
      String(value || "").toLowerCase().includes(search)
    )
  );
}, [previousReports, employeeSearch]);

const submittedEmployeeIds = new Set(
  todayReports
    .map((report) => String(report.employee_id))
    .filter(Boolean)
);

const submittedEmployeeCount = submittedEmployeeIds.size;

const workingEmployeeCount = workingEmployeeIds.length;

const pendingEmployeeReports = Math.max(
  workingEmployeeCount - submittedEmployeeCount,
  0
);

const clearHistoryFilters = () => {
  setHistoryFromDate("");
  setHistoryToDate("");
  setEmployeeSearch("");
};

  const uniqueEmployees = new Set(
    reports.map((report) => String(report.employee_id))
  );

  const todayUniqueEmployees = new Set(
    todayReports.map((report) => String(report.employee_id))
  );

  const columns = useMemo(
    () => [
{
  accessorKey: "employeeName",
  header: "Employee",
  size: 230,
Cell: ({ row }) => {
  const employeeId = row.original.employee_id;

  return (
    <div className="work-update-employee-info">
      <Link
        to={`/admin/employees/${employeeId}?tab=Work%20Reports`}
        className="work-update-employee-link"
      >
        <strong>{row.original.employeeName || "--"}</strong>
      </Link>

      <Link
        to={`/admin/employees/${employeeId}?tab=Work%20Reports`}
        className="work-update-employee-code-link"
      >
        {row.original.employeeCode || "--"}
      </Link>
    </div>
  );
},
},
      {
        accessorKey: "department",
        header: "Department",
        size: 140,
        Cell: ({ cell }) => cell.getValue() || "--",
      },
      {
        accessorKey: "designation",
        header: "Designation",
        size: 150,
        Cell: ({ cell }) => cell.getValue() || "--",
      },
      {
        accessorKey: "report_date",
        header: "Report Date",
        size: 120,
        Cell: ({ cell }) => formatDate(cell.getValue()),
      },

{
  accessorKey: "status",
  header: "Report Status",
  size: 130,
  enableSorting: true,
  Cell: ({ row }) => {
    const isPending = row.original.isPending;

    return (
      <span
        className={`work-report-status ${
          isPending ? "pending" : "submitted"
        }`}
      >
        {isPending ? "Pending" : "Submitted"}
      </span>
    );
  },
},

      {
        accessorKey: "submitted_at",
        header: "Submitted At",
        size: 190,
        Cell: ({ cell }) => formatSubmittedAt(cell.getValue()),
      },
      {
        id: "entries",
        header: "Hourly Entries",
        size: 110,
        Cell: ({ row }) => (
          <span className="work-update-entry-count">
            {row.original.entries?.length || 0} / 9
          </span>
        ),
      },
     
{
  id: "action",
  header: "Action",
  size: 150,
  enableSorting: false,
  Cell: ({ row }) => (
    row.original.isPending ? (
      <Link
        to={`/admin/employees/${row.original.employee_id}?tab=Work%20Reports`}
        className="work-update-view-btn"
      >
        Pending Reports
      </Link>
    ) : (
      <button
        type="button"
        className="work-update-view-btn"
        onClick={() => setSelectedReport(row.original)}
      >
        <Eye size={15} />
        View Report
      </button>
    )
  ),
},

    ],
    []
  );

  
const renderReportsTable = (data, emptyMessage) => (
  <MaterialReactTable
    columns={columns}
    data={data}
    enableColumnFilters
    enableGlobalFilter
    enableSorting
    enablePagination
    initialState={{
      pagination: {
        pageIndex: 0,
        pageSize: 10,
      },
      density: "comfortable",
    }}
    muiTablePaperProps={{
      className: "admin-mrt-paper work-update-mrt",
      elevation: 0,
    }}
    muiTopToolbarProps={{
      sx: {
        backgroundColor: "var(--navy-light)",
        color: "var(--white)",
        "& .MuiIconButton-root, & .MuiSvgIcon-root": {
          color: "var(--cyan)",
        },
        "& .MuiInputBase-root": {
          color: "var(--white)",
        },
        "& .MuiFormLabel-root": {
          color: "var(--muted)",
        },
      },
    }}
    muiBottomToolbarProps={{
      sx: {
        backgroundColor: "var(--navy-light)",
        color: "var(--white)",
        "& .MuiIconButton-root, & .MuiSvgIcon-root": {
          color: "var(--cyan)",
        },
        "& .MuiTablePagination-root, & .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows": {
          color: "var(--white)",
        },
        "& .MuiSelect-icon": {
          color: "var(--cyan)",
        },
      },
    }}
    muiTableHeadCellProps={{
      sx: {
        backgroundColor: "var(--navy)",
        color: "var(--cyan)",
        borderBottom: "1px solid var(--teal)",
        fontWeight: 700,
        fontSize: "12px",
        whiteSpace: "nowrap",
      },
    }}
    muiTableBodyCellProps={{
      sx: {
        backgroundColor: "var(--navy-light)",
        color: "var(--white)",
        borderBottom: "1px solid rgba(165, 186, 200, 0.15)",
        fontSize: "13px",
      },
    }}
    muiTableBodyRowProps={{
      sx: {
        transition: "background-color 0.25s ease",
        "&:hover td": {
          backgroundColor: "var(--teal)",
          color: "var(--white)",
        },
      },
    }}
    renderEmptyRowsFallback={() => (
      <div className="work-update-empty">
        <FileText size={32} />
        <h6>{emptyMessage}</h6>
        <p>No employee reports match the selected filters.</p>
      </div>
    )}
  />
);

  const clearFilters = () => {
    setFromDate(today);
    setToDate(today);
    setEmployeeSearch("");
  };

  return (
    <div className="admin-work-updates-module">

      {/* Module heading */}
      <div className="work-update-heading">
        <div>
          <h4>Employee Work Updates</h4>
          <p>
            Review daily employee reports, hourly activities and screenshots.
          </p>
        </div>

        <button
          type="button"
          className="work-update-refresh-btn"
          onClick={() => loadReports(true)}
          disabled={loading || refreshing}
        >
          <RefreshCw
            size={16}
            className={refreshing ? "work-update-spin" : ""}
          />
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* Summary cards */}
<div className="row g-3 mb-4">

  <div className="col-12 col-sm-6 col-xl-3">
    <div className="admin-card work-update-stat-card">
      <div className="work-update-stat-icon">
        <Users size={21} />
      </div>
      <div>
        <p>Total Employees</p>
        <h3>{totalEmployees}</h3>
        <small>Registered employees</small>
      </div>
    </div>
  </div>

  <div className="col-12 col-sm-6 col-xl-3">
    <div className="admin-card work-update-stat-card">
      <div className="work-update-stat-icon">
        <Users size={21} />
      </div>
      <div>
        <p>Total Working Employees</p>
        <h3>{workingEmployeeCount}</h3>
        <small>Employees checked in today</small>
      </div>
    </div>
  </div>

  <div className="col-12 col-sm-6 col-xl-3">
    <div className="admin-card work-update-stat-card">
      <div className="work-update-stat-icon">
        <CheckCircle2 size={21} />
      </div>
      <div>
        <p>Submitted Reports</p>
        <h3>{submittedEmployeeCount}</h3>
        <small>Employees submitted today</small>
      </div>
    </div>
  </div>

  <div className="col-12 col-sm-6 col-xl-3">
    <div className="admin-card work-update-stat-card">
      <div className="work-update-stat-icon">
        <FileText size={21} />
      </div>
      <div>
        <p>Pending Reports</p>
        <h3>{pendingEmployeeReports}</h3>
        <small>Employees yet to submit</small>
      </div>
    </div>
  </div>

</div>
   {/* Today's Work Reports */}
<div className="admin-card work-update-table-card work-update-section-card mb-4">

  <div className="work-update-table-heading">
    <div>
      <h5>Today's Work Reports</h5>
      {/* <p>Employee-wise work reports submitted today</p> */}
    </div>

    <span className="work-update-total-badge">
      {todayReports.length} Reports
    </span>
  </div>

  {loading ? (
    <div className="work-update-loading">
      <div className="spinner-border" role="status" />
      <p>Loading today's work reports...</p>
    </div>
  ) : (
    renderReportsTable(
      searchedTodayReports,
      "No Today's Work Reports Found"
    )
  )}
</div>

{/* Previous Work Reports History */}
<div className="admin-card work-update-table-card work-update-section-card">

  <div className="work-update-history-header">

    {/* Left side: Title and report count */}
    <div className="work-update-history-title">
      <h5>Previous Work Reports History</h5>
      <p>Review previously submitted employee work reports</p>

      <span className="work-update-total-badge">
        {previousReports.length} Total Reports
      </span>
    </div>

    {/* Right side: Date filters */}
    <div className="work-update-history-filters">

      <div className="work-update-history-date">
        <label htmlFor="history-from-date">From</label>
        <input
          id="history-from-date"
          type="date"
          value={historyFromDate}
          max={historyToDate || today}
          onChange={(e) => setHistoryFromDate(e.target.value)}
        />
      </div>

      <div className="work-update-history-date">
        <label htmlFor="history-to-date">To</label>
        <input
          id="history-to-date"
          type="date"
          value={historyToDate}
          min={historyFromDate || undefined}
          max={today}
          onChange={(e) => setHistoryToDate(e.target.value)}
        />
      </div>

      <button
        type="button"
        className="work-update-history-clear"
        onClick={clearHistoryFilters}
      >
        Clear
      </button>

    </div>
  </div>

  {/* Total matching report count */}
  {/* <div className="work-update-history-count">
    Showing <strong>{searchedPreviousReports.length}</strong> of{" "}
    <strong>{previousReports.length}</strong> reports
  </div> */}

  {loading ? (
    <div className="work-update-loading">
      <div className="spinner-border" role="status" />
      <p>Loading previous work reports...</p>
    </div>
  ) : (
    renderReportsTable(
      searchedPreviousReports,
      "No Previous Work Reports Found"
    )
  )}

</div>

      {/* Error */}
      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}



{/* Previous Work Reports History */}
{/* <div className="admin-card work-update-table-card work-update-section-card">

  <div className="work-update-table-heading">
    <div>
      <h5>Previous Work Reports History</h5>
      <p>Review previously submitted employee work reports</p>
    </div>

    <span className="work-update-total-badge">
      {previousReports.length} Total Reports
    </span>
  </div>

  {loading ? (
    <div className="work-update-loading">
      <div className="spinner-border" role="status" />
      <p>Loading previous work reports...</p>
    </div>
  ) : (
    renderReportsTable(
      searchedPreviousReports,
      "No Previous Work Reports Found"
    )
  )}
</div> */}

      {/* Report details modal */}
      {selectedReport && (
        <div
          className="work-update-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedReport(null);
            }
          }}
        >
          <div
            className="work-update-details-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="work-update-details-title"
          >
            <div className="work-update-modal-header">
              <div>
                <h5 id="work-update-details-title">
                  Daily Work Report
                </h5>
                <p>
                  {selectedReport.employeeName || "--"} ·{" "}
                  {selectedReport.employeeCode || "--"}
                </p>
              </div>

              <button
                type="button"
                className="work-update-modal-close"
                onClick={() => setSelectedReport(null)}
                aria-label="Close report details"
              >
                <X size={21} />
              </button>
            </div>

            <div className="work-update-modal-meta">
              <div>
                <small>Report Date</small>
                <strong>{formatDate(selectedReport.report_date)}</strong>
              </div>
              <div>
                <small>Submitted At</small>
                <strong>
                  {formatSubmittedAt(selectedReport.submitted_at)}
                </strong>
              </div>
              <div>
                <small>Department</small>
                <strong>{selectedReport.department || "--"}</strong>
              </div>
              <div>
                <small>Designation</small>
                <strong>{selectedReport.designation || "--"}</strong>
              </div>
            </div>

            <div className="work-update-hourly-list">
              <h6>Hourly Work Details</h6>

              {Array.from({ length: 9 }, (_, index) => {
                const entry = (selectedReport.entries || []).find(
                  (item) => Number(item.start_time?.slice(0, 2)) === index + 10
                );

                const screenshotUrl = entry?.screenshot
                  ? getScreenshotUrl(entry.screenshot)
                  : "";


                return (
                  <div
                    className="work-update-hour-row"
                    key={entry?.id || index}
                  >
                    <div className="work-update-hour-time">
                      <span>{formatTime(entry?.start_time)}</span>
                      <small>
                        {entry?.end_time
                          ? `to ${formatTime(entry.end_time)}`
                          : "Hourly slot"}
                      </small>
                    </div>

                    <div className="work-update-hour-description">
                      {entry?.description || "No description available."}
                    </div>

                    <div className="work-update-hour-screenshot">
                      {screenshotUrl ? (
                      <button
  type="button"
  className="work-update-screenshot-btn"
  onClick={() =>
    window.open(
      screenshotUrl,
      "_blank",
      "noopener,noreferrer"
    )
  }
>
  <ImageIcon size={15} />
  View Screenshot
</button>
                      ) : (
                        <span className="work-update-no-screenshot">
                          No screenshot
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="work-update-modal-footer">
              <span>
                {selectedReport.entries?.length || 0} of 9 hourly entries
              </span>
              <button
                type="button"
                className="work-update-refresh-btn"
                onClick={() => setSelectedReport(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Screenshot preview */}
      {/* {selectedScreenshot && (
        <div
          className="work-update-image-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedScreenshot("");
            }
          }}
        >
          <button
            type="button"
            className="work-update-image-close"
            onClick={() => setSelectedScreenshot("")}
            aria-label="Close screenshot"
          >
            <X size={24} />
          </button>

          <img
            src={selectedScreenshot}
            alt="Employee work update screenshot"
            onError={(e) => {
              e.currentTarget.alt = "Unable to load screenshot";
            }}
          />
        </div>
      )} */}

    </div>
  );
}

export default AdminDailyWorkReports;
