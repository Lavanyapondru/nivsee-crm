import { useCallback, useEffect, useMemo, useState } from "react";
import { MaterialReactTable } from "material-react-table";
import {
  CalendarDays,
  CalendarCheck,
  Clock,
  ClipboardList,
  FileSpreadsheet,
  RefreshCw,
} from "lucide-react";
import { api } from "../../services/api";
import "../Reports.css";

const INITIAL_FILTERS = {
  startDate: "",
  endDate: "",
  employeeCode: "",
  status: "",
  leaveType: "",
};

const formatDate = (value) => {
  if (!value) return "-";

  // Date-only values should not shift because of timezone conversion.
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-");
    return `${day}/${month}/${year}`;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("en-IN");
};

const downloadCSV = (headings, rows, filename) => {
  const csvContent = [headings, ...rows]
    .map((row) =>
      row
        .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
        .join(",")
    )
    .join("\n");

  const blob = new Blob(["\uFEFF" + csvContent], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const getStatusClass = (status) =>
  String(status || "").toLowerCase().replace(/\s+/g, "-");

function LeavesReports() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(INITIAL_FILTERS);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchLeaveReport = useCallback(async (selectedFilters) => {
    try {
      setLoading(true);
      setError("");

      const data = await api.getLeaveReport(selectedFilters);
      setReport(data);
    } catch (err) {
      setError(err.message || "Unable to load leave report.");
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLeaveReport(appliedFilters);
  }, [fetchLeaveReport, appliedFilters]);

  const records = report?.data || [];
  const summary = report?.summary || {};
  const statusBreakdown = report?.statusBreakdown || {};
  const leaveTypeBreakdown = report?.leaveTypeBreakdown || {};
  const monthlyLeaves = report?.monthlyLeaves || [];

  const columns = useMemo(
    () => [
      {
        accessorKey: "employeeName",
        header: "Employee Name",
      },
      {
        accessorKey: "employeeCode",
        header: "Employee Code",
      },
      {
        accessorKey: "leaveType",
        header: "Leave Type",
      },
      {
        accessorKey: "fromDate",
        header: "From Date",
        Cell: ({ cell }) => formatDate(cell.getValue()),
      },
      {
        accessorKey: "toDate",
        header: "To Date",
        Cell: ({ cell }) => formatDate(cell.getValue()),
      },
      {
        accessorKey: "totalDays",
        header: "Total Days",
        Cell: ({ cell }) => Number(cell.getValue() || 0).toFixed(2),
      },
      {
        accessorKey: "reason",
        header: "Reason",
      },
      {
        accessorKey: "leaveStatus",
        header: "Status",
        Cell: ({ cell }) => (
          <span
            className={`report-status leave-status-${getStatusClass(
              cell.getValue()
            )}`}
          >
            {cell.getValue() || "-"}
          </span>
        ),
      },
      {
        accessorKey: "adminRemarks",
        header: "Admin Remarks",
        Cell: ({ cell }) => cell.getValue() || "-",
      },
    ],
    []
  );

  const handleFilterChange = (event) => {
    const { name, value } = event.target;
    setFilters((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleApplyFilters = (event) => {
    event.preventDefault();

    if (
      filters.startDate &&
      filters.endDate &&
      filters.startDate > filters.endDate
    ) {
      setError("From date cannot be after To date.");
      return;
    }

    setAppliedFilters({ ...filters });
  };

  const handleResetFilters = () => {
    setFilters({ ...INITIAL_FILTERS });
    setAppliedFilters({ ...INITIAL_FILTERS });
    setError("");
  };

  const exportCSV = () => {
    if (!records.length) {
      setError("There are no leave records to export.");
      return;
    }

    const headings = [
      "Employee Name",
      "Employee Code",
      "Employee Email",
      "Leave Type",
      "From Date",
      "To Date",
      "Total Days",
      "Reason",
      "Status",
      "Admin Remarks",
      "Applied At",
    ];

    const rows = records.map((record) => [
      record.employeeName,
      record.employeeCode,
      record.employeeEmail,
      record.leaveType,
      formatDate(record.fromDate),
      formatDate(record.toDate),
      record.totalDays,
      record.reason,
      record.leaveStatus,
      record.adminRemarks,
      formatDate(record.createdAt),
    ]);

    downloadCSV(headings, rows, "leave-report.csv");
  };

  const statusEntries = Object.entries(statusBreakdown);
  const leaveTypeEntries = Object.entries(leaveTypeBreakdown);

  const statusMaximum = Math.max(
    1,
    ...statusEntries.map(([, value]) => Number(value || 0))
  );
  const leaveTypeMaximum = Math.max(
    1,
    ...leaveTypeEntries.map(([, value]) => Number(value || 0))
  );
  const monthlyMaximum = Math.max(
    1,
    ...monthlyLeaves.map((item) => Number(item.total || 0))
  );

  return (
    <div className="admin-reports">
      <div className="reports-heading">
        <div>
          <h3>Leaves Reports</h3>
          <p>Leave analytics based on actual employee leave records</p>
        </div>

        <button
          type="button"
          className="reports-export-btn"
          onClick={exportCSV}
          disabled={!records.length}
        >
          <FileSpreadsheet size={17} />
          Export CSV
        </button>
      </div>

      <form className="reports-filter-card" onSubmit={handleApplyFilters}>
        <div className="reports-filter-grid">
          <label>
            From Date
            <input
              type="date"
              name="startDate"
              value={filters.startDate}
              onChange={handleFilterChange}
            />
          </label>

          <label>
            To Date
            <input
              type="date"
              name="endDate"
              value={filters.endDate}
              onChange={handleFilterChange}
            />
          </label>

          <label>
            Employee Code
            <input
              type="text"
              name="employeeCode"
              placeholder="e.g. NVS0001"
              value={filters.employeeCode}
              onChange={handleFilterChange}
            />
          </label>

          <label>
            Leave Status
            <select
              name="status"
              value={filters.status}
              onChange={handleFilterChange}
            >
              <option value="">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </label>

          <label>
            Leave Type
            <select
              name="leaveType"
              value={filters.leaveType}
              onChange={handleFilterChange}
            >
              <option value="">All Leave Types</option>
              <option value="General">General</option>
              <option value="Casual Leave">Casual Leave</option>
            </select>
          </label>
        </div>

        <div className="reports-filter-actions">
          <button type="submit" className="reports-apply-btn">
            Apply Filters
          </button>

          <button
            type="button"
            className="reports-reset-btn"
            onClick={handleResetFilters}
          >
            <RefreshCw size={15} />
            Reset
          </button>
        </div>
      </form>

      {error && (
        <div className="reports-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="reports-loading">Loading leave report...</div>
      ) : (
        <>
          <div className="reports-summary-grid">
            <div className="reports-summary-card">
              <ClipboardList />
              <span>Total Leave Requests</span>
              <strong>{summary.totalRecords ?? records.length}</strong>
            </div>

            <div className="reports-summary-card">
              <Clock />
              <span>Pending</span>
              <strong>{summary.pending ?? 0}</strong>
            </div>

            <div className="reports-summary-card">
              <CalendarCheck />
              <span>Approved</span>
              <strong>{summary.approved ?? 0}</strong>
            </div>

            <div className="reports-summary-card">
              <CalendarDays />
              <span>Approved Leave Days</span>
              <strong>{summary.approvedLeaveDays ?? 0}</strong>
            </div>
          </div>

          <section className="reports-chart-card">
            <h5>Leave Status Overview</h5>

            {statusEntries.length ? (
              <div className="reports-chart">
                {statusEntries.map(([status, count]) => {
                  const total = Number(count || 0);
                  const height = Math.max(
                    5,
                    (total / statusMaximum) * 100
                  );

                  return (
                    <div className="reports-chart-column" key={status}>
                      <strong>{total}</strong>
                      <div className="reports-chart-track">
                        <div
                          className="reports-chart-bar"
                          style={{ height: `${height}%` }}
                        />
                      </div>
                      <span>{status}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="reports-empty">No leave status data available.</p>
            )}
          </section>

          <section className="reports-chart-card">
            <h5>Leave Type Overview</h5>

            {leaveTypeEntries.length ? (
              <div className="reports-chart">
                {leaveTypeEntries.map(([leaveType, count]) => {
                  const total = Number(count || 0);
                  const height = Math.max(
                    5,
                    (total / leaveTypeMaximum) * 100
                  );

                  return (
                    <div className="reports-chart-column" key={leaveType}>
                      <strong>{total}</strong>
                      <div className="reports-chart-track">
                        <div
                          className="reports-chart-bar"
                          style={{ height: `${height}%` }}
                        />
                      </div>
                      <span>{leaveType}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="reports-empty">No leave type data available.</p>
            )}
          </section>

          <section className="reports-chart-card">
            <h5>Monthly Leave Overview</h5>

            {monthlyLeaves.length ? (
              <div className="reports-chart">
                {monthlyLeaves.map((item) => {
                  const total = Number(item.total || 0);
                  const height = Math.max(
                    5,
                    (total / monthlyMaximum) * 100
                  );

                  return (
                    <div className="reports-chart-column" key={item.month}>
                      <strong>{total}</strong>
                      <div className="reports-chart-track">
                        <div
                          className="reports-chart-bar"
                          style={{ height: `${height}%` }}
                        />
                      </div>
                      <span>{item.month}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="reports-empty">No monthly leave data available.</p>
            )}
          </section>

          <section className="reports-table-card">
            <div className="reports-table-heading">
              <h5>Leave Details</h5>
              <span>{records.length} records</span>
            </div>

            <MaterialReactTable
              columns={columns}
              data={records}
              enableColumnFilters
              enableSorting
              enablePagination
              initialState={{
                pagination: { pageSize: 10, pageIndex: 0 },
                density: "compact",
              }}
              muiTablePaperProps={{
                elevation: 0,
                className: "reports-mrt-paper",
              }}
              muiTopToolbarProps={{
                sx: {
                  backgroundColor: "var(--navy) !important",
                  color: "var(--white) !important",
                },
              }}
              muiBottomToolbarProps={{
                sx: {
                  backgroundColor: "var(--navy) !important",
                  color: "var(--white) !important",
                },
              }}
              muiTableContainerProps={{
                sx: {
                  backgroundColor: "var(--navy-light)",
                },
              }}
              muiSearchTextFieldProps={{
                sx: {
                  "& .MuiInputBase-root": {
                    color: "var(--white)",
                  },
                },
              }}
            />
          </section>
        </>
      )}
    </div>
  );
}

export default LeavesReports;
