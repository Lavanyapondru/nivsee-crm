
import { useEffect, useState } from "react";
import { MaterialReactTable } from "material-react-table";
import { api } from "../services/api";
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
const EmployeeTasks = () => {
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
  
  // Today's date
const todayDateKey = getTaskDateKey(new Date());

// Tasks assigned today
const todayTasks = tasks.filter(
  (task) => getTaskDateKey(task.assignedAt) === todayDateKey
);

// Tasks assigned before today
const previousTasks = tasks.filter((task) => {
  const taskDate = getTaskDateKey(task.assignedAt);

  return taskDate && taskDate < todayDateKey;
});

// Apply date range to previous task history
const filteredPreviousTasks = previousTasks.filter((task) => {
  const taskDate = getTaskDateKey(task.assignedAt);

  if (historyFrom && taskDate < historyFrom) return false;
  if (historyTo && taskDate > historyTo) return false;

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
    try {
      setSavingTaskId(task.id);
      setError("");
      setSuccessMessage("");

      let response;

      if (action === "start") {
        response = await api.startMyTask(task.id);
      } else if (action === "pause") {
        response = await api.pauseMyTask(task.id);
      } else if (action === "submit") {
  const message = drafts[task.id]?.message?.trim() || "";

  // 1. Validate the work update
  if (!message) {
    setError("Please enter your work update before submitting.");
    return;
  }

  // 2. Get selected screenshots for this task
  const selectedScreenshots = screenshots[task.id] || [];

  // 3. Enforce mandatory screenshot upload
  if (selectedScreenshots.length === 0) {
    setError("Please upload at least one task screenshot before submitting.");
    return;
  }

  // 4. Create FormData
  const formData = new FormData();

  // Append employee work description
  formData.append("employeeMessage", message);

  // Append every selected screenshot
  selectedScreenshots.forEach((file) => {
    formData.append("screenshots", file);
  });

  // 5. Send FormData to the backend
  await api.submitMyTask(task.id, formData);
}

      const updatedTask =
        response?.task || response?.data || response;

      if (updatedTask?.id) {
        updateTaskInTable(updatedTask);
      } else {
        await loadTasks();
      }

      const messages = {
        start: "Task started successfully.",
        pause: "Task paused successfully.",
        submit: "Task completed and submitted successfully.",
      };

      setSuccessMessage(messages[action]);
    } catch (err) {
      console.error("Task action failed:", err);
      setError(err.message || "Unable to update task. Please try again.");
    } finally {
      setSavingTaskId(null);
    }
  };

  const columns = [
    {
      accessorKey: "assignedAt",
      header: "Date",
      size: 130,
      Cell: ({ cell }) => {
        const date = cell.getValue();

        return date
          ? new Date(date).toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })
          : "Not specified";
      },
    },
    {
      accessorKey: "taskName",
      header: "Task Details",
      size: 240,
      Cell: ({ row }) => (
        <div className="employee-mrt-task-details">
          <strong>{row.original.taskName}</strong>
          <p>{row.original.description || "No description provided."}</p>
        </div>
      ),
    },
    {
      accessorKey: "projectName",
      header: "Project",
      size: 150,
      Cell: ({ cell }) => cell.getValue() || "N/A",
    },
    {
      accessorKey: "deadline",
      header: "Deadline",
      size: 120,
      Cell: ({ cell }) => {
        const value = cell.getValue();
        return value
          ? String(value).slice(0, 10)
          : "Not specified";
      },
    },
    {
      accessorKey: "status",
      header: "Status",
      size: 140,
      Cell: ({ cell }) => {
        const status = cell.getValue() || "Pending";

        return (
          <span className={`employee-task-status status-${getStatusClass(status)}`}>
            {status}
          </span>
        );
      },
    },
   {
  id: "employeeMessage",
  header: "Work Update",
  size: 280,

  Cell: ({ row }) => {
    const task = row.original;
    const isCompleted = task.status === "Completed";

    return (
      <div className="employee-task-work-update">

        {/* Employee work description */}
        <textarea
          className="employee-task-message"
          rows="3"
          placeholder="Describe your work progress..."
          value={drafts[task.id]?.message || ""}
          disabled={isCompleted}
          onChange={(e) =>
            handleMessageChange(task.id, e.target.value)
          }
        />

        {/* Task screenshot upload */}
        <div className="employee-task-screenshot-upload">

          <label htmlFor={`screenshots-${task.id}`}>
            Upload Task Screenshots *
          </label>

          <input
            id={`screenshots-${task.id}`}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={isCompleted}
            onChange={(e) =>
              handleScreenshotChange(task.id, e.target.files)
            }
          />

          <small>
            Required: At least 1 screenshot. Maximum 5 images, 5 MB each.
          </small>

          {/* Selected screenshot names */}
          {screenshots[task.id]?.length > 0 && (
            <div className="employee-task-selected-files">
              {screenshots[task.id].map((file, index) => (
                <p key={`${file.name}-${index}`}>
                  <span>📷</span> {file.name}
                </p>
              ))}
            </div>
          )}

        </div>

      </div>
    );
  },
},
    {
      id: "action",
      header: "Action",
      size: 150,
      enableSorting: false,
      enableColumnFilter: false,
      Cell: ({ row }) => {
        const task = row.original;
        const status = task.status;
        const isSaving = savingTaskId === task.id;

        if (status === "Completed") {
          return <span>Submitted</span>;
        }
// Previous task history is read-only.
// Remove editable Work Update and Action columns.
const historyColumns = columns.filter(
  (column) =>
    column.id !== "employeeMessage" &&
    column.id !== "action"
);
        return (
          <div className="employee-task-actions">
            {status === "Pending" && (
              <button
                type="button"
                className="employee-task-submit"
                disabled={isSaving}
                onClick={() => handleTaskAction(task, "start")}
              >
                {isSaving ? "Please wait..." : "Start"}
              </button>
            )}

            {status === "On Hold" && (
              <button
                type="button"
                className="employee-task-submit"
                disabled={isSaving}
                onClick={() => handleTaskAction(task, "start")}
              >
                {isSaving ? "Please wait..." : "Resume"}
              </button>
            )}

            {status === "In Progress" && (
              <>
                <button
                  type="button"
                  className="employee-task-submit"
                  disabled={isSaving}
                  onClick={() => handleTaskAction(task, "pause")}
                >
                  Pause
                </button>

                <button
                  type="button"
                  className="employee-task-submit"
                  disabled={isSaving}
                  onClick={() => handleTaskAction(task, "submit")}
                >
                  {isSaving ? "Submitting..." : "Submit"}
                </button>
              </>
            )}
          </div>
        );
      },
    },
  ];

  if (loading) {
    return <div className="emp-card">Loading your tasks...</div>;
  }

  if (error && tasks.length === 0) {
    return <div className="emp-card">{error}</div>;
  }

  return (
    <div className="emp-card employee-tasks-card">
      <h3>My Assigned Tasks</h3>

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
        TODAY'S TASKS
    ================================== */}

    <div className="employee-mtr-card">

      <div className="employee-mtr-heading">
        <div>
          <h3>Today's Tasks</h3>
          <p>Tasks assigned today</p>
        </div>

        <span className="employee-mtr-count">
          {todayTasks.length} Records
        </span>
      </div>

      {todayTasks.length === 0 ? (
        <p className="task-empty">
          No tasks were assigned today.
        </p>
      ) : (
        <div className="employee-mrt-wrapper">

          <MaterialReactTable
            columns={columns}
            data={todayTasks}
            getRowId={(row) => String(row.id)}
            enableSorting
            enableColumnFilters
            enableGlobalFilter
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
              className: "employee-task-mrt-paper",
              elevation: 0,
            }}
          />

        </div>
      )}

    </div>


    {/* =================================
        PREVIOUS TASK HISTORY
    ================================== */}

    <div className="employee-mtr-card">

      <div className="employee-mtr-heading employee-task-history-heading">

        <div>
          <h3>Previous Tasks History</h3>
          <p>View your previously assigned tasks</p>
        </div>

        <span className="employee-mtr-count">
          {filteredPreviousTasks.length} Records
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


      {previousTasks.length === 0 ? (
        <p className="task-empty">
          No previous task history available.
        </p>
      ) : filteredPreviousTasks.length === 0 ? (
        <p className="task-empty">
          No tasks found for the selected date range.
        </p>
      ) : (

        <div className="employee-mrt-wrapper">

       <MaterialReactTable
    columns={historyColumns}
    data={filteredPreviousTasks}
    getRowId={(row) => String(row.id)}

    muiTablePaperProps={{
        className: "employee-task-history-mrt",
        elevation: 0,
    }}

    enableSorting
    enableColumnFilters
    enableGlobalFilter
    enablePagination
    enableDensityToggle={false}
    enableFullScreenToggle={false}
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
