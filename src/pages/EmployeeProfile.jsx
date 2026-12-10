
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { MaterialReactTable } from "material-react-table";
import { api } from "../services/api";
import ReadMoreText from "../components/ReadMoreText";
import "./EmployeeProfile.css";

const tabs = [
    { name: "Attendance", icon: "bi-calendar-check" },
    { name: "Tasks", icon: "bi-check2-square" },
    { name: "Leaves", icon: "bi-calendar2-minus" },
    { name: "Work Reports", icon: "bi-journal-text" },
    { name: "Documents", icon: "bi-folder2-open" }
];

const API_URL = (
    import.meta.env.VITE_API_URL || "http://192.168.0.100:5000"
).replace(/\/$/, "");

// Convert database date into YYYY-MM-DD for date inputs
const getInputDate = (value) => {
    if (!value) return "";

    if (typeof value === "string") {
        const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
        if (match) return match[1];
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
};
const matchesDateRange = (value, fromDate, toDate) => {
    const recordDate = getInputDate(value);

    if (!recordDate) return false;
    if (fromDate && recordDate < fromDate) return false;
    if (toDate && recordDate > toDate) return false;

    return true;
};

// A leave is included when its leave period overlaps
// the selected From Date and To Date.
const matchesLeaveDateRange = (leave, fromDate, toDate) => {
    const leaveFrom = getInputDate(leave.from_date);
    const leaveTo = getInputDate(leave.to_date) || leaveFrom;

    if (!leaveFrom || !leaveTo) return false;

    if (fromDate && leaveTo < fromDate) return false;
    if (toDate && leaveFrom > toDate) return false;

    return true;
};
// ============================================
// ATTENDANCE HELPER FUNCTIONS
// ============================================

// Get today's date in YYYY-MM-DD format
const getTodayDate = () => {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
};

// Format timestamp into readable time
const formatAttendanceTime = (timestamp) => {
    if (!timestamp) return "--";

    return new Date(Number(timestamp)).toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
    });
};

const calculateWorkingHours = (record) => {
    if (!record.checkIn) return "--";

    // Do not calculate time for missed checkout records
    if (record.status === "missed_checkout") return "--";

    const startTime = Number(record.checkIn);

    // If employee has checked out, use checkout time.
    // Otherwise, calculate up to the current time.
    const endTime = record.checkOut
        ? Number(record.checkOut)
        : Date.now();

    let totalBreakTime = 0;

    (record.breaks || []).forEach((breakItem) => {
        if (!breakItem.start) return;

        const breakStart = Number(breakItem.start);

        // An unfinished break is calculated up to now.
        const breakEnd = breakItem.end
            ? Number(breakItem.end)
            : Date.now();

        totalBreakTime += Math.max(0, breakEnd - breakStart);
    });

    const workingMilliseconds = Math.max(
        0,
        endTime - startTime - totalBreakTime
    );

    const totalMinutes = Math.floor(
        workingMilliseconds / (1000 * 60)
    );

    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    return `${hours}h ${minutes}m`;
};

const formatWorkReportTime = (value) => {
    if (!value) return "--";

    const [hours, minutes] = String(value).split(":");
    const hour = Number(hours);

    if (Number.isNaN(hour)) return "--";

    const period = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 || 12;

    return `${displayHour}:${minutes || "00"} ${period}`;
};

const getWorkReportScreenshotUrl = (path) => {
    if (!path) return "";

    if (/^https?:\/\//i.test(path)) {
        return path;
    }

    return `${API_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}; 

function EmployeeProfile() {
    const { id } = useParams();
    // Read the requested profile tab from the URL
const [searchParams] = useSearchParams();

    const [employee, setEmployee] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [error, setError] = useState("");
    const [saveMessage, setSaveMessage] = useState("");
    const [photoError, setPhotoError] = useState(false);

const [activeTab, setActiveTab] = useState(() => {
    const requestedTab = searchParams.get("tab");

    // Open the requested tab when it is valid
    return tabs.some((tab) => tab.name === requestedTab)
        ? requestedTab
        : "Attendance";
});    // Employee leave history
const [employeeLeaves, setEmployeeLeaves] = useState([]);
const [leavesLoading, setLeavesLoading] = useState(false);
const [leavesError, setLeavesError] = useState("");
    // Employee task history
const [employeeTasks, setEmployeeTasks] = useState([]);
const [tasksLoading, setTasksLoading] = useState(false);
const [tasksError, setTasksError] = useState("");

    // Edit mode
    const [isEditMode, setIsEditMode] = useState(false);

    // Selected replacement photo
    const [newPhoto, setNewPhoto] = useState(null);
    const [photoPreview, setPhotoPreview] = useState("");
    const [attendanceRecords, setAttendanceRecords] = useState([]);
    const [attendanceLoading, setAttendanceLoading] = useState(false);
    const [attendanceError, setAttendanceError] = useState("");

// Task screenshot and attachment states
const [taskAttachments, setTaskAttachments] = useState({});
const [attachmentsLoading, setAttachmentsLoading] = useState(false);

// Screenshot gallery
const [screenshotPreview, setScreenshotPreview] = useState("");
const [screenshotAttachments, setScreenshotAttachments] = useState([]);
const [screenshotIndex, setScreenshotIndex] = useState(0);
const [screenshotZoom, setScreenshotZoom] = useState(1);
const [attachmentTaskLoading, setAttachmentTaskLoading] = useState({});
const [screenshotLoadingId, setScreenshotLoadingId] = useState(null);
const [screenshotError, setScreenshotError] = useState("");

// Attendance history date filters
const [attendanceFrom, setAttendanceFrom] = useState("");
const [attendanceTo, setAttendanceTo] = useState("");

// Task history date filters
const [historyFrom, setHistoryFrom] = useState("");
const [historyTo, setHistoryTo] = useState("");

// Leave history date filters
const [leaveFrom, setLeaveFrom] = useState("");
const [leaveTo, setLeaveTo] = useState("");
// Employee daily work report history
const [employeeWorkReports, setEmployeeWorkReports] = useState([]);
const [workReportsLoading, setWorkReportsLoading] = useState(false);
const [workReportsError, setWorkReportsError] = useState("");
const [workReportFrom, setWorkReportFrom] = useState("");
const [workReportTo, setWorkReportTo] = useState("");
const [selectedWorkReport, setSelectedWorkReport] = useState(null);

    // Editable employee form
    const [form, setForm] = useState({
        employeeId: "",
        name: "",
        email: "",
        phone: "",
        department: "",
        designation: "",
        dateOfBirth: "",
        bloodGroup: "",
        emergencyContact: "",
        address: "",
        joiningDate: "",
        panNumber: "",
        aadhaarNumber: ""
    });


    // Separate today's and previous attendance
    const todayDate = getTodayDate();

    const todayAttendance = attendanceRecords.filter(
        (record) => record.date === todayDate
    );

    const previousAttendance = attendanceRecords.filter(
        (record) => record.date < todayDate
    );
// Filter previous attendance history
const filteredPreviousAttendance = previousAttendance.filter((record) =>
    matchesDateRange(record.date, attendanceFrom, attendanceTo)
);

// Filter task history using Assigned Date
const filteredEmployeeTasks = employeeTasks.filter((task) =>
    matchesDateRange(task.assigned_at, historyFrom, historyTo)
);

// Filter leaves based on the leave period
const filteredEmployeeLeaves = employeeLeaves.filter((leave) =>
    matchesLeaveDateRange(leave, leaveFrom, leaveTo)
);
    // Today's attendance MRT columns
    const todayAttendanceColumns = [
        {
            accessorFn: (row) => formatAttendanceTime(row.checkIn),
            id: "checkIn",
            header: "Check In Time",
        },
        {
            accessorFn: (row) => formatAttendanceTime(row.checkOut),
            id: "checkOut",
            header: "Check Out Time",
        },
        {
    accessorFn: (row) =>
        row.checkoutType === "early_checkout"
            ? "Early Checkout"
            : row.checkOut
            ? "Normal"
            : "--",
    id: "checkoutType",
    header: "Checkout Type",
    size: 150,
},
{
    accessorFn: (row) =>
        row.checkoutType === "early_checkout"
            ? row.earlyCheckoutReason || "--"
            : "--",
    id: "earlyCheckoutReason",
    header: "Early Checkout Reason",
    size: 250,
},
        {
            accessorFn: (row) => calculateWorkingHours(row),
            id: "workingHours",
            header: "Total Working Hours",
        },
        {
            accessorKey: "status",
            header: "Status",
            Cell: ({ cell }) => {
                const status = cell.getValue();
                return status ? (
                    <span className={`attendance-status ${status}`}>
                        {status.replace("_", " ").toUpperCase()}
                    </span>
                ) : "--";
            },
        },
    ];

    // Previous attendance history MRT columns
    const historyAttendanceColumns = [
        {
            accessorKey: "date",
            header: "Date",
        },
        {
            accessorFn: (row) => formatAttendanceTime(row.checkIn),
            id: "checkIn",
            header: "Check In Time",
        },
        {
            accessorFn: (row) => formatAttendanceTime(row.checkOut),
            id: "checkOut",
            header: "Check Out Time",
        },
        {
    accessorFn: (row) =>
        row.checkoutType === "early_checkout"
            ? "Early Checkout"
            : row.checkOut
            ? "Normal"
            : "--",
    id: "checkoutType",
    header: "Checkout Type",
    size: 150,
},
{
    accessorFn: (row) =>
        row.checkoutType === "early_checkout"
            ? row.earlyCheckoutReason || "--"
            : "--",
    id: "earlyCheckoutReason",
    header: "Early Checkout Reason",
    size: 250,
},
        {
            accessorFn: (row) => calculateWorkingHours(row),
            id: "workingHours",
            header: "Total Working Hours",
        },
        {
            accessorKey: "status",
            header: "Status",
            Cell: ({ cell }) => {
                const status = cell.getValue();
                return status ? (
                    <span className={`attendance-status ${status}`}>
                        {status.replace("_", " ").toUpperCase()}
                    </span>
                ) : "--";
            },
        },
    ];

    // Employee task history MRT columns
const employeeTaskColumns = [
    {
        accessorKey: "task_name",
        header: "Task Name",
        size: 180,
    },
    {
        accessorKey: "projectName",
        header: "Project",
        Cell: ({ cell }) => cell.getValue() || "--",
    },
 {
  accessorKey: "assigned_at",
  header: "Assigned Date & Time",
  Cell: ({ cell }) => {
    const value = cell.getValue();

    if (!value) return "--";

    const date = new Date(value);

    if (isNaN(date.getTime())) return "--";

    return date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  },
},
    {
        accessorFn: (row) => formatDate(row.deadline),
        id: "deadline",
        header: "Deadline",
    },
  
{
    accessorKey: "employee_message",
    header: "Employee Update",
    size: 250,
    Cell: ({ cell }) => (
        <ReadMoreText
            text={cell.getValue()}
            maxLength={35}
        />
    ),
},


{
    accessorKey: "estimated_hours",
    header: "Estimated Hours",
    Cell: ({ cell }) => {
        const hours = Number(cell.getValue());

        return Number.isFinite(hours) && hours > 0
            ? `${hours}h`
            : "--";
    },
},
{
    accessorKey: "time_spent_seconds",
    header: "Actual Time",
    Cell: ({ cell, row }) => {
        const seconds = Number(
            cell.getValue() ?? row.original.total_time_seconds ?? 0
        );

        if (!seconds) return "--";

        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);

        return `${hours}h ${minutes}m`;
    },
},
{
    accessorFn: (row) => {
        const value = row.employee_submitted_at;

        if (!value) return "--";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) return "--";

        return date.toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
        });
    },
    id: "submittedDateTime",
    header: "Submitted Date & Time",
    size: 190,
},

    {
        id: "screenshots",
        header: "Screenshots",
        enableSorting: false,
        Cell: ({ row }) => {
            const taskId = row.original.id;
            const attachments = taskAttachments[taskId];
            const isLoading = attachmentTaskLoading[taskId];
            return (
                <button
                    type="button"
                    className="employee-task-screenshot-trigger"
                    disabled={isLoading}
                    onClick={() => handleLoadTaskAttachments(taskId)}
                >
                    {isLoading ? "Loading..." : attachments
                        ? attachments.length
                            ? `View ${attachments.length} screenshot${attachments.length === 1 ? "" : "s"}`
                            : "No screenshots"
                        : "Load screenshots"}
                </button>
            );
        },
    },
    {
        accessorKey: "status",
        header: "Status",
        Cell: ({ cell }) => {
            const status = cell.getValue() || "Pending";

            return (
                <span
                    className={`attendance-status ${status
                        .toLowerCase()
                        .replace(/\s+/g, "-")}`}
                >
                    {status}
                </span>
            );
        },
    },
];

const employeeWorkReportColumns = [
    {
        accessorKey: "report_date",
        header: "Report Date",
        Cell: ({ cell }) => formatDate(cell.getValue()),
    },
    {
        accessorKey: "submitted_at",
        header: "Submitted At",
        Cell: ({ cell }) => {
            const value = cell.getValue();
            return value
                ? new Date(value).toLocaleString("en-IN")
                : "--";
        },
    },
    {
        accessorKey: "department",
        header: "Department",
        Cell: ({ cell }) => cell.getValue() || "--",
    },
    {
        accessorKey: "designation",
        header: "Designation",
        Cell: ({ cell }) => cell.getValue() || "--",
    },
    {
        id: "entries",
        header: "Hourly Entries",
        Cell: ({ row }) => (
            <span className="work-update-entry-count">
            {row.original.entries?.length || 0} / 9            </span>
        ),
    },
    {
        id: "action",
        header: "Action",
        enableSorting: false,
        Cell: ({ row }) => (
    <button
    type="button"
    className="work-update-view-btn"
    onClick={() => setSelectedWorkReport(row.original)}
>
    <i className="bi bi-eye me-1"></i>
    View 9 Reports
</button>
        ),
    },
];
    // Load employee profile
    const loadEmployee = async () => {
        try {
            setLoading(true);
            setError("");

            const data = await api.getEmployeeById(id);

            const employeeData = data.employee || data;

            setEmployee(employeeData);
            setPhotoError(false);

        } catch (err) {
            console.error("Employee Profile Error:", err);
            setError(err.message || "Unable to load employee profile.");
        } finally {
            setLoading(false);
        }
    };
    // Fetch attendance whenever the Attendance tab is opened
    useEffect(() => {
        if (activeTab !== "Attendance" || !id) return;

        let isCurrent = true;

        const fetchAttendance = async () => {
            try {
                setAttendanceLoading(true);
                setAttendanceError("");

const records = await api.getEmployeeAttendance(id);
setAttendanceRecords(records);                

                if (isCurrent) {
                    setAttendanceRecords(records);
                }
            } catch (err) {
                console.error("Employee Attendance Error:", err);
                if (isCurrent) {
                    setAttendanceError(
                        err.message || "Unable to load attendance records"
                    );
                }
            } finally {
                if (isCurrent) {
                    setAttendanceLoading(false);
                }
            }
        };

        fetchAttendance();

        return () => {
            isCurrent = false;
        };
    }, [activeTab, id]);

    // Fetch employee task history when the Tasks tab is opened.
// Screenshot metadata is fetched only when the admin opens a task gallery.
useEffect(() => {
    if (activeTab !== "Tasks" || !id) return;
    let isCurrent = true;
    const fetchEmployeeTasks = async () => {
        try {
            setTasksLoading(true);
            setTasksError("");
            const records = await api.getAdminEmployeeTasks(id);
            if (isCurrent) {
                setEmployeeTasks(Array.isArray(records) ? records : []);
                setTaskAttachments({});
            }
        } catch (error) {
            console.error("Employee Task History Error:", error);
            if (isCurrent) setTasksError(error.message || "Unable to load employee tasks.");
        } finally {
            if (isCurrent) setTasksLoading(false);
        }
    };
    fetchEmployeeTasks();
    return () => { isCurrent = false; };
}, [activeTab, id]);

    useEffect(() => {
        loadEmployee();
    }, [id]);
    // Fetch leave history for the selected employee

// Fetch leave history for the selected employee
useEffect(() => {
    const loadEmployeeLeaves = async () => {
        try {
            setLeavesLoading(true);
            setLeavesError("");

            // Fetch leave records using the existing Admin API
            const allLeaves = await api.getAllLeaves();

            // Keep only records belonging to this employee
            const filteredLeaves = allLeaves.filter(
                (leave) => String(leave.employee_id) === String(id)
            );

            setEmployeeLeaves(filteredLeaves);

        } catch (error) {
            console.error("Employee Leave History Error:", error);

            setLeavesError(
                error.message || "Unable to load employee leave history."
            );
        } finally {
            setLeavesLoading(false);
        }
    };

    if (id) {
        loadEmployeeLeaves();
    }
}, [id]);

// Fetch daily work reports for the selected employee
useEffect(() => {
    if (activeTab !== "Work Reports" || !id) return;

    let isCurrent = true;

    const loadWorkReports = async () => {
        try {
            setWorkReportsLoading(true);
            setWorkReportsError("");

            const response = await api.getAllWorkUpdates({
                employeeId: id,
                fromDate: workReportFrom || undefined,
                toDate: workReportTo || undefined,
            });

            if (isCurrent) {
                setEmployeeWorkReports(
                    Array.isArray(response.data) ? response.data : []
                );
            }
        } catch (error) {
            console.error("Employee Work Reports Error:", error);

            if (isCurrent) {
                setWorkReportsError(
                    error.message || "Unable to load employee work reports."
                );
            }
        } finally {
            if (isCurrent) setWorkReportsLoading(false);
        }
    };

    loadWorkReports();

    return () => {
        isCurrent = false;
    };
}, [activeTab, id, workReportFrom, workReportTo]);

// Automatically activate the tab requested in the URL
useEffect(() => {
    const requestedTab = searchParams.get("tab");

    if (tabs.some((tab) => tab.name === requestedTab)) {
        setActiveTab(requestedTab);
    }
}, [searchParams]);


    // Populate form using existing employee details
    const openEditMode = () => {
        if (!employee) return;

        setForm({
            employeeId: employee.employeeCode || employee.employeeId || "",
            name: employee.name || "",
            email: employee.email || "",
            phone: employee.phone || "",
            department: employee.department || "",
            designation: employee.designation || "",
            dateOfBirth: getInputDate(employee.dateOfBirth),
            bloodGroup: employee.bloodGroup || "",
            emergencyContact: employee.emergencyContact || "",
            address: employee.address || "",
            joiningDate: getInputDate(employee.joiningDate),
            panNumber: employee.panNumber || "",
            aadhaarNumber: employee.aadhaarNumber || ""
        });

        setNewPhoto(null);
        setPhotoPreview("");
        setSaveMessage("");
        setIsEditMode(true);
    };

    // Handle form input changes
    const handleChange = (e) => {
        const { name, value } = e.target;

        setForm((previous) => ({
            ...previous,
            [name]: value
        }));
    };

    // Handle replacement photo
    const handlePhotoChange = (e) => {
        const file = e.target.files?.[0];

        if (!file) return;

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/jpg",
            "image/webp"
        ];

        if (!allowedTypes.includes(file.type)) {
            setSaveMessage("Please select a valid image file.");
            e.target.value = "";
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            setSaveMessage("Photo size must be less than 5 MB.");
            e.target.value = "";
            return;
        }

        setSaveMessage("");
        setNewPhoto(file);

        setPhotoPreview(URL.createObjectURL(file));
    };

    // Cancel editing
    const handleCancelEdit = () => {
        setIsEditMode(false);
        setNewPhoto(null);
        setPhotoPreview("");
        setSaveMessage("");
    };

    // Save employee changes
    const handleSaveChanges = async (e) => {
        e.preventDefault();

        setSaveMessage("");

        try {
            setSaving(true);

            if (
                !form.name.trim() ||
                !form.email.trim() ||
                !form.phone.trim() ||
                !form.employeeId.trim() ||
                !form.department.trim() ||
                !form.designation.trim()
            ) {
                setSaveMessage("Please fill all required fields.");
                return;
            }

            // Create multipart FormData
            const formData = new FormData();

            formData.append("name", form.name.trim());
            formData.append("email", form.email.trim().toLowerCase());
            formData.append("phone", form.phone.trim());

            formData.append("employeeId", form.employeeId.trim());
            formData.append("department", form.department.trim());
            formData.append("designation", form.designation.trim());

            formData.append("dateOfBirth", form.dateOfBirth);
            formData.append("bloodGroup", form.bloodGroup);
            formData.append("emergencyContact", form.emergencyContact.trim());

            formData.append("address", form.address.trim());
            formData.append("joiningDate", form.joiningDate);

            formData.append("panNumber", form.panNumber.trim().toUpperCase());
            formData.append("aadhaarNumber", form.aadhaarNumber.trim());

            // Attach new photo only if selected
            if (newPhoto) {
                formData.append("photo", newPhoto);
            }

            // Use existing Node.js + MySQL update API
            await api.updateEmployee(employee.id, formData);

            // Reload updated profile from backend
            const updatedData = await api.getEmployeeById(id);
            const updatedEmployee = updatedData.employee || updatedData;

            setEmployee(updatedEmployee);

            setIsEditMode(false);
            setNewPhoto(null);
            setPhotoPreview("");
            setPhotoError(false);

            setSaveMessage("Employee profile updated successfully!");

        } catch (err) {
            console.error("Employee Profile Update Error:", err);

            setSaveMessage(
                err.message || "Unable to update employee profile."
            );
        } finally {
            setSaving(false);
        }
    };

    // Load screenshot metadata on demand for the selected task.
const handleLoadTaskAttachments = async (taskId) => {
    if (Object.prototype.hasOwnProperty.call(taskAttachments, taskId)) {
        const cached = taskAttachments[taskId] || [];
        if (cached.length) openTaskScreenshotGallery(cached, 0);
        return;
    }
    try {
        setAttachmentTaskLoading((prev) => ({ ...prev, [taskId]: true }));
        setScreenshotError("");
        const attachments = await api.getAdminTaskAttachments(taskId);
        setTaskAttachments((prev) => ({ ...prev, [taskId]: attachments || [] }));
        if (attachments?.length) openTaskScreenshotGallery(attachments, 0);
    } catch (error) {
        console.error("Task attachment metadata error:", error);
        setScreenshotError(error.message || "Unable to load task screenshots.");
    } finally {
        setAttachmentTaskLoading((prev) => ({ ...prev, [taskId]: false }));
    }
};

const openTaskScreenshotGallery = async (attachments, index = 0) => {
    setScreenshotAttachments(attachments || []);
    setScreenshotIndex(index);
    setScreenshotZoom(1);
    await handleViewTaskScreenshot(attachments[index]);
};

const handleViewTaskScreenshot = async (attachment) => {
    if (!attachment) return;
    try {
        setScreenshotError("");
        setScreenshotLoadingId(attachment.id);
        const blob = await api.viewAdminTaskAttachment(attachment.id);
        const url = URL.createObjectURL(blob);
        setScreenshotPreview((previous) => {
            if (previous) URL.revokeObjectURL(previous);
            return url;
        });
    } catch (error) {
        console.error("Task Screenshot Error:", error);
        setScreenshotError(error.message || "Unable to open this screenshot.");
    } finally {
        setScreenshotLoadingId(null);
    }
};

const navigateScreenshot = async (direction) => {
    const nextIndex = screenshotIndex + direction;
    if (nextIndex < 0 || nextIndex >= screenshotAttachments.length) return;
    setScreenshotIndex(nextIndex);
    setScreenshotZoom(1);
    await handleViewTaskScreenshot(screenshotAttachments[nextIndex]);
};

const closeScreenshotPreview = () => {
    setScreenshotPreview((current) => {
        if (current) URL.revokeObjectURL(current);
        return "";
    });
    setScreenshotAttachments([]);
    setScreenshotIndex(0);
    setScreenshotZoom(1);
    setScreenshotError("");
};

    const formatDate = (value) => {
        if (!value) return "Not provided";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) return value;

        return date.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    };

    const maskValue = (value) => {
        if (!value) return "Not provided";

        const text = String(value);

        return `${"*".repeat(Math.max(0, text.length - 4))}${text.slice(-4)}`;
    };

    if (loading) {
        return (
            <div className="employee-profile-state">
                <div className="spinner-border text-info" />
                <p>Loading employee profile...</p>
            </div>
        );
    }

    if (error || !employee) {
        return (
            <div className="employee-profile-state">
                <i className="bi bi-exclamation-circle fs-2"></i>
                <h5>Unable to load employee</h5>
                <p>{error || "Employee record not found."}</p>

                <Link to="/admin/dashboard" className="btn profile-back-btn">
                    Back to Employees
                </Link>
            </div>
        );
    }

    const photoUrl = employee.photoPath
        ? `${API_URL}${employee.photoPath}`
        : "";

    const employeeCode =
        employee.employeeCode || employee.employeeId || "N/A";

    return (
        <div className="employee-profile-page">

            {/* Page heading */}
            <div className="profile-top-heading">
                <Link to="/admin/dashboard" className="profile-back-btn">
                    <i className="bi bi-arrow-left me-2"></i>
                    Back to Employees
                </Link>

                <h3>
                    {isEditMode ? "Edit Employee Profile" : "Employee Profile"}
                </h3>
            </div>

            {/* Success / error message */}
            {saveMessage && (
                <div className="alert alert-info mt-3" role="alert">
                    {saveMessage}
                </div>
            )}

            {/* EDIT MODE */}
            {isEditMode ? (

                <form onSubmit={handleSaveChanges}>
                    <div className="profile-info-card mt-3">

                        <div className="profile-info-heading mb-4">
                            <div className="profile-info-icon personal">
                                <i className="bi bi-pencil-square"></i>
                            </div>

                            <h5>Edit Employee Information</h5>
                        </div>

                        {/* Photo */}
                        <div className="mb-4">
                            <label className="form-label">
                                Employee Photo
                            </label>

                            <div className="d-flex align-items-center gap-3 flex-wrap">

                                {photoPreview ? (
                                    <img
                                        src={photoPreview}
                                        alt="New employee preview"
                                        className="employee-edit-photo"
                                    />
                                ) : photoUrl && !photoError ? (
                                    <img
                                        src={photoUrl}
                                        alt="Current employee"
                                        className="employee-edit-photo"
                                        onError={() => setPhotoError(true)}
                                    />
                                ) : (
                                    <div className="profile-photo-placeholder">
                                        <i className="bi bi-person-circle"></i>
                                    </div>
                                )}

                                <input
                                    type="file"
                                    className="form-control"
                                    accept="image/png,image/jpeg,image/webp"
                                    onChange={handlePhotoChange}
                                />
                            </div>

                            <small className="text-secondary">
                                Optional. JPG, PNG or WEBP. Maximum 5 MB.
                            </small>
                        </div>

                        <div className="row g-3">

                            <div className="col-md-6">
                                <label className="form-label">Employee Code *</label>
                                <input
                                    type="text"
                                    className="form-control"
                                    name="employeeId"
                                    value={form.employeeId}
                                    onChange={handleChange}
                                    required
                                />
                            </div>

                            <div className="col-md-6">
                                <label className="form-label">Employee Name *</label>
                                <input
                                    type="text"
                                    className="form-control"
                                    name="name"
                                    value={form.name}
                                    onChange={handleChange}
                                    required
                                />
                            </div>

                            <div className="col-md-6">
                                <label className="form-label">Email *</label>
                                <input
                                    type="email"
                                    className="form-control"
                                    name="email"
                                    value={form.email}
                                    onChange={handleChange}
                                    required
                                />
                            </div>

                            <div className="col-md-6">
                                <label className="form-label">Phone *</label>
                                <input
                                    type="tel"
                                    className="form-control"
                                    name="phone"
                                    value={form.phone}
                                    onChange={handleChange}
                                    required
                                />
                            </div>

                            <div className="col-md-6">
                                <label className="form-label">Department *</label>
                                <input
                                    type="text"
                                    className="form-control"
                                    name="department"
                                    value={form.department}
                                    onChange={handleChange}
                                    required
                                />
                            </div>

                            <div className="col-md-6">
                                <label className="form-label">Designation *</label>
                                <input
                                    type="text"
                                    className="form-control"
                                    name="designation"
                                    value={form.designation}
                                    onChange={handleChange}
                                    required
                                />
                            </div>

                            <div className="col-md-6">
                                <label className="form-label">Date of Birth</label>
                                <input
                                    type="date"
                                    className="form-control"
                                    name="dateOfBirth"
                                    value={form.dateOfBirth}
                                    onChange={handleChange}
                                />
                            </div>

                            <div className="col-md-6">
                                <label className="form-label">Blood Group</label>
                                <select
                                    className="form-select"
                                    name="bloodGroup"
                                    value={form.bloodGroup}
                                    onChange={handleChange}
                                >
                                    <option value="">Select Blood Group</option>
                                    {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map(group => (
                                        <option key={group} value={group}>
                                            {group}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="col-md-6">
                                <label className="form-label">Emergency Contact</label>
                                <input
                                    type="tel"
                                    className="form-control"
                                    name="emergencyContact"
                                    value={form.emergencyContact}
                                    onChange={handleChange}
                                />
                            </div>

                            <div className="col-md-6">
                                <label className="form-label">Joining Date</label>
                                <input
                                    type="date"
                                    className="form-control"
                                    name="joiningDate"
                                    value={form.joiningDate}
                                    onChange={handleChange}
                                />
                            </div>

                            <div className="col-12">
                                <label className="form-label">Address</label>
                                <textarea
                                    className="form-control"
                                    rows="3"
                                    name="address"
                                    value={form.address}
                                    onChange={handleChange}
                                />
                            </div>

                            <div className="col-md-6">
                                <label className="form-label">PAN Number</label>
                                <input
                                    type="text"
                                    className="form-control"
                                    name="panNumber"
                                    value={form.panNumber}
                                    onChange={handleChange}
                                    maxLength="10"
                                />
                            </div>

                            <div className="col-md-6">
                                <label className="form-label">Aadhaar Number</label>
                                <input
                                    type="text"
                                    className="form-control"
                                    name="aadhaarNumber"
                                    value={form.aadhaarNumber}
                                    onChange={handleChange}
                                    maxLength="12"
                                />
                            </div>

                        </div>

                        {/* Form actions */}
                        <div className="d-flex justify-content-end gap-2 mt-4">

                            <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={handleCancelEdit}
                                disabled={saving}
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                className="btn btn-primary"
                                disabled={saving}
                            >
                                {saving ? (
                                    <>
                                        <span className="spinner-border spinner-border-sm me-2"></span>
                                        Saving...
                                    </>
                                ) : (
                                    <>
                                        <i className="bi bi-check-circle me-2"></i>
                                        Save Changes
                                    </>
                                )}
                            </button>

                        </div>
                    </div>
                </form>

            ) : (

                /* VIEW MODE */
                <>
                    <div className="row g-3">

                        {/* Left employee card */}
                        <div className="col-xl-3 col-lg-4">
                            <div className="profile-person-card">

                                <div className="profile-photo-wrapper">
                                    {photoUrl && !photoError ? (
                                        <img
                                            className="profile-photo"
                                            src={photoUrl}
                                            alt={`${employee.name} profile`}
                                            onError={() => setPhotoError(true)}
                                        />
                                    ) : (
                                        <div className="profile-photo-placeholder">
                                            <i className="bi bi-person-circle"></i>
                                        </div>
                                    )}

                                    <span
                                        className={`profile-active-badge ${
                                            employee.status === "inactive" ? "inactive" : ""
                                        }`}
                                    >
                                        {employee.status || "Active"}
                                    </span>
                                </div>

                                <h4>{employee.name}</h4>
                                <p className="profile-code">{employeeCode}</p>

                                <p className="profile-designation">
                                    {employee.designation || "Designation not provided"}
                                </p>

                                <span className="profile-department-badge">
                                    {employee.department || "Department not provided"}
                                </span>

                                <div className="profile-contact-list">
                                    <p>
                                        <i className="bi bi-envelope"></i>
                                        <span>{employee.email || "Not provided"}</span>
                                    </p>
                                    <p>
                                        <i className="bi bi-telephone"></i>
                                        <span>{employee.phone || "Not provided"}</span>
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    className="btn profile-edit-btn"
                                    onClick={openEditMode}
                                >
                                    <i className="bi bi-pencil-square me-2"></i>
                                    Edit Profile
                                </button>

                            </div>
                        </div>

                        {/* Right information cards */}
                        <div className="col-xl-9 col-lg-8">
                            <div className="row g-3">

                                <div className="col-md-6">
                                    <InfoCard
                                        title="Personal Details"
                                        icon="bi-person-fill"
                                        iconClass="personal"
                                        items={[
                                            ["Employee ID", employeeCode],
                                            ["Date of Birth", formatDate(employee.dateOfBirth)],
                                            ["Blood Group", employee.bloodGroup],
                                            ["Emergency Contact", employee.emergencyContact]
                                        ]}
                                    />
                                </div>

                                <div className="col-md-6">
                                    <InfoCard
                                        title="Contact Details"
                                        icon="bi-telephone-fill"
                                        iconClass="contact"
                                        items={[
                                            ["Email", employee.email],
                                            ["Phone", employee.phone],
                                            ["Address", employee.address]
                                        ]}
                                    />
                                </div>

                                <div className="col-md-6">
                                    <InfoCard
                                        title="Work Details"
                                        icon="bi-briefcase-fill"
                                        iconClass="work"
                                        items={[
                                            ["Department", employee.department],
                                            ["Designation", employee.designation],
                                            ["Joining Date", formatDate(employee.joiningDate)],
                                            ["Status", employee.status || "Active"]
                                        ]}
                                    />
                                </div>

                                <div className="col-md-6">
                                    <InfoCard
                                        title="Identity Details"
                                        icon="bi-shield-lock-fill"
                                        iconClass="identity"
                                        items={[
                                            ["PAN Number", maskValue(employee.panNumber)],
                                            ["Aadhaar Number", maskValue(employee.aadhaarNumber)]
                                        ]}
                                    />
                                </div>

                            </div>
                        </div>
                    </div>

                    {/* Existing employee modules */}
                    <section className="profile-modules-card">

                        <div className="profile-tabs">
                            {tabs.map((tab) => (
                                <button
                                    key={tab.name}
                                    type="button"
                                    className={`profile-tab ${
                                        activeTab === tab.name ? "active" : ""
                                    }`}
                                    onClick={() => setActiveTab(tab.name)}
                                >
                                    <i className={`bi ${tab.icon}`}></i>
                                    {tab.name}
                                </button>
                            ))}
                        </div>

                     <div className="profile-tab-content" key={activeTab}>
                      {activeTab === "Attendance" ? (

                   <div className="employee-attendance-section">

        {/* =================================
            TODAY'S ATTENDANCE
        ================================== */}

        <div className="attendance-table-container">

            <div className="attendance-section-heading">
                <div>
                    <h5>Today's Attendance</h5>
                    {/* <p>Employee attendance details for today</p> */}
                </div>

                {/* <span className="attendance-record-count">
                    {todayAttendance.length} Record(s)
                </span> */}
            </div>

            {attendanceLoading ? (
                <p className="attendance-message">
                    Loading today's attendance...
                </p>
            ) : (
                <MaterialReactTable
                    columns={todayAttendanceColumns}
                    data={todayAttendance}

                    enableColumnActions={false}
                    enableColumnFilters={false}
                    enableDensityToggle={false}
                    enableFullScreenToggle={false}
                    enableHiding={false}
                    enableGlobalFilter={false}
                    enablePagination={false}
                    enableSorting={false}

                    renderEmptyRowsFallback={() => (
                        <div className="attendance-empty">
                            No attendance recorded today.
                        </div>
                    )}

                 muiTablePaperProps
                    muiTableHeadCellProps={{
                        sx: {
                            backgroundColor: "#16465d",
                            color: "#48d9ee",
                            fontWeight: 600,
                            fontSize: "13px",
                            borderBottom: "1px solid #24536a",
                        },
                    }}

                    muiTableBodyCellProps={{
                        sx: {
                            backgroundColor: "#0d3043",
                            color: "#ffffff",
                            fontSize: "13px",
                            borderBottom: "1px solid #24536a",
                        },
                    }}

                    muiTableBodyRowProps={{
                        sx: {
                            "&:hover td": {
                                backgroundColor: "#16465d",
                            },
                        },
                    }}
                />
            )}

        </div>


        {/* =================================
            PREVIOUS ATTENDANCE HISTORY
        ================================== */}

        <div className="attendance-table-container">

    <div className="attendance-section-heading attendance-heading-row">

    <div>
        <h5>Previous Attendance History</h5>
        {/* <p>Complete attendance records of this employee</p> */}
    </div>

    <HistoryDateFilter
        fromDate={attendanceFrom}
        toDate={attendanceTo}
        onFromChange={setAttendanceFrom}
        onToChange={setAttendanceTo}
        onClear={() => {
            setAttendanceFrom("");
            setAttendanceTo("");
        }}
    />

</div>

            {attendanceLoading ? (
                
                <p className="attendance-message">
                    Loading attendance history...
                </p>
                
            ) : (
                
                <MaterialReactTable
                    columns={historyAttendanceColumns}
                    data={filteredPreviousAttendance}

                    enableColumnActions={false}
                    enableColumnFilters={true}
                    enableDensityToggle={false}
                    enableFullScreenToggle={false}
                    enableHiding={false}
                    enableGlobalFilter={true}
                    enablePagination={true}
                    enableSorting={true}

                    initialState={{
                        pagination: {
                            pageIndex: 0,
                            pageSize: 5,
                        },
                    }}

                    renderEmptyRowsFallback={() => (
                        <div className="attendance-empty">
                            No previous attendance history.
                        </div>
                    )}

                  muiTablePaperProps
                    muiTableHeadCellProps={{
                        sx: {
                            backgroundColor: "#16465d",
                            color: "#48d9ee",
                            fontWeight: 600,
                            fontSize: "13px",
                            borderBottom: "1px solid #24536a",
                        },
                    }}

                    muiTableBodyCellProps={{
                        sx: {
                            backgroundColor: "#0d3043",
                            color: "#ffffff",
                            fontSize: "13px",
                            borderBottom: "1px solid #24536a",
                        },
                    }}

                    muiTableBodyRowProps={{
                        sx: {
                            "&:hover td": {
                                backgroundColor: "#16465d",
                            },
                        },
                    }}
                />
            )}

        </div>

        {/* Error message */}
        {attendanceError && (
            <p className="text-danger mt-3">
                {attendanceError}
            </p>
        )}

    </div>

) : (

   <div className="profile-tab-content" key={activeTab}>

{activeTab === "Tasks" ? (
    <div className="employee-task-history">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <div>
                <h5 className="mb-1">Employee Task History</h5>
                <p className="text-secondary mb-0">
                    Assigned tasks, employee updates and time spent.
                </p>
            </div>
            <HistoryDateFilter
    fromDate={historyFrom}
    toDate={historyTo}
    onFromChange={setHistoryFrom}
    onToChange={setHistoryTo}
    onClear={() => {
        setHistoryFrom("");
        setHistoryTo("");
    }}
/>

            <span className="badge bg-info text-dark">
                {employeeTasks.length} Tasks
            </span>
        </div>

        {tasksLoading ? (
            <p className="text-info">Loading employee task history...</p>
        ) : tasksError ? (
            <p className="text-danger">{tasksError}</p>
        ) : (
            <MaterialReactTable
                columns={employeeTaskColumns}
                data={filteredEmployeeTasks}
                enableColumnActions={false}
                enableColumnFilters={true}
                enableDensityToggle={false}
                enableFullScreenToggle={false}
                enableHiding={false}
                enableGlobalFilter={true}
                enablePagination={true}
                enableSorting={true}
                initialState={{
                    pagination: {
                        pageIndex: 0,
                        pageSize: 5,
                    },
                }}
                renderEmptyRowsFallback={() => (
                    <div className="attendance-empty">
                        No tasks found for this employee.
                    </div>
                )}
                muiTableHeadCellProps={{
                    sx: {
                        backgroundColor: "#16465d",
                        color: "#48d9ee",
                        fontWeight: 600,
                        fontSize: "13px",
                        borderBottom: "1px solid #24536a",
                    },
                }}
                muiTableBodyCellProps={{
                    sx: {
                        backgroundColor: "#0d3043",
                        color: "#ffffff",
                        fontSize: "13px",
                        borderBottom: "1px solid #24536a",
                        whiteSpace: "normal",
                    },
                }}
                muiTableBodyRowProps={{
                    sx: {
                        "&:hover td": {
                            backgroundColor: "#16465d",
                        },
                    },
                }}
            />
        )}

        {screenshotError && (
            <p className="text-danger mt-3" role="alert">{screenshotError}</p>
        )}

        {screenshotPreview && (
            <div className="employee-task-screenshot-overlay" onClick={closeScreenshotPreview}>
                <section className="employee-task-screenshot-modal" role="dialog" aria-modal="true"
                    aria-label="Task screenshot gallery" onClick={(event) => event.stopPropagation()}>
                    <header className="employee-task-screenshot-header">
                        <div>
                            <span className="employee-task-screenshot-eyebrow">TASK SUBMISSION</span>
                            <h5 className="mb-1">Screenshot gallery</h5>
                            <small>Image {screenshotIndex + 1} of {screenshotAttachments.length}</small>
                        </div>
                        <button type="button" className="employee-task-gallery-close"
                            onClick={closeScreenshotPreview} aria-label="Close gallery">
                            <i className="bi bi-x-lg" />
                        </button>
                    </header>
                    <div className="employee-task-screenshot-toolbar">
                        <button type="button" className="employee-task-gallery-btn"
                            disabled={screenshotIndex === 0 || Boolean(screenshotLoadingId)}
                            onClick={() => navigateScreenshot(-1)}>
                            <i className="bi bi-chevron-left" /> Previous
                        </button>
                        <div className="employee-task-zoom-group">
                            <button type="button" className="employee-task-gallery-btn"
                                disabled={screenshotZoom <= 0.5}
                                onClick={() => setScreenshotZoom((v) => Math.max(0.5, +(v - 0.25).toFixed(2)))}>
                                <i className="bi bi-dash-lg" />
                            </button>
                            <span>{Math.round(screenshotZoom * 100)}%</span>
                            <button type="button" className="employee-task-gallery-btn"
                                disabled={screenshotZoom >= 3}
                                onClick={() => setScreenshotZoom((v) => Math.min(3, +(v + 0.25).toFixed(2)))}>
                                <i className="bi bi-plus-lg" />
                            </button>
                            <button type="button" className="employee-task-gallery-btn reset"
                                onClick={() => setScreenshotZoom(1)}>Reset</button>
                        </div>
                        <button type="button" className="employee-task-gallery-btn"
                            disabled={screenshotIndex >= screenshotAttachments.length - 1 || Boolean(screenshotLoadingId)}
                            onClick={() => navigateScreenshot(1)}>
                            Next <i className="bi bi-chevron-right" />
                        </button>
                    </div>
                    <div className="employee-task-screenshot-stage">
                        {screenshotLoadingId ? (
                            <div className="employee-task-gallery-loading">
                                <span className="spinner-border spinner-border-sm text-info" />
                                <span>Loading screenshot...</span>
                            </div>
                        ) : (
                            <img src={screenshotPreview} alt={`Task screenshot ${screenshotIndex + 1}`}
                                className="employee-task-screenshot-image"
                                style={{ transform: `scale(${screenshotZoom})` }} />
                        )}
                    </div>
                    {screenshotError && <p className="text-danger mt-2 mb-0">{screenshotError}</p>}
                </section>
            </div>
        )}
    </div>
    ) : activeTab === "Work Reports" ? (

    <div className="employee-task-history employee-work-report-history">

        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-3">
            <div>
                <h5 className="mb-1">Employee Work Report History</h5>
                <p className="mb-0">
                    Daily work submissions and hourly activity history.
                </p>
            </div>

            <HistoryDateFilter
                fromDate={workReportFrom}
                toDate={workReportTo}
                onFromChange={setWorkReportFrom}
                onToChange={setWorkReportTo}
                onClear={() => {
                    setWorkReportFrom("");
                    setWorkReportTo("");
                }}
            />
        </div>

        {workReportsLoading ? (
            <p className="text-info">Loading work report history...</p>
        ) : workReportsError ? (
            <p className="text-danger">{workReportsError}</p>
        ) : (
            <MaterialReactTable
                columns={employeeWorkReportColumns}
                data={employeeWorkReports}
                enableColumnActions
                enableColumnFilters
                enableDensityToggle={false}
                enableFullScreenToggle
                enableHiding
                enableGlobalFilter
                enablePagination
                enableSorting
                initialState={{
                    pagination: {
                        pageIndex: 0,
                        pageSize: 5,
                    },
                }}
                muiTablePaperProps={{ elevation: 0 }}
                muiTableHeadCellProps={{
                    sx: {
                        backgroundColor: "#16465d",
                        color: "#48d9ee",
                        fontWeight: 600,
                        fontSize: "13px",
                        borderBottom: "1px solid #24536a",
                    },
                }}
                muiTableBodyCellProps={{
                    sx: {
                        backgroundColor: "#0d3043",
                        color: "#ffffff",
                        fontSize: "13px",
                        borderBottom: "1px solid #24536a",
                    },
                }}
                muiTableBodyRowProps={{
                    sx: { "&:hover td": { backgroundColor: "#16465d" } },
                }}
                renderEmptyRowsFallback={() => (
                    <div className="attendance-empty">
                        No daily work reports found for this employee.
                    </div>
                )}
            />
        )}



{/* Employee Daily Work Report Modal */}
{selectedWorkReport &&
    createPortal(
        <div
            className="employee-work-report-overlay"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    setSelectedWorkReport(null);
                }
            }}
        >
            <section
                className="employee-work-report-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="employee-work-report-title"
            >
                {/* Header */}
                <header className="employee-work-report-header">
                    <div>
                        <span className="employee-work-report-eyebrow">
                            EMPLOYEE REPORT
                        </span>

                        <h5 id="employee-work-report-title">
                            Daily Work Report
                        </h5>

                        <p>
                            {employee?.name || "Employee"} · {employeeCode}
                        </p>
                    </div>

                    <button
                        type="button"
                        className="employee-work-report-close"
                        onClick={() => setSelectedWorkReport(null)}
                        aria-label="Close report"
                    >
                        <i className="bi bi-x-lg"></i>
                    </button>
                </header>

                {/* Report summary */}
                <div className="employee-work-report-meta">
                    <div>
                        <small>Report Date</small>
                        <strong>
                            {formatDate(selectedWorkReport.report_date)}
                        </strong>
                    </div>

                    <div>
                        <small>Submitted At</small>
                        <strong>
                            {selectedWorkReport.submitted_at
                                ? new Date(
                                    selectedWorkReport.submitted_at
                                ).toLocaleString("en-IN")
                                : "--"}
                        </strong>
                    </div>

                    <div>
                        <small>Department</small>
                        <strong>
                            {selectedWorkReport.department ||
                                employee?.department || "--"}
                        </strong>
                    </div>

                    <div>
                        <small>Designation</small>
                        <strong>
                            {selectedWorkReport.designation ||
                                employee?.designation || "--"}
                        </strong>
                    </div>
                </div>

                {/* Hourly details */}
                <main className="employee-work-report-body">
                    <h6>Hourly Work Details</h6>

                      {Array.from({ length: 9 }, (_, index) => {                        
                        const startHour = index + 10;

                        const entry = (
                            selectedWorkReport.entries || []
                        ).find((item) => {
                            const hour = Number(
                                String(item.start_time || "").slice(0, 2)
                            );

                            return hour === startHour;
                        });

                        const screenshot = entry?.screenshot
                            ? (
                                /^https?:\/\//i.test(entry.screenshot)
                                    ? entry.screenshot
                                    : `${API_URL}${
                                        entry.screenshot.startsWith("/")
                                            ? ""
                                            : "/"
                                    }${entry.screenshot}`
                            )
                            : "";

                        const formatHour = (hour) => {
                            const displayHour = hour % 12 || 12;
                            const period = hour >= 12 ? "PM" : "AM";

                            return `${displayHour}:00 ${period}`;
                        };

                        return (
                            <article
                                className="employee-work-report-row"
                                key={entry?.id || startHour}
                            >
                                <div className="employee-work-report-time">
                                    <strong>{formatHour(startHour)}</strong>

                                    <small>
                                        to {formatHour(startHour + 1)}
                                    </small>

                                    {index === 9 && (
                                        <span className="employee-work-report-optional">
                                            Optional
                                        </span>
                                    )}
                                </div>

                                <div className="employee-work-report-description">
                                    {entry?.description ||
                                        "No description submitted."}
                                </div>

                                <div className="employee-work-report-action">
                                    {screenshot ? (
                                        <a
                                            href={screenshot}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="employee-work-report-screenshot-btn"
                                        >
                                            <i className="bi bi-image"></i>
                                            View Screenshot
                                        </a>
                                    ) : (
                                        <span className="employee-work-report-no-image">
                                            No screenshot
                                        </span>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                </main>

                {/* Footer */}
                <footer className="employee-work-report-footer">
                    <span>
                     {selectedWorkReport.entries?.length || 0} of 9 hourly entries
                    </span>

                    <button
                        type="button"
                        onClick={() => setSelectedWorkReport(null)}
                    >
                        Close Report
                    </button>
                </footer>
            </section>
        </div>,
        document.body
    )}


    </div>
) : activeTab === "Leaves" ? (
    <div className="w-100">

      {/* Leave History Heading */}
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div>
          <h5 className="mb-1">Employee Leave History</h5>
          <p className="text-secondary mb-0">
            Leave applications and their current status.
          </p>
        </div>

        <HistoryDateFilter
    fromDate={leaveFrom}
    toDate={leaveTo}
    onFromChange={setLeaveFrom}
    onToChange={setLeaveTo}
    onClear={() => {
        setLeaveFrom("");
        setLeaveTo("");
    }}
/>

        <span className="badge bg-info text-dark">
          {employeeLeaves.length} Records
        </span>
      </div>

      {/* Loading */}
      {leavesLoading ? (
        <p className="text-info">Loading leave history...</p>

      ) : leavesError ? (

        <p className="text-danger">{leavesError}</p>

      ) : filteredEmployeeLeaves.length === 0 ? (

        <div className="text-center py-4">
          <i className="bi bi-calendar-x fs-1 text-secondary"></i>
          <p className="mt-2 mb-0">
            No leave applications found for this employee.
          </p>
        </div>

      ) : (

        <div className="table-responsive">

          <table className="table table-dark table-hover align-middle">

            <thead>
              <tr>
                <th>From Date</th>
                <th>To Date</th>
                <th>Days</th>
                <th>Reason</th>
                <th>Applied Date</th>
                <th>Status</th>
                {/* <th>Admin Remarks</th> */}
              </tr>
            </thead>

            <tbody>
              {employeeLeaves.map((leave) => (

                <tr key={leave.id}>

                  <td>{formatDate(leave.from_date)}</td>

                  <td>{formatDate(leave.to_date)}</td>

                  <td>{leave.total_days}</td>

                  <td>{leave.reason || "--"}</td>

                  <td>
                    {formatDate(leave.created_at)}
                  </td>

                  <td>
                    <span
                      className={`badge ${
                        leave.status === "Approved"
                          ? "bg-success"
                          : leave.status === "Rejected"
                          ? "bg-danger"
                          : "bg-warning text-dark"
                      }`}
                    >
                      {leave.status}
                    </span>
                  </td>

                  {/* <td>{leave.admin_remarks || "--"}</td> */}

                </tr>

              ))}
            </tbody>

          </table>

        </div>
      )}

    </div>

  ) : (

    
    /* Other profile tabs */
    <>
      <div className="profile-coming-icon">
        <i className={`bi ${
          tabs.find((tab) => tab.name === activeTab)?.icon
        }`}></i>
      </div>

      <h5>{activeTab}</h5>

      <p>
        {activeTab} information for this employee will be updated soon.
      </p>

      <span>Coming Soon</span>
    </>

  )}

</div>
)}
</div>

                    </section>
                </>
            )}

        </div>
    );
}
function HistoryDateFilter({
    fromDate,
    toDate,
    onFromChange,
    onToChange,
    onClear,
}) {
    return (
        <div className="profile-history-filters">
            <div className="profile-date-field">
                <label>From</label>
                <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => onFromChange(e.target.value)}
                />
            </div>

            <div className="profile-date-field">
                <label>To</label>
                <input
                    type="date"
                    value={toDate}
                    min={fromDate || undefined}
                    onChange={(e) => onToChange(e.target.value)}
                />
            </div>

            <button
                type="button"
                className="profile-date-clear"
                onClick={onClear}
            >
                Clear
            </button>
        </div>
    );
}
// Reusable information card
function InfoCard({ title, icon, iconClass, items }) {
    return (
        <div className="profile-info-card">
            <div className="profile-info-heading">
                <div className={`profile-info-icon ${iconClass}`}>
                    <i className={`bi ${icon}`}></i>
                </div>

                <h5>{title}</h5>
            </div>

            <div className="profile-info-list">
                {items.map(([label, value]) => (
                    <div className="profile-info-row" key={label}>
                        <span>{label}</span>
                        <strong>{value || "Not provided"}</strong>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default EmployeeProfile;
