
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

const EmployeeTasks = () => {
  const [tasks, setTasks] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingTaskId, setSavingTaskId] = useState(null);
  const [successMessage, setSuccessMessage] = useState("");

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

  const handleMessageChange = (taskId, value) => {
    setDrafts((previous) => ({
      ...previous,
      [taskId]: {
        ...previous[taskId],
        message: value,
      },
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
        const message = drafts[task.id]?.message?.trim();

        if (!message) {
          setError("Please enter your work update before submitting.");
          return;
        }

        response = await api.submitMyTask(task.id, message);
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
      size: 260,
      Cell: ({ row }) => {
        const task = row.original;
        const isCompleted = task.status === "Completed";

        return (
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
        <div className="employee-mrt-wrapper">
          <MaterialReactTable
            columns={columns}
            data={tasks}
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
              sx: {
                backgroundColor: "var(--navy)",
                color: "var(--white)",
                borderRadius: "12px",
                overflow: "hidden",
              },
            }}
            muiTableHeadCellProps={{
              sx: {
                backgroundColor: "var(--navy)",
                color: "var(--cyan)",
                borderBottom: "1px solid var(--teal)",
                fontWeight: 700,
                fontSize: "11px",
                textTransform: "uppercase",
              },
            }}
            muiTableBodyCellProps={{
              sx: {
                backgroundColor: "var(--navy-light)",
                color: "var(--white)",
                borderColor: "rgba(165, 186, 200, 0.15)",
                fontSize: "13px",
                verticalAlign: "middle",
              },
            }}
            muiTopToolbarProps={{
              sx: {
                backgroundColor: "#000000",
                color: "#ffffff",
              },
            }}
            muiBottomToolbarProps={{
              sx: {
                backgroundColor: "#000000",
                color: "#ffffff",
              },
            }}
          />
        </div>
      )}
    </div>
  );
};

export default EmployeeTasks;
