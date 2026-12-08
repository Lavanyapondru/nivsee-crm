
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
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [employeeSearch, setEmployeeSearch] = useState("");

  const [selectedReport, setSelectedReport] = useState(null);
//   const [selectedScreenshot, setSelectedScreenshot] = useState("");

  const loadReports = useCallback(async (showRefresh = false) => {
    try {
      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const response = await api.getAllWorkUpdates({
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });

      setReports(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      console.error("Admin Work Updates Error:", err);
      setError(err.message || "Unable to load work updates.");
      setReports([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const filteredReports = useMemo(() => {
    const search = employeeSearch.trim().toLowerCase();

    if (!search) return reports;

    return reports.filter((report) => {
      const searchableValues = [
        report.employeeName,
        report.employeeCode,
        report.employeeEmail,
        report.department,
        report.designation,
      ];

      return searchableValues.some((value) =>
        String(value || "").toLowerCase().includes(search)
      );
    });
  }, [reports, employeeSearch]);

  const todayReports = reports.filter(
    (report) => String(report.report_date).slice(0, 10) === today
  );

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
        size: 110,
        enableSorting: false,
        Cell: ({ row }) => (
          <button
            type="button"
            className="work-update-view-btn"
            onClick={() => setSelectedReport(row.original)}
          >
            <Eye size={15} />
            View 9 Reports
          </button>
        ),
      },
    ],
    []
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

        <div className="col-12 col-md-4">
          <div className="admin-card work-update-stat-card">
            <div className="work-update-stat-icon">
              <FileText size={21} />
            </div>
            <div>
              <p>Total Reports</p>
              <h3>{reports.length}</h3>
              <small>Within selected date range</small>
            </div>
          </div>
        </div>

        <div className="col-12 col-md-4">
          <div className="admin-card work-update-stat-card">
            <div className="work-update-stat-icon">
              <CheckCircle2 size={21} />
            </div>
            <div>
              <p>Today's Submissions</p>
              <h3>{todayReports.length}</h3>
              <small>Reports submitted today</small>
            </div>
          </div>
        </div>

        <div className="col-12 col-md-4">
          <div className="admin-card work-update-stat-card">
            <div className="work-update-stat-icon">
              <Users size={21} />
            </div>
            <div>
              <p>Employees Submitted Today</p>
              <h3>{todayUniqueEmployees.size}</h3>
              <small>Unique employees</small>
            </div>
          </div>
        </div>

      </div>

      {/* Filters */}
      <div className="admin-card work-update-filter-card mb-4">
        <div className="work-update-filter-heading">
          <div>
            <CalendarDays size={18} />
            <strong>Filter Work Updates</strong>
          </div>
          <button
            type="button"
            className="work-update-clear-btn"
            onClick={clearFilters}
          >
            Clear Filters
          </button>
        </div>

        <div className="row g-3 align-items-end">

          <div className="col-12 col-md-3">
            <label htmlFor="work-update-from-date">
              From Date
            </label>
            <input
              id="work-update-from-date"
              type="date"
              className="form-control"
              value={fromDate}
              max={toDate || undefined}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>

          <div className="col-12 col-md-3">
            <label htmlFor="work-update-to-date">
              To Date
            </label>
            <input
              id="work-update-to-date"
              type="date"
              className="form-control"
              value={toDate}
              min={fromDate || undefined}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>

          <div className="col-12 col-md-6">
            <label htmlFor="work-update-employee-search">
              Search Employee
            </label>
            <div className="work-update-search-box">
              <Search size={17} />
              <input
                id="work-update-employee-search"
                type="text"
                className="form-control"
                placeholder="Search name, employee ID, email or department..."
                value={employeeSearch}
                onChange={(e) => setEmployeeSearch(e.target.value)}
              />
            </div>
          </div>

        </div>

        <div className="work-update-filter-result">
          Showing <strong>{filteredReports.length}</strong> of{" "}
          <strong>{reports.length}</strong> reports
          <span>
            {uniqueEmployees.size} employees in selected date range
          </span>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {/* Reports table */}
      <div className="admin-card work-update-table-card">
        <div className="work-update-table-heading">
          <div>
            <h5>Daily Work Reports</h5>
            <p>Employee-wise hourly work update submissions</p>
          </div>
        </div>

        {loading ? (
          <div className="work-update-loading">
            <div className="spinner-border" role="status" />
            <p>Loading employee work reports...</p>
          </div>
        ) : (
          <MaterialReactTable
            columns={columns}
            data={filteredReports}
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
                "&:hover td": {
                  backgroundColor: "var(--teal)",
                  color: "var(--white)",
                },
              },
            }}
            renderEmptyRowsFallback={() => (
              <div className="work-update-empty">
                <FileText size={32} />
                <h6>No Work Updates Found</h6>
                <p>
                  No employee reports match the selected filters.
                </p>
              </div>
            )}
          />
        )}
      </div>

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
