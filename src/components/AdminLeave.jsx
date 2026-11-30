
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MaterialReactTable } from "material-react-table";
import { api } from "../services/api";
import "./AdminLeave.css";

// Convert MySQL ISO dates or date-only values into YYYY-MM-DD
const getDateOnly = (value) => {
  if (!value) return "";

  return String(value).slice(0, 10);
};

// Format dates for the Admin Leave tables
const formatDate = (value) => {
  const dateValue = getDateOnly(value);

  if (!dateValue) return "--";

  const [year, month, day] = dateValue.split("-");

  if (!year || !month || !day) return "--";

  return new Date(
    Number(year),
    Number(month) - 1,
    Number(day)
  ).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

// Calculate inclusive leave days
const getLeaveDays = (fromDate, toDate) => {
  const startValue = getDateOnly(fromDate);
  const endValue = getDateOnly(toDate);

  if (!startValue || !endValue) return "--";

  const start = new Date(`${startValue}T00:00:00`);
  const end = new Date(`${endValue}T00:00:00`);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return "--";
  }

  const days = Math.round((end - start) / 86400000) + 1;

  return days > 0 ? days : "--";
};

const getToday = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

function AdminLeave() {
  const [leaves, setLeaves] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  // Stores the status selected by Admin for each leave request
const [statusSelections, setStatusSelections] = useState({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  
  const closeMessage = () => {
  setMessage("");
};

const loadLeaveData = useCallback(async () => {
  try {
    setLoading(true);
    setError("");

    // Fetch leave applications and employee records from MySQL
    const [leaveData, employeeData] = await Promise.all([
      api.getAllLeaves(),
      api.getAllEmployees(),
    ]);

    setLeaves(Array.isArray(leaveData) ? leaveData : []);
    setEmployees(Array.isArray(employeeData) ? employeeData : []);

  } catch (err) {
    console.error("Unable to load leave data:", err);

    setError(
      err.message || "Unable to load leave requests. Please try again."
    );
  } finally {
    setLoading(false);
  }
}, []);

  useEffect(() => {
    loadLeaveData();
  }, [loadLeaveData]);

// Convert MySQL leave records into the fields used by the Admin UI
const leaveRows = useMemo(() => {
  return leaves.map((leave) => {
    const employee = employees.find(
      (item) => String(item.id) === String(leave.employee_id)
    );

    return {
      ...leave,

      employeeRecordId: leave.employee_id,

      // Display company Employee ID, e.g. NVS0001
      companyEmployeeId: leave.employee_code || "--",

      employeeName: leave.employee_name || employee?.name || "--",

      fromDate: getDateOnly(leave.from_date),
      toDate: getDateOnly(leave.to_date),
      appliedDate: getDateOnly(leave.created_at),
      updatedDate: getDateOnly(leave.updated_at),

      totalDays: Number(leave.total_days || 0),
      leaveDays: getLeaveDays(leave.from_date, leave.to_date),

      reason: leave.reason || "--",
      adminRemarks: leave.admin_remarks || "",
    };
  });
}, [leaves, employees]);

  const pendingLeaves = useMemo(() => {
    return leaveRows
      .filter((leave) => leave.status === "Pending")
      .sort((a, b) =>
        String(b.appliedDate || "").localeCompare(
          String(a.appliedDate || "")
        )
      );
  }, [leaveRows]);

 const leaveHistory = useMemo(() => {
  return leaveRows
    .filter(
      (leave) =>
        leave.status === "Approved" ||
        leave.status === "Rejected"
    )
    .sort((a, b) =>
      String(b.updatedDate || "").localeCompare(
        String(a.updatedDate || "")
      )
    );
}, [leaveRows]);

const handleLeaveAction = async (leave, status) => {
  try {
    setUpdatingId(leave.id);
    setError("");
    setMessage("");

    // Send the selected status to the backend
    const updatedLeave = await api.updateLeave(leave.id, {
      status,
      remarks: leave.admin_remarks || "",
    });

    // Update the matching leave record in React state
    setLeaves((previous) =>
      previous.map((item) =>
        String(item.id) === String(leave.id)
          ? {
              ...item,
              ...updatedLeave,
              status: updatedLeave?.status || status,
            }
          : item
      )
    );

    // Reset this row's dropdown to its newly saved status
    setStatusSelections((previous) => ({
      ...previous,
      [leave.id]: updatedLeave?.status || status,
    }));

    setMessage(
      `Leave request ${status.toLowerCase()} successfully.`
    );

  } catch (err) {
    console.error("Unable to update leave request:", err);
    setError(err.message || "Unable to update this leave request.");
  } finally {
    setUpdatingId(null);
  }
};
  const commonColumns = [
   {
  accessorKey: "companyEmployeeId",
  header: "Employee Code",

  // Clicking the employee code opens that employee's profile
  // and requests the Leaves tab.
  Cell: ({ row, cell }) => {
    const employeeCode = cell.getValue();
    const employeeRecordId = row.original.employeeRecordId;

    if (!employeeRecordId) {
      return employeeCode || "--";
    }

    return (
      <Link
        to={`/admin/employees/${encodeURIComponent(employeeRecordId)}?tab=Leaves`}
        className="admin-leave-employee-link"
        title={`View leave history for ${employeeCode}`}
      >
        {employeeCode}
      </Link>
    );
  },
},
    {
      accessorKey: "employeeName",
      header: "Employee Name",
    },
    // {
    //   accessorKey: "department",
    //   header: "Department",
    // },
    // {
    //   accessorKey: "designation",
    //   header: "Designation",
    // },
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
      accessorKey: "leaveDays",
      header: "Days",
    },
    {
      accessorKey: "reason",
      header: "Reason",
    },
    {
  accessorKey: "created_at",
  header: "Applied Date & Time",
  Cell: ({ cell }) => {
    const value = cell.getValue();

    if (!value) return "--";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "--";

    const formattedDate = date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const formattedTime = date
      .toLocaleTimeString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      })
      .toLowerCase()
      .replace(/\s/g, "");

    return `${formattedDate}, ${formattedTime}`;
  },
},
   {
  accessorKey: "status",
  header: "Status",
  Cell: ({ cell }) => {
    const status = cell.getValue();

    return (
      <span
        className={`admin-leave-status ${status.toLowerCase()}`}
        style={{
          display: "inline-block",
          padding: "6px 14px",
          borderRadius: "6px",
          fontWeight: 600,
          color: "#ffffff",
          backgroundColor:
            status === "Approved" ? "#198754" :
            status === "Rejected" ? "#dc3545" :
            "#6c757d",
        }}
      >
        {status}
      </span>
    );
  },
},
  ];

  const tableOptions = {
    enableSorting: true,
    enableColumnFilters: true,
    enablePagination: true,
    enableGlobalFilter: true,
    initialState: {
      pagination: { pageSize: 5, pageIndex: 0 },
    },
    muiTablePaperProps: {
      className: "admin-leave-mrt",
      sx: {
        backgroundColor: "#000000",
        color: "#ffffff",
        border: "1px solid #17465e",
        borderRadius: "12px",
        boxShadow: "none",
        overflow: "hidden",
      },
    },
    muiTopToolbarProps: {
      sx: {
        backgroundColor: "#000000",
        color: "#ffffff",
        "& .MuiIconButton-root, & .MuiSvgIcon-root": {
          color: "#59F2FE",
        },
        "& .MuiInputBase-root": { color: "#ffffff" },
        "& .MuiFormLabel-root": { color: "#a5bac8" },
      },
    },
    muiBottomToolbarProps: {
      sx: {
        backgroundColor: "#000000",
        color: "#ffffff",
        "& .MuiIconButton-root, & .MuiSvgIcon-root": {
          color: "#59F2FE",
        },
        "& .MuiTablePagination-root, & .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows":
          { color: "#ffffff" },
        "& .MuiSelect-icon": { color: "#59F2FE" },
      },
    },
    muiTableHeadCellProps: {
      sx: {
        backgroundColor: "#092337",
        color: "#59F2FE",
        borderBottom: "1px solid #17465e",
        fontWeight: 700,
        whiteSpace: "nowrap",
      },
    },
    muiTableBodyCellProps: {
      sx: {
        backgroundColor: "#000000",
        color: "#ffffff",
        borderBottom: "1px solid #17465e",
        fontSize: "13px",
        whiteSpace: "nowrap",
      },
    },
    muiTableBodyRowProps: {
      sx: {
        "&:hover td": {
          backgroundColor: "#092337",
          color: "#ffffff",
        },
      },
    },
  };

const pendingColumns = [
  ...commonColumns,

  {
    id: "actions",
    header: "Actions",
    enableSorting: false,
    enableColumnFilter: false,

    Cell: ({ row }) => {
      const leave = row.original;

      const isUpdating =
        String(updatingId) === String(leave.id);

      return (
        <div className="d-flex gap-2">

          {/* Approve button */}
          <button
            type="button"
            className="btn btn-sm btn-success"
            disabled={isUpdating}
            onClick={() =>
              handleLeaveAction(leave, "Approved")
            }
          >
            {isUpdating ? "Updating..." : "Approve"}
          </button>

          {/* Reject button */}
          <button
            type="button"
            className="btn btn-sm btn-danger"
            disabled={isUpdating}
            onClick={() =>
              handleLeaveAction(leave, "Rejected")
            }
          >
            {isUpdating ? "Updating..." : "Reject"}
          </button>

        </div>
      );
    },
  },
];

 const historyColumns = [
  ...commonColumns,

  {
    accessorKey: "updatedDate",
    header: "Updated Date",
    Cell: ({ cell }) => formatDate(cell.getValue()),
  },

  // Admin can change the status of an approved/rejected request
  {
    id: "updateStatus",
    header: "Change Status",
    enableSorting: false,
    enableColumnFilter: false,

    Cell: ({ row }) => {
      const leave = row.original;

      // Get the currently selected status for this leave request
      const selectedStatus =
        statusSelections[leave.id] ?? leave.status;

      const isUpdating =
        String(updatingId) === String(leave.id);

      const isUnchanged = selectedStatus === leave.status;

      return (
        <div className="d-flex align-items-center gap-2">

          {/* Status dropdown */}
          <select
            className="form-select form-select-sm"
            value={selectedStatus}
            disabled={isUpdating}
            onChange={(e) =>
              setStatusSelections((previous) => ({
                ...previous,
                [leave.id]: e.target.value,
              }))
            }
            style={{
              minWidth: "120px",
              backgroundColor: "#8ac8f7",
              color: "#ffffff",
              border: "1px solid #17465e",
            }}
          >
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
          </select>

          {/* Update button */}
          <button
            type="button"
            className="btn btn-sm btn-info"
            disabled={isUpdating || isUnchanged}
            onClick={() =>
              handleLeaveAction(leave, selectedStatus)
            }
          >
            {isUpdating ? "Updating..." : "Update"}
          </button>

        </div>
      );
    },
  },
];

  return (
    <div className="admin-leave-module">
      {/* <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h5 className="fw-bold mb-1">Leave Management</h5>
          <p className="admin-leave-muted mb-0">
            Review employee leave requests and manage their status.
          </p>
        </div>

        
      </div> */}

      {message && (
  <div className="alert alert-success admin-leave-alert">
    <span>{message}</span>

    <button
      type="button"
      className="admin-leave-alert-close"
      onClick={closeMessage}
      aria-label="Close alert"
    >
      &times;
    </button>
  </div>
)}

      {error && (
        <div className="alert alert-danger">{error}</div>
      )}

      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-lg-4">
          <div className="admin-leave-stat">
            <span>Pending Requests</span>
            <h3>{pendingLeaves.length}</h3>
          </div>
        </div>

        <div className="col-sm-6 col-lg-4">
          <div className="admin-leave-stat">
            <span>Approved Requests</span>
            <h3>
              {leaveRows.filter((item) => item.status === "Approved").length}
            </h3>
          </div>
        </div>

      <div className="col-sm-6 col-lg-4">
  <div className="admin-leave-stat">
    <span>Rejected Requests</span>
    <h3>
      {leaveRows.filter((item) => item.status === "Rejected").length}
    </h3>
  </div>
</div>
      </div>

      {loading ? (
        <p className="admin-leave-muted">Loading leave requests...</p>
      ) : !error ? (
        <>
          <div className="admin-leave-card mb-4">
            <div className="mb-3">
              <h5 className="fw-bold mb-1">Pending Leave Requests</h5>
              {/* <p className="admin-leave-muted small mb-0">
                Latest requests appear first. Review and take action.
              </p> */}
            </div>

            {pendingLeaves.length === 0 ? (
              <p className="admin-leave-muted mb-0">
                There are no pending leave requests.
              </p>
            ) : (
              <MaterialReactTable
                columns={pendingColumns}
                data={pendingLeaves}
                getRowId={(row) => String(row.id)}
                {...tableOptions}
              />
            )}
          </div>

          <div className="admin-leave-card">
         <div className="mb-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
  <div>
    <h5 className="fw-bold mb-1">Leave History</h5>
    <p className="admin-leave-muted small mb-0">
      Previously approved and cancelled requests.
    </p>
  </div>

  <button
    type="button"
    className="btn admin-leave-refresh"
    onClick={loadLeaveData}
    disabled={loading}
  >
    <i className="bi bi-arrow-clockwise me-2"></i>
    {loading ? "Refreshing..." : "Refresh"}
  </button>
</div>

            {leaveHistory.length === 0 ? (
              <p className="admin-leave-muted mb-0">
                No processed leave requests yet.
              </p>
            ) : (
              <MaterialReactTable
                columns={historyColumns}
                data={leaveHistory}
                getRowId={(row) => String(row.id)}
                {...tableOptions}
              />
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}

export default AdminLeave;
