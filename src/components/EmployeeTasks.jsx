
import { useEffect, useState } from "react";
import { MaterialReactTable } from "material-react-table";
import { api } from "../services/api";
import { createPortal } from "react-dom";
import "./EmployeeTaks.css";

const getStatusClass = (status) =>
  (status || "Pending").toLowerCase().replace(/\s+/g, "-");

const mapTask = (task) => ({
  ...task,
  id: task.id,
  taskName: task.task_name || task.taskName || "",
  description: task.description || "",
  projectName: task.projectName || task.project_name || "",
  assignedAt: task.assigned_at || task.assignedAt || null,
  deadline: task.deadline || "",
  status: task.status || "Pending",
  employeeMessage:
    task.employee_message || task.employeeMessage || "",
});
// Returns a YYYY-MM-DD date key without changing the date
const getTaskDateKey = (value) => {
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



const ReadMoreText = ({ text, maxLength = 35 }) => {
  const [showModal, setShowModal] = useState(false);

  if (!text) return "-";

  const content = String(text);
  const isLong = content.length > maxLength;

  return (
    <>
      <div className="read-more-cell">
        <span>
          {isLong
            ? `${content.slice(0, maxLength)}...`
            : content}
        </span>

        {isLong && (
          <button
            type="button"
            className="read-more-btn"
            onClick={(event) => {
              event.stopPropagation();
              setShowModal(true);
            }}
          >
            Read more
          </button>
        )}
      </div>

      {showModal &&
        createPortal(
          <div
            className="task-description-overlay"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setShowModal(false);
              }
            }}
          >
            <div
              className="task-description-modal"
              role="dialog"
              aria-modal="true"
            >
              <div className="task-description-header">
                <h5>Complete Task Description</h5>

                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                >
                  &times;
                </button>
              </div>

              <div className="task-description-content">
                {content}
              </div>

              <div className="task-description-footer">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};


const EmployeeTasks = ({ employeeId, checkedOut, checkedIn }) => {
  const [tasks, setTasks] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingTaskId, setSavingTaskId] = useState(null);
  const [successMessage, setSuccessMessage] = useState("");
  // Previous task history date filters
const [historyFrom, setHistoryFrom] = useState("");
const [historyTo, setHistoryTo] = useState("");
  // Task completion screenshots
const [screenshots, setScreenshots] = useState({});
const [taskAttachments, setTaskAttachments] = useState({});
const [attachmentLoadingTaskId, setAttachmentLoadingTaskId] = useState(null);
const [taskToast, setTaskToast] = useState(null);
const [workUpdateTask, setWorkUpdateTask] = useState(null);
  const loadTasks = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await api.getEmployeeTasks();
      const assignedTasks = data.map(mapTask);

      setTasks(assignedTasks);

      const initialDrafts = {};
      assignedTasks.forEach((task) => {
        initialDrafts[task.id] = {
          message: task.employeeMessage || "",
        };
      });

      setDrafts(initialDrafts);
    } catch (err) {
      console.error("Unable to load employee tasks:", err);
      setError(err.message || "Unable to load assigned tasks.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);
  
  useEffect(() => {
  if (!taskToast) return;

  const timer = setTimeout(() => {
    setTaskToast(null);
  }, 3500);

  return () => clearTimeout(timer);
}, [taskToast]);

// Today's date
const todayDateKey = getTaskDateKey(new Date());

// Tasks that are not yet completed
const activeTaskStatuses = [
  "Pending",
  "On Hold",
  "Hold",
  "In Progress",
];

// 1. Previous unfinished tasks
const previousPendingTasks = tasks.filter((task) => {
  const taskDate = getTaskDateKey(task.assignedAt);

  return (
    (!taskDate || taskDate < todayDateKey) &&
    activeTaskStatuses.includes(task.status)
  );
});

// 2. Today's unfinished tasks
const todayTasks = tasks.filter((task) => {
  const taskDate = getTaskDateKey(task.assignedAt);

  return (
    taskDate === todayDateKey &&
    activeTaskStatuses.includes(task.status)
  );
});

// 3. Completed tasks from all dates
const completedTasks = tasks.filter(
  (task) => task.status === "Completed"
);

// Apply date filters to completed history
const filteredCompletedTasks = completedTasks.filter((task) => {
  const taskDate = getTaskDateKey(task.assignedAt);

  if (historyFrom && (!taskDate || taskDate < historyFrom)) {
    return false;
  }

  if (historyTo && (!taskDate || taskDate > historyTo)) {
    return false;
  }

  return true;
});

  const handleMessageChange = (taskId, value) => {
    setDrafts((previous) => ({
      ...previous,
      [taskId]: {
        ...previous[taskId],
        message: value,
      },
    }));
  };
 
  // Handle screenshot selection for each task
const handleScreenshotChange = (taskId, files) => {
  const selectedFiles = Array.from(files || []);

  if (selectedFiles.length > 5) {
    setError("You can upload a maximum of 5 screenshots.");
    return;
  }

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
  ];

  const invalidFile = selectedFiles.find(
    (file) => !allowedTypes.includes(file.type)
  );

  if (invalidFile) {
    setError("Only JPG, PNG and WebP screenshots are allowed.");
    return;
  }

  const oversizedFile = selectedFiles.find(
    (file) => file.size > 5 * 1024 * 1024
  );

  if (oversizedFile) {
    setError("Each screenshot must be 5 MB or smaller.");
    return;
  }

  setError("");

  setScreenshots((previous) => ({
    ...previous,
    [taskId]: selectedFiles,
  }));
};

// Load screenshot details for a completed task
const handleLoadTaskAttachments = async (taskId) => {
  try {
    setAttachmentLoadingTaskId(taskId);

    const attachments = await api.getMyTaskAttachments(taskId);

    setTaskAttachments((previous) => ({
      ...previous,
      [taskId]: attachments,
    }));
  } catch (err) {
    setError(err.message || "Unable to load task screenshots.");
  } finally {
    setAttachmentLoadingTaskId(null);
  }
};

// Open an uploaded screenshot
const handleViewTaskScreenshot = async (attachment) => {
  // Open a blank tab immediately from the button click
  const newWindow = window.open("about:blank", "_blank");

  if (!newWindow) {
    setError("Please allow pop-ups to view screenshots.");
    return;
  }

  try {
    const blob = await api.viewMyTaskAttachment(attachment.id);
    const imageUrl = URL.createObjectURL(blob);

    newWindow.location.href = imageUrl;

    // Release the temporary browser URL later
    setTimeout(() => URL.revokeObjectURL(imageUrl), 60000);
  } catch (err) {
    newWindow.close();
    setError(err.message || "Unable to open screenshot.");
  }
};
  const updateTaskInTable = (updatedTask) => {
    const mappedTask = mapTask(updatedTask);

    setTasks((previous) =>
      previous.map((task) =>
        String(task.id) === String(mappedTask.id)
          ? mappedTask
          : task
      )
    );
  };

 
const handleTaskAction = async (task, action) => {
if (!checkedIn || checkedOut) {
  setTaskToast({
    type: "warning",
    message: "You cannot perform task actions after Logging out. Please continue tomorrow."
  });
  return;
}
  // =====================================
  // PREVENT MULTIPLE ACTIVE TASKS
  // =====================================
  if (action === "start") {
    const activeTask = tasks.find(
      (item) =>
        String(item.id) !== String(task.id) &&
        item.status === "In Progress"
    );

    if (activeTask) {
      setTaskToast({
        type: "warning",
        message: `Please pause or submit "${activeTask.taskName}" before starting another task.`,
      });

      return;
    }
  }

  try {
    setSavingTaskId(task.id);
    setError("");
    setSuccessMessage("");
    setTaskToast(null);

    let response;

    // =====================================
    // START TASK
    // =====================================
    if (action === "start") {
      response = await api.startMyTask(task.id);
    }

    // =====================================
    // PAUSE TASK
    // =====================================
    else if (action === "pause") {
      response = await api.pauseMyTask(task.id);
    }

    // =====================================
    // SUBMIT / COMPLETE TASK
    // =====================================
   else if (action === "submit") {
  const message = drafts[task.id]?.message?.trim() || "";
  const selectedScreenshots = screenshots[task.id] || [];

  // Validate work description
  if (!message) {
    setTaskToast({
      type: "warning",
      message: "Please enter a description of the work you completed before submitting.",
    });
    return;
  }

  // Validate screenshots
  if (selectedScreenshots.length === 0) {
    setTaskToast({
      type: "warning",
      message: "Please upload at least one task screenshot before submitting.",
    });
    return;
  }

  const formData = new FormData();

  formData.append("employeeMessage", message);

  selectedScreenshots.forEach((file) => {
    formData.append("screenshots", file);
  });

  response = await api.submitMyTask(task.id, formData);
}

    // =====================================
    // UPDATE TASK TABLE
    // =====================================
    const updatedTask =
      response?.task || response?.data || response;

    if (updatedTask?.id) {
      updateTaskInTable(updatedTask);
    } else {
      await loadTasks();
    }

    // =====================================
    // SUCCESS MESSAGE
    // =====================================
 // SUCCESS MESSAGE
const messages = {
  start: "Task started successfully.",
  pause: "Task paused successfully. You can now start another task.",
  submit: "Task completed and submitted successfully.",
};

if (action === "submit") {
  setTaskToast({
    type: "success",
    message: messages.submit,
  });
  setSuccessMessage("");
} else {
  setSuccessMessage(messages[action]);
}
    setSuccessMessage(messages[action]);
    if (action === "submit") {
  setWorkUpdateTask(null);
}

    // Clear screenshots after successful submission
    if (action === "submit") {
      setScreenshots((previous) => {
        const updated = { ...previous };
        delete updated[task.id];
        return updated;
      });
    }

  } catch (err) {
    console.error("Task action failed:", err);
    setError(err.message || "Unable to update task. Please try again.");
  } finally {
    setSavingTaskId(null);
  }
};



const columns = [
  // 1. DATE
 {
  accessorKey: "assignedAt",
  header: "Assigned Date & Time",
  size: 190,
  Cell: ({ cell }) => {
    const value = cell.getValue();

    return value
      ? new Date(value).toLocaleString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        })
      : "Not specified";
  },
},

  // 2. TASK DETAILS
{
  accessorKey: "taskName",
  header: "Task Details",
  size: 240,
  Cell: ({ row }) => (
    <div className="employee-mrt-task-details">
      <strong>{row.original.taskName}</strong>

      <ReadMoreText
        text={row.original.description || "No description provided."}
        maxLength={35}
      />
    </div>
  ),
},


  // 3. PROJECT
  {
    accessorKey: "projectName",
    header: "Project",
    size: 150,
    Cell: ({ cell }) => cell.getValue() || "N/A",
  },

  // 4. DEADLINE
  {
    accessorKey: "deadline",
    header: "Deadline",
    size: 120,
    Cell: ({ cell }) => {
      const value = cell.getValue();
      return value ? String(value).slice(0, 10) : "Not specified";
    },
  },

  // 5. ESTIMATED HOURS
{
  id: "estimatedHours",
  header: "Estimated Hours",
  size: 130,
  accessorFn: (row) =>
    row.estimated_hours ?? row.estimatedHours ?? null,
  Cell: ({ cell }) => {
    const hours = Number(cell.getValue());

    return Number.isFinite(hours) && hours > 0
      ? `${hours}h`
      : "--";
  },
},

// 6. ACTUAL TIME
{
  id: "actualTime",
  header: "Actual Time",
  size: 130,
  accessorFn: (row) =>
    row.time_spent_seconds ?? row.total_time_seconds ?? 0,
  Cell: ({ cell }) => {
    const seconds = Number(cell.getValue());

    if (!seconds) return "--";

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    return `${hours}h ${minutes}m`;
  },
},

{
  id: "submittedAt",
  header: "Submitted Date & Time",
  size: 190,
  accessorFn: (row) =>
    row.employee_submitted_at || row.employeeSubmittedAt || null,
  Cell: ({ cell }) => {
    const value = cell.getValue();

    return value
      ? new Date(value).toLocaleString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        })
      : "--";
  },
},

{
  id: "screenshots",
  header: "Screenshots",
  size: 180,
  enableSorting: false,
  Cell: ({ row }) => {
    const task = row.original;
    const attachments = taskAttachments[task.id] || [];
    const isLoading = attachmentLoadingTaskId === task.id;

    return (
      <div className="employee-task-history-screenshots">
        <button
          type="button"
          className="employee-task-screenshot-view"
          disabled={isLoading}
          onClick={() => handleLoadTaskAttachments(task.id)}
        >
          {isLoading ? "Loading..." : "Load Screenshots"}
        </button>

        {attachments.length > 0 && (
          <div className="employee-task-screenshot-list">
            {attachments.map((attachment) => (
              <button
                type="button"
                key={attachment.id}
                onClick={() => handleViewTaskScreenshot(attachment)}
              >
                View {attachment.file_name}
              </button>
            ))}
          </div>
        )}

        {taskAttachments[task.id]?.length === 0 && (
          <small>No screenshots uploaded</small>
        )}
      </div>
    );
  },
},

  // 5. STATUS
{
  accessorKey: "status",
  header: "Status",
  size: 140,
  Cell: ({ cell }) => {
    const status = cell.getValue();

    const statusClass = {
      Pending: "task-status-pending",
      "In Progress": "task-status-progress",
      "On Hold": "task-status-hold",
      Hold: "task-status-hold",
      Completed: "task-status-completed",
    }[status] || "task-status-default";

    return (
      <span className={`task-status-pill ${statusClass}`}>
        {status}
      </span>
    );
  },
},

// WORK UPDATE - OPEN MODAL
{
  id: "employeeMessage",
  header: "Work Update",
  size: 175,
  enableSorting: false,

  Cell: ({ row }) => {
    const task = row.original;

    return (
      <button
  type="button"
  className="employee-work-update-open-btn"
  onClick={() => {
    if (!checkedIn || checkedOut) {
      setTaskToast({
        type: "warning",
        message:
          "You cannot add task updates after Logout. Please continue tomorrow.",
      });
      return;
    }

    setWorkUpdateTask(task);
  }}
>
  <i className="bi bi-pencil-square"></i>
  Add Work Update
</button>
    );
  },
},

  // 7. ACTION
{
  id: "action",
  header: "Action",
  size: 210,
  enableSorting: false,
  enableColumnFilter: false,

  Cell: ({ row }) => {
    const task = row.original;
    const status = task.status;
    const isSaving = savingTaskId === task.id;

    if (status === "Completed") {
      return <span>Submitted</span>;
    }

    return (
      <div className="employee-task-actions">

        {(status === "Pending") && (
          <button
            type="button"
            className="employee-task-submit task-action-start"
            disabled={isSaving || !checkedIn || checkedOut}            
            onClick={() => handleTaskAction(task, "start")}
          >
            {isSaving ? "Please wait..." : "Start"}
          </button>
        )}

        {(status === "On Hold" || status === "Hold") && (
          <button
            type="button"
            className="employee-task-submit task-action-resume"
             disabled={isSaving || !checkedIn || checkedOut}            
             onClick={() => handleTaskAction(task, "start")}
          >
            {isSaving ? "Please wait..." : "Resume"}
          </button>
        )}

        {status === "In Progress" && (
          <>
            <button
              type="button"
              className="employee-task-submit task-action-pause"
              disabled={isSaving || !checkedIn || checkedOut}              
              onClick={() => handleTaskAction(task, "pause")}
            >
              {isSaving ? "Please wait..." : "Pause"}
            </button>

            <button
              type="button"
              className="employee-task-submit task-action-submit"
             disabled={isSaving}
             onClick={() => {
  if (!checkedIn || checkedOut) {
    setTaskToast({
      type: "warning",
      message:
        "You cannot add task updates after checking out. Please continue tomorrow.",
    });
    return;
  }

  setWorkUpdateTask(task);
}}
            >
              Submit
            </button>
          </>
        )}

      </div>
    );
  },
},
];

// Read-only columns for completed task history
// Keep Action and Work Update as the first two columns
const reorderedColumns = [
  columns.find((column) => column.id === "action"),
  columns.find((column) => column.id === "employeeMessage"),

  ...columns.filter(
    (column) =>
      column.id !== "action" &&
      column.id !== "employeeMessage"
  ),
];

// Shared Material React Table settings
const taskTableOptions = {
  getRowId: (row) => String(row.id),

  enableSorting: true,
  enableColumnFilters: true,
  enableGlobalFilter: true,
  enablePagination: true,
  enableDensityToggle: false,
  enableFullScreenToggle: false,

  // Keep the Action column fixed on the left
enablePinning: true,

initialState: {
  density: "comfortable",

  columnPinning: {
    left: ["action", "employeeMessage"],
  },

  pagination: {
    pageIndex: 0,
    pageSize: 5,
  },
},

  muiTableHeadCellProps: {
    sx: {
      backgroundColor: "#0C3045",
      color: "#59F2FE",
      fontSize: "12px",
      fontWeight: 700,
      borderBottom: "1px solid #59F2FE55",
      whiteSpace: "nowrap",
      "& .MuiSvgIcon-root": {
        color: "#FFFFFF !important",
        opacity: 1,
      },
      "& .MuiIconButton-root": {
        color: "#FFFFFF !important",
      },
    },
  },

  muiTableBodyCellProps: {
    sx: {
      backgroundColor: "#08202F",
      color: "#E8F5FA",
      fontSize: "13px",
      borderBottom: "1px solid #59F2FE35",
      whiteSpace: "nowrap",
    },
  },

  muiTableBodyRowProps: {
    sx: {
      "&:nth-of-type(even) td": {
        backgroundColor: "#0A2637",
      },
      "&:hover td": {
        backgroundColor: "#10384A !important",
      },
      "&:last-child td": {
        borderBottom: "none",
      },
    },
  },
};

// PREVIOUS TASK HISTORY - READ-ONLY COLUMNS
const historyColumns = columns.filter(
  (column) =>
    column.id !== "employeeMessage" &&
    column.id !== "action"
);


  if (loading) {
    return <div className="emp-card">Loading your tasks...</div>;
  }

  if (error && tasks.length === 0) {
    return <div className="emp-card">{error}</div>;
  }

  return (
    
    <div className="emp-card employee-tasks-card">
      {taskToast && (
  <div className={`employee-task-toast ${taskToast.type}`}>
    <span className="employee-task-toast-icon">!</span>

    <div>
      <strong>
  {taskToast.type === "success"
    ? "Task Submitted"
    : "Task Action Required"}
</strong>
      <p>{taskToast.message}</p>
    </div>

    <button
      type="button"
      onClick={() => setTaskToast(null)}
      aria-label="Close notification"
    >
      &times;
    </button>
  </div>
)}
      <h3>My Assigned Tasks</h3>
      {/* WORK UPDATE MODAL */}
{workUpdateTask && (
  <div
    className="employee-work-update-overlay"
    onMouseDown={(e) => {
      if (e.target === e.currentTarget && !savingTaskId) {
        setWorkUpdateTask(null);
      }
    }}
  >
    <div
      className="employee-work-update-modal"
      role="dialog"
      aria-modal="true"
    >
      {/* Header */}
      <div className="employee-work-update-modal-header">
        <div>
          <h3>Submit Work Update</h3>
          <p>{workUpdateTask.taskName}</p>
        </div>

        <button
          type="button"
          className="employee-work-update-close"
          disabled={savingTaskId === workUpdateTask.id}
          onClick={() => setWorkUpdateTask(null)}
        >
          &times;
        </button>
      </div>

      {/* Task details */}
      <div className="employee-work-update-task-info">
        <div>
          <small>Project</small>
          <strong>{workUpdateTask.projectName || "N/A"}</strong>
        </div>

        <div>
          <small>Task Description</small>
          <p>
            {workUpdateTask.description ||
              "No task description provided."}
          </p>
        </div>
      </div>

      {/* Work description */}
      <div className="employee-work-update-field">
        <label>Describe Your Work Progress *</label>

        <textarea
          rows={4}
          placeholder="Describe the work you completed..."
          value={drafts[workUpdateTask.id]?.message || ""}
          onChange={(e) =>
            handleMessageChange(workUpdateTask.id, e.target.value)
          }
        />
      </div>

      {/* Screenshot upload */}
      <div className="employee-work-update-field">
        <label>Upload Task Screenshots *</label>

        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={(e) =>
            handleScreenshotChange(
              workUpdateTask.id,
              e.target.files
            )
          }
        />

        <small>
          At least 1 screenshot required. Maximum 5 images, 5 MB each.
        </small>

        {screenshots[workUpdateTask.id]?.length > 0 && (
          <div className="employee-work-update-selected-files">
            {screenshots[workUpdateTask.id].map((file, index) => (
              <p key={`${file.name}-${index}`}>
                <i className="bi bi-image"></i> {file.name}
              </p>
            ))}
          </div>
        )}
      </div>

      {/* Validation message */}
      {taskToast?.type === "warning" && (
        <p className="employee-work-update-validation">
          {taskToast.message}
        </p>
      )}

      {/* Footer */}
      <div className="employee-work-update-modal-footer">
        <button
          type="button"
          className="employee-work-update-cancel"
          disabled={savingTaskId === workUpdateTask.id}
          onClick={() => setWorkUpdateTask(null)}
        >
          Cancel
        </button>

        <button
          type="button"
          className="employee-work-update-submit"
          disabled={
             savingTaskId === workUpdateTask.id ||
             !checkedIn ||
             checkedOut
          }
          onClick={() =>
            handleTaskAction(workUpdateTask, "submit")
          }
        >
          {savingTaskId === workUpdateTask.id
            ? "Submitting..."
            : "Submit Task"}
        </button>
      </div>
    </div>
  </div>
)}

      {error && <p className="task-error">{error}</p>}

      {successMessage && (
        <div className="task-success-alert">
          <span>{successMessage}</span>
          <button
            type="button"
            onClick={() => setSuccessMessage("")}
            className="task-alert-close"
            aria-label="Close alert"
          >
            &times;
          </button>
        </div>
      )}


{tasks.length === 0 ? (
  <p>No tasks have been assigned to you yet.</p>
) : (
  <div className="employee-tasks-history-section">
{/* =================================
    1. PENDING PREVIOUS TASKS
================================== */}

{previousPendingTasks.length > 0 && (
  <div className="employee-mtr-card">

    <div className="employee-mtr-heading">
      <div>
        <h3>Pending Previous Tasks</h3>
        <p>Unfinished tasks from previous days</p>
      </div>

      <span className="employee-mtr-count">
        {previousPendingTasks.length} Records
      </span>
    </div>

   <div className="employee-mrt-wrapper">
  <MaterialReactTable
  columns={reorderedColumns}
  data={previousPendingTasks}
  {...taskTableOptions}
  muiTablePaperProps={{
    className: "employee-tasks-dark-mrt",
    elevation: 0,
  }}
/>
</div>

  </div>
)}


    {/* =================================
        2. TODAY'S TASKS
    ================================== */}

    <div className="employee-mtr-card">

      <div className="employee-mtr-heading">
        <div>
          <h3>Today's Tasks</h3>
          <p>Unfinished tasks assigned today</p>
        </div>

        <span className="employee-mtr-count">
          {todayTasks.length} Records
        </span>
      </div>

      {todayTasks.length === 0 ? (
        <p className="task-empty">
          No pending tasks were assigned today.
        </p>
      ) : (
        <div className="employee-mrt-wrapper">
       <MaterialReactTable
  columns={reorderedColumns}
  data={todayTasks}
  {...taskTableOptions}
  muiTablePaperProps={{
    className: "employee-tasks-dark-mrt",
    elevation: 0,
  }}
/>
        </div>
      )}

    </div>


    {/* =================================
        3. COMPLETED TASK HISTORY
    ================================== */}

    <div className="employee-mtr-card">

      <div className="employee-mtr-heading employee-task-history-heading">
        <div>
          <h3>Completed Task History</h3>
          <p>View your previously completed tasks</p>
        </div>

        <span className="employee-mtr-count">
          {filteredCompletedTasks.length} Records
        </span>
      </div>


      {/* DATE FILTER */}

      <div className="employee-task-history-filters">

        <div className="employee-task-date-field">
          <label>From</label>

          <input
            type="date"
            value={historyFrom}
            max={historyTo || todayDateKey}
            onChange={(e) => setHistoryFrom(e.target.value)}
          />
        </div>

        <div className="employee-task-date-field">
          <label>To</label>

          <input
            type="date"
            value={historyTo}
            min={historyFrom || undefined}
            max={todayDateKey}
            onChange={(e) => setHistoryTo(e.target.value)}
          />
        </div>

        <button
          type="button"
          className="employee-task-date-clear"
          onClick={() => {
            setHistoryFrom("");
            setHistoryTo("");
          }}
        >
          Clear
        </button>

      </div>


      {filteredCompletedTasks.length === 0 ? (
        <p className="task-empty">
          No completed tasks found for the selected date range.
        </p>
      ) : (
        <div className="employee-mrt-wrapper">
<MaterialReactTable
  columns={historyColumns}
  data={filteredCompletedTasks}
  {...taskTableOptions}
  muiTablePaperProps={{
    className: "employee-tasks-dark-mrt",
    elevation: 0,
  }}
/>
        </div>
      )}

    </div>

  </div>
)}

    </div>
  );
};

export default EmployeeTasks;
