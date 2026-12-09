import { useEffect, useState } from "react";
import { MaterialReactTable } from "material-react-table";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { api } from "../services/api";
import AdminLeave from "../components/AdminLeave";
import AdminProjectsTasks from "../components/AdminProjectsTasks";
import AdminReports from "../components/AdminReports";
import LeavesReports from "../components/AdminReports/LeavesReports";
import AdminUpdates from "../components/AdminUpdates";
import Swal from "sweetalert2";
import {
  useParams,
  useSearchParams
} from "react-router-dom";
import "./AdminDashboard.css";
import AdminDailyWorkReports from "../components/AdminDailyWorkReports";

// Convert a date to YYYY-MM-DD using the browser's local date.
const getLocalDateKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

// Format date without timezone conversion
const formatDate = (date) => {
  if (!date) return "—";

  const datePart = String(date).split("T")[0];
  const [year, month, day] = datePart.split("-");

  if (!year || !month || !day) return "—";

  return `${day}-${month}-${year}`;
};

// Match attendance records to employee records.+
// Older records may store either the JSON Server ID or the company employee ID.
const attendanceBelongsToEmployee = (record, employee) => {
  const possibleIds = [
    employee?.id,
    employee?.employeeId,
    employee?.employeeDetails?.employeeId
  ].filter(Boolean).map(String);

  return possibleIds.includes(String(record?.employeeId));
};

const formatAttendanceTime = (value, fallbackTime) => {
  const timeValue = fallbackTime || value;

  if (timeValue === null || timeValue === undefined || timeValue === "") {
    return "--";
  }

  if (typeof timeValue === "number" || /^\d{10,}$/.test(String(timeValue))) {
    const date = new Date(Number(timeValue));
    if (Number.isNaN(date.getTime())) return "--";
    return date.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  return String(timeValue);
};

// Supports numeric timestamps and older records that saved time as text.
const getTimeInMinutes = (value) => {
  if (value === null || value === undefined || value === "") return null;

  if (typeof value === "number" || /^\d{10,}$/.test(String(value))) {
    return Math.floor(Number(value) / 60000);
  }

  const match = String(value).trim().match(/^(\d{1,2}):(\d{2})\s*(am|pm)?$/i);
  if (!match) return null;

  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const period = match[3]?.toLowerCase();

  if (period === "pm" && hours !== 12) hours += 12;
  if (period === "am" && hours === 12) hours = 0;

  return hours * 60 + minutes;
};

const getWorkedDuration = (record, isToday = false) => {
  const start = getTimeInMinutes(record.checkIn);
  const endValue = record.checkOut ?? (isToday ? Date.now() : null);
  const end = getTimeInMinutes(endValue);

  if (start === null || end === null || end < start) return "--";

  let totalMinutes = end - start;

  // Deduct completed breaks when their values are numeric timestamps.
  (record.breaks || []).forEach((item) => {
    if (typeof item.start === "number" && typeof item.end === "number") {
      totalMinutes -= Math.max(0, Math.floor((item.end - item.start) / 60000));
    }
  });

  totalMinutes = Math.max(0, totalMinutes);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
};

const getAttendanceStatus = (record) => {
  if (!record || !record.checkIn) {
    return "Not Checked In";
  }

  if (record.checkOut) {
    return "Completed";
  }

  const workedMinutes = getWorkedDuration(record, true);
  const requiredMinutes = 9 * 60;

  if (workedMinutes >= requiredMinutes) {
    return "Unknown";
  }

  return "Working";
};
const getHistoryStatus = (record) => {
  if (!record || !record.checkIn) {
    return "Not Checked In";
  }

  if (record.checkOut) {
    return "Completed";
  }

  // For an open historical record, measure elapsed time from check-in until now.
  // Numeric timestamps are used by the current attendance flow.
  if (typeof record.checkIn === "number" || /^\d{10,}$/.test(String(record.checkIn))) {
    const start = Number(record.checkIn);
    const elapsedMinutes = Math.max(0, Math.floor((Date.now() - start) / 60000));
    const completedBreakMinutes = (record.breaks || []).reduce((total, item) => {
      if (typeof item.start === "number" && typeof item.end === "number") {
        return total + Math.max(0, Math.floor((item.end - item.start) / 60000));
      }
      return total;
    }, 0);

    return elapsedMinutes - completedBreakMinutes >= 9 * 60
      ? "Unknown"
      : "Working";
  }

  // Legacy text-time records cannot reliably establish elapsed time across dates.
  return "Working";
};


// ==========================================
// EXPORT EMPLOYEE RECORDS
// ==========================================

const handleExportEmployees = async () => {
    try {
        const csvBlob = await api.exportEmployeesCSV();

        // Create temporary download URL
        const downloadUrl = window.URL.createObjectURL(csvBlob);

        // Create temporary download element
        const link = document.createElement("a");

        link.href = downloadUrl;
        link.download = "NIVSEE_Employee_Records.csv";

        document.body.appendChild(link);

        // Start CSV download
        link.click();

        // Clean up
        link.remove();
        window.URL.revokeObjectURL(downloadUrl);

        Swal.fire({
            icon: "success",
            title: "Export Successful!",
            text: "Employee records downloaded successfully.",
            confirmButtonColor: "#198754"
        });

    } catch (error) {
        console.error("Employee CSV Export Error:", error);

        Swal.fire({
            icon: "error",
            title: "Export Failed",
            text: error.message || "Unable to export employee records."
        });
    }
};


function AdminDashboard() {
  const navigate = useNavigate();

  // Receive the selected sidebar module from AdminLayout
  const { activeModule, setActiveModule } = useOutletContext();
  const [employees, setEmployees] = useState([]);
  const [employeeStatusFilter, setEmployeeStatusFilter] = useState(null);
  const [showForm, setShowForm] = useState(false);
  // Track whether the form is in edit mode
const [isEditMode, setIsEditMode] = useState(false);

// Store the employee currently being edited
const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  // Attendance module data and filters
  const [allAttendance, setAllAttendance] = useState([]);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceError, setAttendanceError] = useState("");
  const [attendanceSearch, setAttendanceSearch] = useState("");
  const [historyDate, setHistoryDate] = useState("");
const [attendanceCardFilter, setAttendanceCardFilter] = useState(null);
const [dashboardTasks, setDashboardTasks] = useState([]);
const [dashboardLoading, setDashboardLoading] = useState(false);
const [dashboardError, setDashboardError] = useState("");
const [showPassword, setShowPassword] = useState(false);
const [form, setForm] = useState({
    employeeId: "",
    name: "",
    email: "",
    phone: "",
    gender: "",
    department: "",
    designation: "",
    password: "",
    dateOfBirth: "",
    bloodGroup: "",
    emergencyContact: "",
    address: "",
    joiningDate: "",
    panNumber: "",
    aadhaarNumber: "",
    photo: null
});


  // Check admin session
  useEffect(() => {
    const session = JSON.parse(
      localStorage.getItem("nivsee_admin_session") || "null"
    );

    if (!session || session.role !== "admin") {
      navigate("/login/admin");
      return;
    }

    loadEmployees();
  }, [navigate]);

  // Fetch employees from JSON Server
  const loadEmployees = async () => {
    try {
      setLoading(true);
      const data = await api.getAllEmployees();
      console.log("Employee API Response:", data);
      setEmployees(data);
    } catch (error) {
      console.error(error);
      setMessage("Unable to load employee records.");
    } finally {
      setLoading(false);
    }
  };

  // Fetch all employees and all attendance records for the admin view.
  const loadAttendanceData = async () => {
    try {
      setAttendanceLoading(true);
      setAttendanceError("");

      const [employeeData, attendanceData] = await Promise.all([
        api.getAllEmployees(),
        api.getAllAttendance()
      ]);

      setEmployees(employeeData);
      setAllAttendance(attendanceData);
    } catch (error) {
      console.error("Unable to load attendance data:", error);
setAttendanceError(
    "Unable to load attendance records. Please check the Node.js backend and admin login.");    } finally {
      setAttendanceLoading(false);
    }
  };

  // Load attendance only when the admin opens the Attendance module.
  useEffect(() => {
    if (activeModule === "Attendance") {
      loadAttendanceData();
    }
  }, [activeModule]);

  

 const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previousForm) => ({
        ...previousForm,
        [name]: value
    }));
};

// Fetch complete employee details and open the edit form
const handleEditEmployee = async (employee) => {
    try {
        // Show loading state
        setSaving(true);
        setMessage("");

        // Fetch complete employee details from backend
        const employeeDetails = await api.getEmployeeById(
            employee.id
        );

        // Store selected employee
        setSelectedEmployee(employeeDetails);

        // Enable edit mode
        setIsEditMode(true);

        // Fill form with existing employee information
        setForm({
            employeeId: employeeDetails.employeeCode || "",
            name: employeeDetails.name || "",
            email: employeeDetails.email || "",
            phone: employeeDetails.phone || "",
            gender: employeeDetails.gender || "",
            department: employeeDetails.department || "",
            designation: employeeDetails.designation || "",
            password: "",

            dateOfBirth: employeeDetails.dateOfBirth
                ? String(employeeDetails.dateOfBirth).slice(0, 10)
                : "",

            bloodGroup: employeeDetails.bloodGroup || "",
            emergencyContact: employeeDetails.emergencyContact || "",
            address: employeeDetails.address || "",

           joiningDate: employeeDetails.joiningDate
              ? String(employeeDetails.joiningDate).slice(0, 10)
              : "",
            // Existing identity details from protected API
            panNumber: employeeDetails.panNumber || "",
            aadhaarNumber: employeeDetails.aadhaarNumber || "",

            photo: null
        });

        // Open employee form
        setShowForm(true);

    } catch (error) {
        console.error("Fetch Employee Details Error:", error.message);
        setMessage(error.message || "Unable to load employee details.");
    } finally {
        setSaving(false);
    }
};

 // Handle employee photo selection
const handlePhotoChange = (e) => {
    const selectedPhoto = e.target.files[0];

    // If no file is selected, stop
    if (!selectedPhoto) return;

    // Update photo in React state
    setForm((previousForm) => ({
        ...previousForm,
        photo: selectedPhoto
    }));
};

// Handle both Add Employee and Update Employee
const handleSubmitEmployee = async (e) => {
    e.preventDefault();
    setMessage("");

    try {
        setSaving(true);

        // Photo is required only when adding a new employee
        if (!isEditMode && !form.photo) {
            setMessage("Please select an employee photo.");
            return;
        }

        // Create FormData to send employee details and photo
        const formData = new FormData();

        formData.append("name", form.name.trim());
        formData.append("email", form.email.trim().toLowerCase());
        formData.append("phone", form.phone.trim());
        formData.append("gender", form.gender);
        formData.append("department", form.department.trim());
        formData.append("designation", form.designation.trim());

        formData.append("employeeId", form.employeeId.trim());
        formData.append("dateOfBirth", form.dateOfBirth);
        formData.append("bloodGroup", form.bloodGroup);
        formData.append("emergencyContact", form.emergencyContact.trim());
        // New employee fields
          formData.append("address", form.address.trim());
          formData.append("joiningDate", form.joiningDate);
        formData.append("panNumber", form.panNumber.trim().toUpperCase());
        formData.append("aadhaarNumber", form.aadhaarNumber.trim());

        // Password is required only when adding an employee
        if (!isEditMode) {
            formData.append("password", form.password);
        }

        // Append photo only if a new photo is selected
        if (form.photo) {
            formData.append("photo", form.photo);
        }

        // Decide whether to Add or Update
        if (isEditMode) {
            await api.updateEmployee(selectedEmployee.id, formData);
            setMessage("Employee updated successfully!");
        } else {
            await api.addEmployee(formData);
            setMessage("Employee added successfully!");
        }

        // Reset employee form
      setForm({
    employeeId: "",
    name: "",
    email: "",
        gender: "",
    phone: "",
    department: "",
    designation: "",
    password: "",
    dateOfBirth: "",
    bloodGroup: "",
    emergencyContact: "",
    address: "",
    joiningDate: "",
    panNumber: "",
    aadhaarNumber: "",
    photo: null
});

        setIsEditMode(false);
        setSelectedEmployee(null);
        setShowForm(false);

        // Refresh employee records
        await loadEmployees();

    } catch (error) {
        console.error("Employee Save Error:", error);
        setMessage(error.message || "Unable to save employee.");

    } finally {
        setSaving(false);
    }
};


 
const handleToggleEmployeeStatus = async (employee) => {
    const isActive = employee.status === "active";

    const newStatus = isActive ? "inactive" : "active";

    // Ask for confirmation before changing status
    const result = await Swal.fire({
        title: isActive
            ? "Deactivate Employee?"
            : "Activate Employee?",

        text: isActive
            ? "Are you sure you want to deactivate this employee?"
            : "Are you sure you want to activate this employee?",

        icon: "warning",

        showCancelButton: true,

        confirmButtonText: isActive
            ? "Yes, Deactivate"
            : "Yes, Activate",

        cancelButtonText: "No, Cancel",

        confirmButtonColor: isActive ? "#dc3545" : "#198754",

        cancelButtonColor: "#6c757d"
    });

    // Stop if admin selects No
    if (!result.isConfirmed) {
        return;
    }

    try {
        // Call dedicated status API
        await api.updateEmployeeStatus(employee.id, newStatus);

        // Refresh employee records
        await loadEmployees();

        // Show success alert
        await Swal.fire({
            title: "Success!",
            text: isActive
                ? "Employee has been deactivated."
                : "Employee has been activated.",
            icon: "success",
            confirmButtonColor: "#198754"
        });

    } catch (error) {
        console.error("Employee Status Update Error:", error);

        Swal.fire({
            title: "Update Failed",
            text: error.message || "Unable to update employee status.",
            icon: "error"
        });
    }
};

const loadDashboardOverview = async () => {
  try {
    setDashboardLoading(true);
    setDashboardError("");

    const [employeeData, attendanceData, taskData] =
      await Promise.all([
        api.getAllEmployees(),
        api.getAllAttendance(),
        api.getAllTasks(),
      ]);

    setEmployees(employeeData);
    setAllAttendance(attendanceData);
    setDashboardTasks(taskData);
  } catch (error) {
    console.error("Dashboard overview error:", error);
    setDashboardError(
      error.message || "Unable to load dashboard information."
    );
  } finally {
    setDashboardLoading(false);
  }
};
useEffect(() => {
  if (activeModule === "Dashboard") {
    loadDashboardOverview();
  }
}, [activeModule]);
  return (
    <div className="admin-dashboard-content">

          <div className="d-flex justify-content-between align-items-center mb-4">
            <div>
              <h3 className="fw-bold mb-1">{activeModule}</h3>
              <p className="admin-muted mb-0">
                Welcome to Nivsee CRM Admin Panel
              </p>
            </div>

            <span className="admin-role-badge">
             <i className="bi bi-shield-check me-2"></i>
              Administrator
            </span>
          </div>

          {/* Dashboard Module */}
        
{/* Dashboard Module */}
{activeModule === "Dashboard" && (() => {
  const activeEmployees = employees.filter(
    (employee) =>
      String(employee.status || "").toLowerCase() === "active"
  );

  const inactiveEmployees = employees.filter(
    (employee) =>
      String(employee.status || "").toLowerCase() === "inactive"
  );
const today = getLocalDateKey();

const todayAttendance = allAttendance.filter(
  (record) => record.date === today
);

// Today's check-in list
const todayCheckInRows = employees.map((employee) => {
  const record = todayAttendance.find((item) =>
    attendanceBelongsToEmployee(item, employee)
  );

  return {
    id: employee.id,
    employeeCode:
      employee.employeeDetails?.employeeId ||
      employee.employeeId ||
      employee.employeeCode ||
      "--",
    employeeName: employee.name || "--",
    checkIn: record?.checkIn
      ? formatAttendanceTime(record.checkIn, record.checkInTime)
      : "--",
    checkInStatus: record?.checkIn
      ? record.checkOut
        ? "Checked Out"
        : "Checked In"
      : "Not Checked In",
  };
}).filter((employee) =>
  String(
    employees.find((item) => String(item.id) === String(employee.id))?.status
  ).toLowerCase() === "active"
);

// Today's task activity
const todayTaskRows = dashboardTasks
  .filter((task) => {
    const taskDate =
      task.started_at ||
      task.paused_at ||
      task.employeeSubmittedAt ||
      task.assignedAt;

    if (!taskDate) return false;

    const dateKey =
      typeof taskDate === "string"
        ? taskDate.slice(0, 10)
        : getLocalDateKey(new Date(taskDate));

    return (
      dateKey === today &&
      ["In Progress", "On Hold"].includes(task.status)
    );
  })
  .map((task) => ({
    id: task.id,
    employeeCode: task.employeeId || "--",
    employeeName: task.employeeName || "--",
    taskName: task.taskName || "--",
    status: task.status,
  }));
  const filteredEmployees =
    employeeStatusFilter === "active"
      ? activeEmployees
      : employeeStatusFilter === "inactive"
        ? inactiveEmployees
        : employees;

  const selectedTitle =
    employeeStatusFilter === "active"
      ? "Active Employees"
      : employeeStatusFilter === "inactive"
        ? "Inactive Employees"
        : "All Employees";

  const employeeColumns = [
    
    {
      accessorKey: "employeeCode",
      header: "Employee Code",
      Cell: ({ row }) =>
        row.original.employeeCode ||
        row.original.employeeId ||
        "--",
    },
    {
      accessorKey: "name",
      header: "Employee Name",
    },
    {
      accessorKey: "email",
      header: "Email",
    },
    {
      accessorKey: "department",
      header: "Department",
    },
    {
      accessorKey: "designation",
      header: "Designation",
    },
    {
      accessorKey: "status",
      header: "Status",
      Cell: ({ cell }) => {
        const status = String(cell.getValue() || "Unknown");

        return (
          <span
            className={
              status.toLowerCase() === "active"
                ? "admin-status-active"
                : "admin-status-inactive"
            }
          >
            {status}
          </span>
        );
      },
    },
  ];

  return (
    <>
      

{/* TODAY'S DASHBOARD OVERVIEW */}

{dashboardError && (
  <div className="alert alert-danger">
    {dashboardError}
  </div>
)}

{dashboardLoading ? (
  <div className="admin-card p-4 text-center">
    Loading today's dashboard data...
  </div>
) : (
  <div className="row g-4 mb-4">

    {/* TODAY'S EMPLOYEE CHECK-IN */}
    <div className="col-xl-6">
      <div className="admin-card p-3 p-md-4 h-100">

        <div className="d-flex justify-content-between align-items-center mb-3">
          <div>
            <h5 className="fw-bold mb-1">
              <i className="bi bi-calendar-check text-info me-2"></i>
              Today's Employee Check-ins
            </h5>
            <p className="admin-muted small mb-0">
              {new Date(`${today}T00:00:00`).toLocaleDateString("en-IN")}
            </p>
          </div>

          <span className="badge bg-info text-dark">
            {todayCheckInRows.filter(
              (item) => item.checkInStatus === "Checked In"
            ).length} Checked In
          </span>
        </div>

        <MaterialReactTable
        muiTablePaperProps={{
  className: "admin-mrt-paper dashboard-overview-mrt",
  elevation: 0,
  sx: {
    backgroundColor: "transparent",
    color: "#ffffff",
    boxShadow: "none",
    border: "1px solid rgba(89, 242, 254, 0.18)",
    borderRadius: "10px",
    overflow: "hidden",
  },
}}
muiTableContainerProps={{
  sx: {
    backgroundColor: "transparent",
  },
}}
muiTopToolbarProps={{
  sx: {
    backgroundColor: "transparent",
    color: "#ffffff",
    "& .MuiIconButton-root, & .MuiSvgIcon-root": {
      color: "#ffffff",
    },
    "& .MuiInputBase-root, & .MuiInputBase-input": {
      color: "#ffffff",
    },
  },
}}
muiBottomToolbarProps={{
  sx: {
    backgroundColor: "transparent",
    color: "#ffffff",
    "& .MuiTablePagination-root": {
      backgroundColor: "transparent",
      color: "#ffffff",
    },
    "& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows": {
      color: "#ffffff",
    },
    "& .MuiIconButton-root, & .MuiSvgIcon-root, & .MuiSelect-icon": {
      color: "#59f2fe",
    },
  },
}}
muiTableHeadCellProps={{
  sx: {
    backgroundColor: "rgba(13, 52, 72, 0.65)",
    color: "#59f2fe",
    borderBottom: "1px solid rgba(89, 242, 254, 0.25)",
    fontWeight: 700,
  },
}}
muiTableBodyCellProps={{
  sx: {
    backgroundColor: "transparent",
    color: "#ffffff",
    borderBottom: "1px solid rgba(165, 186, 200, 0.15)",
  },
}}
muiTableBodyRowProps={{
  sx: {
    "&:hover td": {
      backgroundColor: "rgba(30, 100, 125, 0.3)",
    },
  },
}}
          columns={[
            
      {
  accessorKey: "employeeName",
  header: "Employee",
  Cell: ({ row }) => (
    <div className="dashboard-employee-info">
      <span className="dashboard-employee-name">
        {row.original.employeeName || "--"}
      </span>

      <span className="dashboard-employee-id">
        {row.original.employeeCode || "--"}
      </span>
    </div>
  ),
},
            {
              accessorKey: "checkIn",
              header: "Check-in",
            },
            {
              accessorKey: "checkInStatus",
              header: "Status",
              Cell: ({ cell }) => {
                const status = cell.getValue();

                return (
                  <span className={`admin-attendance-status ${
                    status === "Checked In"
                      ? "is-working"
                      : status === "Checked Out"
                        ? "is-completed"
                        : "is-absent"
                  }`}>
                    {status}
                  </span>
                );
              },
            },
          ]}
          data={todayCheckInRows}
          enableSorting
          enablePagination
          enableGlobalFilter
          initialState={{
            pagination: { pageSize: 5, pageIndex: 0 },
          }}
          
        />
      </div>
    </div>

    {/* TODAY'S EMPLOYEE TASKS */}
    <div className="col-xl-6">
      <div className="admin-card p-3 p-md-4 h-100">

        <div className="d-flex justify-content-between align-items-center mb-3">
          <div>
            <h5 className="fw-bold mb-1">
              <i className="bi bi-list-task text-info me-2"></i>
              Today's Employee Tasks
            </h5>
            <p className="admin-muted small mb-0">
              Employees currently working on tasks
            </p>
          </div>

          <span className="badge bg-info text-dark">
            {todayTaskRows.length} Tasks
          </span>
        </div>

        <MaterialReactTable
        muiTablePaperProps={{
  className: "admin-mrt-paper dashboard-overview-mrt",
  elevation: 0,
  sx: {
    backgroundColor: "transparent",
    color: "#ffffff",
    boxShadow: "none",
    border: "1px solid rgba(89, 242, 254, 0.18)",
    borderRadius: "10px",
    overflow: "hidden",
  },
}}
muiTableContainerProps={{
  sx: {
    backgroundColor: "transparent",
  },
}}
muiTopToolbarProps={{
  sx: {
    backgroundColor: "transparent",
    color: "#ffffff",
    "& .MuiIconButton-root, & .MuiSvgIcon-root": {
      color: "#ffffff",
    },
    "& .MuiInputBase-root, & .MuiInputBase-input": {
      color: "#ffffff",
    },
  },
}}
muiBottomToolbarProps={{
  sx: {
    backgroundColor: "transparent",
    color: "#ffffff",
    "& .MuiTablePagination-root": {
      backgroundColor: "transparent",
      color: "#ffffff",
    },
    "& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows": {
      color: "#ffffff",
    },
    "& .MuiIconButton-root, & .MuiSvgIcon-root, & .MuiSelect-icon": {
      color: "#59f2fe",
    },
  },
}}
muiTableHeadCellProps={{
  sx: {
    backgroundColor: "rgba(13, 52, 72, 0.65)",
    color: "#59f2fe",
    borderBottom: "1px solid rgba(89, 242, 254, 0.25)",
    fontWeight: 700,
  },
}}
muiTableBodyCellProps={{
  sx: {
    backgroundColor: "transparent",
    color: "#ffffff",
    borderBottom: "1px solid rgba(165, 186, 200, 0.15)",
  },
}}
muiTableBodyRowProps={{
  sx: {
    "&:hover td": {
      backgroundColor: "rgba(30, 100, 125, 0.3)",
    },
  },
}}
          columns={[
      {
  accessorKey: "employeeName",
  header: "Employee",
  Cell: ({ row }) => (
    <div className="dashboard-employee-info">
      <span className="dashboard-employee-name">
        {row.original.employeeName || "--"}
      </span>

      <span className="dashboard-employee-id">
        {row.original.employeeCode || "--"}
      </span>
    </div>
  ),
},
            {
              accessorKey: "taskName",
              header: "Task",
            },
            {
              accessorKey: "status",
              header: "Status",
              Cell: ({ cell }) => {
                const status = cell.getValue();

                return (
                  <span className={`admin-attendance-status ${
                    status === "In Progress"
                      ? "is-working"
                      : "unknown"
                  }`}>
                    {status}
                  </span>
                );
              },
            },
          ]}
          data={todayTaskRows}
          enableSorting
          enablePagination
          enableGlobalFilter
          initialState={{
            pagination: { pageSize: 5, pageIndex: 0 },
          }}
        />
      </div>
    </div>

  </div>
)}

{/* Employee Statistics */}
      <div className="row g-3 mb-4">

        {/* Total Employees */}
        <div className="col-md-4">
          <button
            type="button"
            className="admin-card dashboard-stat-card p-4 w-100 text-start"
            onClick={() => setEmployeeStatusFilter("all")}
          >
            <i className="bi bi-people fs-2 text-primary"></i>

            <h3 className="mt-3">{employees.length}</h3>

            <p className="text-light mb-0">
              Total Employees
            </p>
          </button>
        </div>

        {/* Active Employees */}
        <div className="col-md-4">
          <button
            type="button"
            className="admin-card dashboard-stat-card p-4 w-100 text-start"
            onClick={() => setEmployeeStatusFilter("active")}
          >
            <i className="bi bi-person-check fs-2 text-success"></i>

            <h3 className="mt-3">
              {activeEmployees.length}
            </h3>

            <p className="text-light mb-0">
              Active Employees
            </p>
          </button>
        </div>

        {/* Inactive Employees */}
        <div className="col-md-4">
          <button
            type="button"
            className="admin-card dashboard-stat-card p-4 w-100 text-start"
            onClick={() => setEmployeeStatusFilter("inactive")}
          >
            <i className="bi bi-person-x fs-2 text-danger"></i>

            <h3 className="mt-3">
              {inactiveEmployees.length}
            </h3>

            <p className="text-light mb-0">
              Inactive Employees
            </p>
          </button>
        </div>

      </div>


      {/* Employee Table - Appears after selecting a card */}
      {employeeStatusFilter !== null && (
        <div className="admin-card p-3 p-md-4">

          <div className="d-flex justify-content-between align-items-center mb-3">
            <div>
              <h5 className="fw-bold mb-1">
                {selectedTitle}
              </h5>

              <p className="admin-muted small mb-0">
                Showing {filteredEmployees.length} employee records.
              </p>
            </div>

            <button
              type="button"
              className="btn admin-outline-btn"
              onClick={() => setEmployeeStatusFilter(null)}
            >
              Close
            </button>
          </div>

          {filteredEmployees.length === 0 ? (
            <p className="admin-muted mb-0">
              No employees found in this category.
            </p>
          ) : (
            <MaterialReactTable
              columns={employeeColumns}
              data={filteredEmployees}
              enableSorting
              enableColumnFilters
              enablePagination
              enableGlobalFilter
              initialState={{
                pagination: {
                  pageSize: 5,
                  pageIndex: 0,
                },
              }}

              
          
muiTablePaperProps={{
  className: "admin-mrt-paper dashboard-overview-mrt",
  elevation: 0,
  sx: {
    backgroundColor: "transparent",
    color: "#ffffff",
    border: "1px solid rgba(89, 242, 254, 0.18)",
    borderRadius: "10px",
    boxShadow: "none",
    overflow: "hidden",
  },
}}

muiTableContainerProps={{
  sx: {
    backgroundColor: "transparent",
  },
}}

muiTopToolbarProps={{
  sx: {
    backgroundColor: "transparent",
    color: "#ffffff",
    "& .MuiIconButton-root, & .MuiSvgIcon-root": {
      color: "#59f2fe",
    },
    "& .MuiInputBase-root, & .MuiInputBase-input": {
      color: "#ffffff",
    },
  },
}}

muiBottomToolbarProps={{
  sx: {
    backgroundColor: "transparent",
    color: "#ffffff",
    "& .MuiTablePagination-root": {
      backgroundColor: "transparent",
      color: "#ffffff",
    },
    "& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows": {
      color: "#ffffff",
    },
    "& .MuiIconButton-root, & .MuiSvgIcon-root, & .MuiSelect-icon": {
      color: "#59f2fe",
    },
  },
}}

muiTableHeadCellProps={{
  sx: {
    backgroundColor: "rgba(13, 52, 72, 0.65)",
    color: "#59f2fe",
    fontWeight: 700,
    borderBottom: "1px solid rgba(89, 242, 254, 0.25)",
    whiteSpace: "nowrap",
  },
}}

muiTableBodyCellProps={{
  sx: {
    backgroundColor: "transparent",
    color: "#ffffff",
    borderBottom: "1px solid rgba(165, 186, 200, 0.15)",
    whiteSpace: "nowrap",
  },
}}

muiTableBodyRowProps={{
  sx: {
    transition: "background-color 0.25s ease",
    "&:hover td": {
      backgroundColor: "rgba(30, 100, 125, 0.3)",
      color: "#ffffff",
    },
  },
}}

            />
          )}

        </div>
      )}
    </>
  );
})()}


          {/* Employee Module */}
          {activeModule === "Employees" && (
            <>
              <div className="admin-card p-4">

                <div className="d-flex justify-content-between align-items-center mb-4">
                  <div>
                    <h5 className="fw-bold mb-1">
                      Employee Management
                    </h5>
                    <p className="text-muted mb-0">
                      Add and manage company employees.
                    </p>
                  </div>


                     <div className="d-flex align-items-center gap-2">
    {/* Your existing Add Employee button */}
      <button
                    className="btn admin-primary-btn"
                    onClick={() => {
                      setShowForm(!showForm);
                      setMessage("");
                    }}
                  >
                    <i className="bi bi-plus-lg me-2"></i>
                    Add Employee
                  </button>

    <button
        type="button"
        className="btn btn-success"
        onClick={handleExportEmployees}
    >
        <i className="bi bi-file-earmark-spreadsheet me-2"></i>
        Export CSV
    </button>
</div>
                
                </div>

                {/* Add Employee Form */}
                {showForm && (
                  <form
                    onSubmit={handleSubmitEmployee}
                    className="admin-form p-3 mb-4"
                  >
                   <h6 className="fw-bold mb-3 text-light">
    {isEditMode ? "Edit Employee Details" : "New Employee Details"}
</h6>

                    <div className="row g-3">

                      <div className="col-md-6">
                        <label className="form-label">
                          Full Name
                        </label>
                        <input
                          type="text"
                          name="name"
                          className="form-control"
                          value={form.name}
                          onChange={handleChange}
                          required={!isEditMode}
                        />
                      </div>

                      <div className="col-md-6">
                        <label className="form-label">
                          Email Address
                        </label>
                        <input
                          type="email"
                          name="email"
                          className="form-control"
                          value={form.email}
                          onChange={handleChange}
                         required={!isEditMode}
                        />
                      </div>

                      <div className="col-md-6">
                        <label className="form-label">
                          Phone Number
                        </label>
                        <input
                          type="tel"
                          name="phone"
                          className="form-control"
                          value={form.phone}
                          onChange={handleChange}
                         required={!isEditMode}
                        />
                      </div>

                      {/* Gender */}
{/* Gender */}
<div className="col-md-6">
    <label className="form-label">Gender</label>
    <select
        name="gender"
        className="form-select"
        value={form.gender}
        onChange={handleChange}
        required={!isEditMode}
    >
        <option value="">Select Gender</option>
        <option value="Male">Male</option>
        <option value="Female">Female</option>
        <option value="Other">Other</option>
        <option value="Prefer not to say">Prefer not to say</option>
    </select>
</div>

                      <div className="col-md-6">
                        <label className="form-label">
                          Department
                        </label>
                        <input
                          type="text"
                          name="department"
                          className="form-control"
                          value={form.department}
                          onChange={handleChange}
                         required={!isEditMode}
                        />
                      </div>

                      <div className="col-md-6">
                        <label className="form-label">
                          Designation
                        </label>
                        <input
                          type="text"
                          name="designation"
                          className="form-control"
                          value={form.designation}
                          onChange={handleChange}
                          required={!isEditMode}
                        />
                      </div>

                      <div className="col-md-6">
    <label className="form-label">
        {isEditMode ? "Password (unchanged)" : "Initial Password"}
    </label>

    <div className="input-group">
        <input
            type={showPassword ? "text" : "password"}
            name="password"
            className="form-control"
            value={form.password}
            onChange={handleChange}
            placeholder={isEditMode ? "Password unchanged" : "Enter initial password"}
            required={!isEditMode}
        />

        <button
            type="button"
            className="btn btn-outline-info"
            onClick={() => setShowPassword((previous) => !previous)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            title={showPassword ? "Hide password" : "Show password"}
        >
            <i className={`bi ${showPassword ? "bi-eye-slash" : "bi-eye"}`}></i>
        </button>
    </div>
</div>
<div className="col-12 mt-5">
  <h6 className="fw-bold text-light mb-2">
    Additional Employee Details
  </h6>

  {/* <p className="text-info small mb-0">
    These details can be provided now or updated later.
  </p> */}

  {/* <hr className="border-secondary" /> */}
</div>
 {/* Employee ID */}
<div className="col-md-6">
  <label className="form-label">Employee ID</label>
  <input
    type="text"
    name="employeeId"
    className="form-control"
    placeholder="NVS001"
    value={form.employeeId}
    onChange={handleChange}
    required={!isEditMode}
  />
</div>

{/* Date of Birth */}
<div className="col-md-6">
  <label className="form-label">Date of Birth</label>
  <input
    type="date"
    name="dateOfBirth"
    className="form-control"
    value={form.dateOfBirth}
    onChange={handleChange}
    required={!isEditMode}
  />
</div>

{/* Blood Group */}
<div className="col-md-6">
  <label className="form-label">Blood Group </label>
  <select
    name="bloodGroup"
    className="form-select"
    value={form.bloodGroup}
    onChange={handleChange}
    required={!isEditMode}
  >
    <option value="">Select Blood Group</option>
    <option value="A+">A+</option>
    <option value="A-">A-</option>
    <option value="B+">B+</option>
    <option value="B-">B-</option>
    <option value="O+">O+</option>
    <option value="O-">O-</option>
    <option value="AB+">AB+</option>
    <option value="AB-">AB-</option>
  </select>
</div>

{/* Emergency Contact */}
<div className="col-md-6">
  <label className="form-label">Emergency Contact Number </label>
  <input
    type="tel"
    name="emergencyContact"
    className="form-control"
    value={form.emergencyContact}
    onChange={handleChange}
    placeholder="Enter emergency contact"
    required={!isEditMode}
  />
</div>

{/* Address */}
<div className="col-md-6">
    <label className="form-label">Address</label>
    <textarea
        name="address"
        className="form-control"
        placeholder="Enter employee address"
        rows={3}
        value={form.address}
        onChange={handleChange}
    />
</div>
{/* Joining Date */}
<div className="col-md-6">
    <label className="form-label">Joining Date</label>
    <input
        type="date"
        name="joiningDate"
        className="form-control"
        value={form.joiningDate}
        onChange={handleChange}
    />
</div>

{/* PAN Card Number */}
<div className="col-md-6">
    <label className="form-label">PAN Card Number</label>
    <input
        type="text"
        name="panNumber"
        className="form-control"
        placeholder="ABCDE1234F"
        value={form.panNumber}
        onChange={handleChange}
        maxLength={10}
        pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]"
        title="Enter a valid 10-character PAN number"
        required={!isEditMode}
    />
</div>

{/* Aadhaar Card Number */}
<div className="col-md-6">
    <label className="form-label">Aadhaar Card Number</label>
    <input
        type="text"
        name="aadhaarNumber"
        className="form-control"
        placeholder="Enter 12-digit Aadhaar number"
        value={form.aadhaarNumber}
        onChange={handleChange}
        maxLength={12}
        minLength={12}
        pattern="[0-9]{12}"
        inputMode="numeric"
        required={!isEditMode}
    />
</div>

{/* Employee Photo */}
<div className="col-md-6">
    <label className="form-label">Employee Photo</label>
    <input
        type="file"
        name="photo"
        className="form-control"
        accept=".jpg,.jpeg,.png"
        onChange={handlePhotoChange}
        required={!isEditMode}
    />

    {/* Display selected photo filename */}
    {form.photo && (
        <small className="text-info mt-2 d-block">
            Selected: {form.photo.name}
        </small>
    )}

    <small className="text-muted">
        JPG, JPEG or PNG. Maximum size: 2 MB.
    </small>
</div>


                    </div>

                    <div className="d-flex gap-2 mt-4">
                      <button
                        type="submit"
                        className="btn admin-primary-btn"
                        disabled={saving}
                      >
                       {saving
    ? "Saving..."
    : isEditMode
        ? "Update Employee"
        : "Save Employee"}
                      </button>

                      <button
                        type="button"
                        className="btn btn-outline-light"
                        onClick={() => setShowForm(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

               {message && (
  <div
    className="alert alert-info alert-dismissible fade show d-flex justify-content-between align-items-center"
    role="alert"
  >
    <span>{message}</span>

    <button
      type="button"
      className="btn-close ms-3"
      aria-label="Close"
      onClick={() => setMessage("")}
    />
  </div>
)}

                {/* Employee List */}
                <h6 className="fw-bold mb-3">Employee Records</h6>

                {loading ? (
                  <p>Loading employees...</p>
                ) : employees.length === 0 ? (
                  <p className="text-muted">
                    No employees found. Click Add Employee to create your first record.
                  </p>
                ) : (
                  <MaterialReactTable
                    columns={[
{
  accessorKey: "employeeCode",
  header: "Employee Code",
  Cell: ({ row, cell }) => {
    const employeeUuid = row.original.id;

    return (
      <Link
        to={`/admin/employees/${employeeUuid}?tab=Attendance`}
        className="employee-id-link"
        onClick={(event) => event.stopPropagation()}
      >
        {cell.getValue()}
      </Link>
    );
  },
},   
                 { accessorKey: "name", header: "Name" },
                      { accessorKey: "email", header: "Email" },
                      { accessorKey: "phone", header: "Phone" },
{
    accessorKey: "gender",
    header: "Gender",
    Cell: ({ row }) =>
        row.original.gender ||
        row.original.employeeDetails?.gender ||
        "—"
},                      { accessorKey: "department", header: "Department" },
                      { accessorKey: "designation", header: "Designation" },
{
    accessorKey: "joiningDate",
    header: "Joining Date",
    Cell: ({ cell }) => formatDate(cell.getValue())
},
                      {
                        accessorKey: "status",
                        header: "Status",
                        Cell: ({ cell }) => {
                          const status = cell.getValue();
                          return (
                           <span
        className={`admin-attendance-status ${status
          .toLowerCase()
          .replace(/\s+/g, "-")}`}
      >
        {status}
      </span>
                          );
                        }
                      },
                 {
  id: "action",
  header: "Action",
  enableSorting: false,
  enableColumnFilter: false,
  Cell: ({ row }) => {
    const employee = row.original;

    return (
      <div className="d-flex gap-2">
        {/* Edit employee details */}
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={() => handleEditEmployee(employee)}
        >
          <i className="bi bi-pencil-square me-1"></i>
          Edit
        </button>

        {/* Activate or deactivate employee */}
        <button
          type="button"
          className={`btn btn-sm ${
            employee.status === "active"
              ? "btn-danger"
              : "btn-success"
          }`}
        onClick={() => handleToggleEmployeeStatus(row.original)}
        >
          {employee.status === "active" ? "Deactivate" : "Activate"}
        </button>
      </div>
    );
  }
}
                    ]}
                    data={employees}
                    enableSorting
                    enableColumnFilters
                    enablePagination
                    enableGlobalFilter
                    initialState={{ pagination: { pageSize: 5, pageIndex: 0 } }}
                    muiTablePaperProps={{
                      className: "admin-mrt-paper",
                      sx: {
                        backgroundColor: "var(--navy-light)",
                        color: "var(--white)",
                        border: "1px solid rgba(89, 242, 254, 0.15)",
                        borderRadius: "12px",
                        boxShadow: "none",
                        overflow: "hidden"
                      }
                    }}
                    muiTopToolbarProps={{
                      sx: {
                        backgroundColor: "var(--navy-light)",
                        color: "var(--white)",
                        "& .MuiIconButton-root, & .MuiSvgIcon-root": { color: "var(--cyan)" },
                        "& .MuiInputBase-root": { color: "var(--white)" },
                        "& .MuiFormLabel-root": { color: "var(--muted)" }
                      }
                    }}
                    muiBottomToolbarProps={{
                      sx: {
                        backgroundColor: "var(--navy-light)",
                        color: "var(--white)",
                        "& .MuiIconButton-root, & .MuiSvgIcon-root": { color: "var(--cyan)" },
                        "& .MuiTablePagination-root, & .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows": { color: "var(--white)" },
                        "& .MuiSelect-icon": { color: "var(--muted)" }
                      }
                    }}
                    muiTableHeadCellProps={{
                      sx: {
                        backgroundColor: "var(--navy)",
                        color: "var(--cyan)",
                        borderBottom: "1px solid var(--teal)",
                        fontWeight: 700,
                        whiteSpace: "nowrap"
                      }
                    }}
                    muiTableBodyCellProps={{
                      sx: {
                        backgroundColor: "var(--navy-light)",
                        color: "var(--white)",
                        borderBottom: "1px solid rgba(165, 186, 200, 0.15)",
                        whiteSpace: "nowrap"
                      }
                    }}
                    muiTableBodyRowProps={{
                      sx: {
                        "&:hover td": {
                          backgroundColor: "var(--teal)",
                          color: "var(--white)"
                        }
                      }
                    }}
                    muiSearchTextFieldProps={{
                      sx: {
                        "& .MuiInputBase-root": { color: "var(--white)" },
                        "& .MuiInputLabel-root": { color: "var(--muted)" }
                      }
                    }}
                  />
                )}

              </div>
            </>
          )}

          {/* Admin Attendance Module */}
          {activeModule === "Attendance" && (() => {
            const today = getLocalDateKey();
            const todayRecords = allAttendance.filter(
              (record) => record.date === today
            );

            // One row per employee. If there is a record for today, attach it.
            const todayRows = employees.map((employee) => {
              const employeeRecord = todayRecords.find((record) =>
                attendanceBelongsToEmployee(record, employee)
              );
              return { employee, record: employeeRecord || null };
            }).filter(({ employee, record }) => {
              const search = attendanceSearch.trim().toLowerCase();
              if (!search) return true;

              return [
                employee.name,
                employee.id,
                employee.employeeDetails?.employeeId,
                employee.department
              ].some((value) => String(value || "").toLowerCase().includes(search))
              || String(record?.employeeName || "").toLowerCase().includes(search);
            });

            // Only dates before today are shown in the previous-history table.
            const previousRecords = allAttendance
              .filter((record) => record.date && record.date < today)
              .filter((record) => !historyDate || record.date === historyDate)
              .filter((record) => {
                const search = attendanceSearch.trim().toLowerCase();
                if (!search) return true;

                const matchedEmployee = employees.find((employee) =>
                  attendanceBelongsToEmployee(record, employee)
                );
                return [
                  record.employeeName,
                  record.employeeId,
                  matchedEmployee?.name,
                  matchedEmployee?.department,
                  matchedEmployee?.employeeDetails?.employeeId
                ].some((value) => String(value || "").toLowerCase().includes(search));
              })
              .sort((a, b) => `${b.date}-${b.checkIn}`.localeCompare(`${a.date}-${a.checkIn}`));
const checkedInCount = todayRows.filter(
  ({ record }) => Boolean(record?.checkIn)
).length;

const completedCount = todayRecords.filter(
  (record) => Boolean(record.checkOut)
).length;

// Active employees who have no attendance record today.
const missedCheckInEmployees = employees.filter((employee) => {
  const isActive =
    String(employee.status || "").toLowerCase() === "active";

  const hasCheckedIn = todayRecords.some((record) =>
    attendanceBelongsToEmployee(record, employee)
  );

  return isActive && !hasCheckedIn;
});

const attendanceCardEmployees = employees.filter((employee) => {
  const record = todayRecords.find((item) =>
    attendanceBelongsToEmployee(item, employee)
  );

  switch (attendanceCardFilter) {
    case "checkedIn":
      return Boolean(record?.checkIn);

    case "missed":
      return (
        String(employee.status || "").toLowerCase() === "active" &&
        !record
      );

    case "checkedOut":
      return Boolean(record?.checkIn && record?.checkOut);

    case "all":
      return true;

    default:
      return false;
  }
});

const attendanceCardTitle = {
  all: "All Employees",
  checkedIn: "Employees Checked In Today",
  missed: "Employees Who Missed Check-in",
  checkedOut: "Employees Checked Out Today",
};

const missedCheckInCount = missedCheckInEmployees.length;

            return (
              <div className="admin-attendance-module">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
                  <div>
                    <h5 className="fw-bold mb-1">Attendance Management</h5>
                    <p className="admin-muted mb-0">
                      View today's check-in/check-out details and previous attendance records.
                    </p>
                  </div>
                 
                </div>

               

<div className="row g-3 mb-4">

  {/* Total Employees */}
  <div className="col-sm-6 col-xl-3">
    <button
      type="button"
      className="admin-card admin-attendance-stat p-3 w-100 text-start"
      onClick={() => setAttendanceCardFilter("all")}
    >
      <span className="admin-muted small">Total Employees</span>
      <h3 className="mb-0 mt-2">{employees.length}</h3>
      <small className="admin-muted">Click to view employees</small>
    </button>
  </div>

  {/* Checked In Today */}
  <div className="col-sm-6 col-xl-3">
    <button
      type="button"
      className="admin-card admin-attendance-stat p-3 w-100 text-start"
      onClick={() => setAttendanceCardFilter("checkedIn")}
    >
      <span className="admin-muted small">Checked In Today</span>
      <h3 className="mb-0 mt-2">{checkedInCount}</h3>
      <small className="admin-muted">Click to view employees</small>
    </button>
  </div>

  {/* Missed Check-in */}
  <div className="col-sm-6 col-xl-3">
    <button
      type="button"
      className="admin-card admin-attendance-stat p-3 w-100 text-start"
      onClick={() => setAttendanceCardFilter("missed")}
    >
      <span className="admin-muted small">Missed Check-in</span>
      <h3 className="mb-0 mt-2 text-danger">{missedCheckInCount}</h3>
      <small className="admin-muted">Click to view employees</small>
    </button>
  </div>

  {/* Checked Out Today */}
  <div className="col-sm-6 col-xl-3">
    <button
      type="button"
      className="admin-card admin-attendance-stat p-3 w-100 text-start"
      onClick={() => setAttendanceCardFilter("checkedOut")}
    >
      <span className="admin-muted small">Checked Out Today</span>
      <h3 className="mb-0 mt-2">{completedCount}</h3>
      <small className="admin-muted">Click to view employees</small>
    </button>
  </div>

</div>



{/* Attendance Card Employee Details */}
{attendanceCardFilter !== null && (
  <div className="admin-card p-3 p-md-4 mb-4">

    <div className="d-flex justify-content-between align-items-center mb-3">
      <div>
        <h5 className="fw-bold mb-1">
          {attendanceCardTitle[attendanceCardFilter]}
        </h5>
        <p className="admin-muted small mb-0">
          {attendanceCardEmployees.length} employee records found.
        </p>
      </div>

      <button
        type="button"
        className="btn admin-outline-btn"
        onClick={() => setAttendanceCardFilter(null)}
      >
        Close
      </button>
    </div>

    {attendanceCardEmployees.length === 0 ? (
      <p className="admin-muted mb-0">
        No employee records found.
      </p>
    ) : (
      <MaterialReactTable
        columns={[
          {
            accessorKey: "employeeCode",
            header: "Employee Code",
            Cell: ({ row, cell }) => (
              <Link
                to={`/admin/employees/${row.original.id}?tab=Attendance`}
                className="employee-id-link"
              >
                {cell.getValue()}
              </Link>
            ),
          },
          { accessorKey: "name", header: "Employee Name" },
          { accessorKey: "email", header: "Email" },
          { accessorKey: "department", header: "Department" },
          { accessorKey: "designation", header: "Designation" },
          {
            accessorKey: "checkIn",
            header: "Check-in",
          },
          {
            accessorKey: "checkOut",
            header: "Check-out",
          },
          {
            accessorKey: "status",
            header: "Employee Status",
          },
        ]}
        data={attendanceCardEmployees.map((employee) => {
          const record = todayRecords.find((item) =>
            attendanceBelongsToEmployee(item, employee)
          );

          return {
            id: employee.id,
            employeeCode:
              employee.employeeDetails?.employeeId ||
              employee.employeeDetails?.employeeCode ||
              employee.employeeId ||
              employee.employeeCode ||
              employee.code ||
              "--",
            name: employee.name || "--",
            email: employee.email || "--",
            department: employee.department || "--",
            designation: employee.designation || "--",
            checkIn: record
              ? formatAttendanceTime(record.checkIn, record.checkInTime)
              : "--",
            checkOut: record
              ? formatAttendanceTime(record.checkOut, record.checkOutTime)
              : "--",
            status: employee.status || "--",
          };
        })}
        getRowId={(row) => String(row.id)}
        enableSorting
        enableColumnFilters
        enablePagination
        enableGlobalFilter
        initialState={{
          pagination: { pageSize: 5, pageIndex: 0 },
        }}
        muiTablePaperProps={{
          className: "admin-mrt-paper",
          sx: {
            backgroundColor: "var(--navy-light)",
            color: "black",
            border: "1px solid rgba(89, 242, 254, 0.15)",
            borderRadius: "12px",
            boxShadow: "none",
            overflow: "hidden",
          },
        }}
      />
    )}
  </div>
)}

{/* ==========================================
    TODAY'S EMPLOYEE ATTENDANCE
========================================== */}

<div className="admin-card p-3 p-md-4 mb-4">
  <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
    <div>
      <h5 className="fw-bold mb-1">Today's Employee Attendance</h5>
      <p className="admin-muted small mb-0">
        {new Date(`${today}T00:00:00`).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "long",
          year: "numeric"
        })}
      </p>
    </div>

    <button
      type="button"
      className="btn admin-outline-btn"
      onClick={loadAttendanceData}
      disabled={attendanceLoading}
    >
      <i className="bi bi-arrow-clockwise me-2"></i>
      {attendanceLoading ? "Refreshing..." : "Refresh"}
    </button>
  </div>

  <div className="mb-3">
    <input
      type="search"
      className="form-control admin-attendance-search"
      placeholder="Search by employee name, ID or department..."
      value={attendanceSearch}
      onChange={(event) => setAttendanceSearch(event.target.value)}
    />
  </div>

  {attendanceLoading ? (
    <p className="admin-muted mb-0">Loading attendance records...</p>
  ) : attendanceError ? (
    <div className="alert alert-danger mb-0">{attendanceError}</div>
  ) : (
    <MaterialReactTable
      columns={[
{
  accessorKey: "employeeCode",
  header: "Employee Code",
  Cell: ({ row, cell }) => (
    <Link
      to={`/admin/employees/${row.original.employeeUuid}?tab=Attendance`}
      className="employee-id-link"
      onClick={(event) => event.stopPropagation()}
    >
      {cell.getValue()}
    </Link>
  ),
},        { accessorKey: "employeeName", header: "Employee Name" },
        { accessorKey: "department", header: "Department" },
        { accessorKey: "checkIn", header: "Check-in" },
        { accessorKey: "checkOut", header: "Check-out" },
{
  accessorKey: "checkoutType",
  header: "Checkout Type",
},
{
  accessorKey: "earlyCheckoutReason",
  header: "Early Checkout Reason",
},
        { accessorKey: "workingHours", header: "Working Hours" },

        {
          accessorKey: "status",
          header: "Status",
          Cell: ({ cell }) => {
            const status = cell.getValue();

            return (
              <span
                className={`admin-attendance-status ${
                  status === "Working"
                    ? "is-working"
                    : status === "Completed"
                      ? "is-completed"
                      : status === "Unknown"
                        ? "unknown"
                        : "is-absent"
                }`}
              >
                {status}
              </span>
            );
          }
        }
      ]}
data={todayRows.map(({ employee, record }) => ({
  id: employee.id,
  employeeUuid: employee.id,

  employeeCode:
    employee.employeeDetails?.employeeId ||
    employee.employeeDetails?.employeeCode ||
    employee.employeeId ||
    employee.employeeCode ||
    employee.code ||
    "--",

  employeeName: employee.name || record?.employeeName || "--",
  department: employee.department || "--",

  checkIn: record
    ? formatAttendanceTime(record.checkIn, record.checkInTime)
    : "--",

  checkOut: record
  ? formatAttendanceTime(record.checkOut, record.checkOutTime)
  : "--",

checkoutType: record?.checkoutType === "early_checkout"
  ? "Early Checkout"
  : record?.checkOut
  ? "Normal"
  : "--",

earlyCheckoutReason: record?.earlyCheckoutReason || "--",

workingHours: record ? getWorkedDuration(record, true) : "--",
  status: getAttendanceStatus(record)
}))}
      getRowId={(row) => String(row.id)}
      enableSorting
      enableColumnFilters
      enablePagination
      enableGlobalFilter={false}
      initialState={{ pagination: { pageSize: 5, pageIndex: 0 } }}
      muiTablePaperProps={{
        className: "admin-mrt-paper",
        sx: {
          backgroundColor: "var(--navy-light)",
          color: "var(--white)",
          border: "1px solid rgba(89, 242, 254, 0.15)",
          borderRadius: "12px",
          boxShadow: "none",
          overflow: "hidden"
        }
      }}
      muiTopToolbarProps={{
        sx: {
          backgroundColor: "var(--navy-light)",
          color: "var(--white)",
          "& .MuiIconButton-root, & .MuiSvgIcon-root": { color: "var(--cyan)" },
          "& .MuiInputBase-root": { color: "var(--white)" },
          "& .MuiFormLabel-root": { color: "var(--muted)" }
        }
      }}
      muiBottomToolbarProps={{
        sx: {
          backgroundColor: "var(--navy-light)",
          color: "var(--white)",
          "& .MuiIconButton-root, & .MuiSvgIcon-root": { color: "var(--cyan)" },
          "& .MuiTablePagination-root, & .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows": { color: "var(--white)" },
          "& .MuiSelect-icon": { color: "var(--cyan)" }
        }
      }}
      muiTableHeadCellProps={{
        sx: {
          backgroundColor: "var(--navy)",
          color: "var(--cyan)",
          borderBottom: "1px solid var(--teal)",
          fontWeight: 700,
          fontSize: "12px",
          whiteSpace: "nowrap"
        }
      }}
      muiTableBodyCellProps={{
        sx: {
          backgroundColor: "var(--navy-light)",
          color: "var(--white)",
          borderBottom: "1px solid rgba(165, 186, 200, 0.15)",
          fontSize: "13px",
          whiteSpace: "nowrap"
        }
      }}
      muiTableBodyRowProps={{
        sx: {
          "&:hover td": {
            backgroundColor: "var(--teal)",
            color: "var(--white)"
          }
        }
      }}
    />
  )}
</div>

              <div className="admin-card p-3 p-md-4">
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
                    <div>
                      <h5 className="fw-bold mb-1">Previous Attendance History</h5>
                      <p className="admin-muted small mb-0">
                        Attendance records saved before today.
                      </p>
                    </div>
                    <div className="admin-history-filter">
                      <label className="form-label small mb-1" htmlFor="attendance-history-date">
                        Filter by date
                      </label>
                      <input
                        id="attendance-history-date"
                        type="date"
                        className="form-control"
                        value={historyDate}
                        max={today}
                        onChange={(event) => setHistoryDate(event.target.value)}
                      />
                    </div>
                  </div>

                  {attendanceLoading ? (
                    <p className="admin-muted mb-0">Loading previous history...</p>
                  ) : attendanceError ? (
                    <p className="admin-muted mb-0">History is unavailable until attendance data loads.</p>
                  ) : (
                    <MaterialReactTable
                      columns={[
                        { accessorKey: "dateLabel", header: "Date" },
{
  accessorKey: "employeeId",
  header: "Employee Code",
  Cell: ({ row, cell }) => (
    <Link
      to={`/admin/employees/${row.original.id}?tab=Attendance`}
      className="employee-id-link"
    >
      {cell.getValue()}
    </Link>
  ),
},                        { accessorKey: "employeeName", header: "Employee Name" },
                        { accessorKey: "checkIn", header: "Check-in" },
{
  accessorKey: "checkOut",
  header: "Check-out",
  Cell: ({ row }) => {
    const record = row.original;


    

    return record.checkOut
      ? formatAttendanceTime(record.checkOut)
      : record.checkIn
        ? "Unknown"
        : "--";
  },
},
{
  accessorKey: "checkoutType",
  header: "Checkout Type",
},
{
  accessorKey: "earlyCheckoutReason",
  header: "Early Checkout Reason",
},
                        { accessorKey: "workingHours", header: "Working Hours" },
                        {
                          accessorKey: "status",
                          header: "Status",
                          Cell: ({ cell }) => {
                            const status = cell.getValue();
                            return (
                              <span className={`admin-attendance-status ${
                                status === "Working" ? "is-working" :
                                status === "Completed" ? "is-completed" :
                                status === "Unknown" ? "unknown" : "is-absent"
                              }`}>
                                {status}
                              </span>
                            );
                          }
                        }
                      ]}
                      data={previousRecords.map((record) => {
                        const employee = employees.find((item) =>
                          attendanceBelongsToEmployee(record, item)
                        );
                        return {
                          id: record.id,
                          dateLabel: record.date
                            ? new Date(`${record.date}T00:00:00`).toLocaleDateString("en-IN")
                            : "--",
                          employeeId:
                            employee?.employeeDetails?.employeeId ||
                            employee?.employeeId ||
                            record.employeeCode ||
                            record.employeeId ||
                            "--",
                          employeeName: employee?.name || record.employeeName || "--",
                          checkIn: formatAttendanceTime(record.checkIn, record.checkInTime),

                         checkOut: formatAttendanceTime(record.checkOut, record.checkOutTime),

                      checkoutType: record.checkoutType === "early_checkout"
                    ? "Early Checkout"
                    : record.checkOut
                      ? "Normal"
                   : "--",

                    earlyCheckoutReason: record.earlyCheckoutReason || "--",

                    workingHours: getWorkedDuration(record, false),
                          status: getHistoryStatus(record)
                        };
                      })}
                      getRowId={(row) => String(row.id)}
                      enableSorting
                      enableColumnFilters
                      enablePagination
                      enableGlobalFilter={false}
                      initialState={{ pagination: { pageSize: 5, pageIndex: 0 } }}
                      muiTablePaperProps={{
                        className: "admin-mrt-paper",
                        sx: {
                          backgroundColor: "var(--navy-light)",
                          color: "var(--white)",
                          border: "1px solid rgba(89, 242, 254, 0.15)",
                          borderRadius: "12px",
                          boxShadow: "none",
                          overflow: "hidden"
                        }
                      }}
                      muiTopToolbarProps={{
                        sx: {
                          backgroundColor: "var(--navy-light)",
                          color: "var(--white)",
                          "& .MuiIconButton-root, & .MuiSvgIcon-root": { color: "var(--cyan)" },
                          "& .MuiInputBase-root": { color: "var(--white)" },
                          "& .MuiFormLabel-root": { color: "var(--muted)" }
                        }
                      }}
                      muiBottomToolbarProps={{
                        sx: {
                          backgroundColor: "var(--navy-light)",
                          color: "var(--white)",
                          "& .MuiIconButton-root, & .MuiSvgIcon-root": { color: "var(--cyan)" },
                          "& .MuiTablePagination-root, & .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows": { color: "var(--white)" },
                          "& .MuiSelect-icon": { color: "var(--cyan)" }
                        }
                      }}
                      muiTableHeadCellProps={{
                        sx: {
                          backgroundColor: "var(--navy)",
                          color: "var(--cyan)",
                          borderBottom: "1px solid var(--teal)",
                          fontWeight: 700,
                          fontSize: "12px",
                          whiteSpace: "nowrap"
                        }
                      }}
                      muiTableBodyCellProps={{
                        sx: {
                          backgroundColor: "var(--navy-light)",
                          color: "var(--white)",
                          borderBottom: "1px solid rgba(165, 186, 200, 0.15)",
                          fontSize: "13px",
                          whiteSpace: "nowrap"
                        }
                      }}
                      muiTableBodyRowProps={{
                        sx: {
                          "&:hover td": {
                            backgroundColor: "var(--teal)",
                            color: "var(--white)"
                          }
                        }
                      }}
                    />
                  )}
                </div>
              </div>
            );
          })()}

          {/* Other modules - to be developed */}
        
{/* Admin Leave Module */}
{activeModule === "Leaves" && <AdminLeave />}

{/* Admin Updates Module */}
{activeModule === "Updates" && <AdminUpdates />}

{/* Projects & Tasks Module */}
{["Projects", "Tasks"].includes(activeModule) && (
  <AdminProjectsTasks
    key={activeModule}
    initialTab={activeModule === "Tasks" ? "tasks" : "projects"}
  />
)}

{/* Admin Reports Module */}
{activeModule === "Reports" && <AdminReports />}

{/* Admin Employee Work Updates Module */}
{activeModule === "Daily Work Updates" && <AdminDailyWorkReports />}

{activeModule === "Leaves Reports" && <LeavesReports />}

{/* Other modules - to be developed */}
{![
  "Dashboard",
  "Employees",
  "Attendance",
  "Leaves",
  "Projects",
  "Tasks",
  "Reports",
    "Updates",
      "Daily Work Updates"


].includes(activeModule) && (
  <div className="card border-0 shadow-sm p-5 text-center">
    <i className="bi bi-tools fs-1 text-primary"></i>
    <h5 className="mt-3">{activeModule} Module</h5>
    <p className="text-muted mb-0">
      This module will be connected to JSON Server next.
    </p>
  </div>
)}


    </div>
  );
}

export default AdminDashboard;
