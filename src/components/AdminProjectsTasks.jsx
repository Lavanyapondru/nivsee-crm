import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MaterialReactTable } from "material-react-table";
import { api } from "../services/api";
import ReadMoreText from "./ReadMoreText";
import "./AdminProjectsTasks.css";

const emptyProject = {
  projectName: "",
 requirementCategory: "",
  websiteType: "",
  technologies: [],
  description: "",
  frontendTechnology: "",
  backendTechnology: "",
  databaseTechnology: "",
  technologies: [],
  duration: "",
  startDate: "",
  endDate: "",
  status: "Planning",
  clientName: "",
};

const emptyTask = {
  projectId: "",
  employeeRecordId: "",
  taskName: "",
  description: "",
  deadline: "",
  estimatedHours: "",
  status: "Pending",
};

const readAdminSession = () => {
  try {
    return JSON.parse(localStorage.getItem("nivsee_admin_session") || "null");
  } catch {
    return null;
  }
};

const getEmployeeCode = (employee) =>
  employee?.employeeCode ||
  employee?.employeeDetails?.employeeId ||
  employee?.employeeId ||
  employee?.id ||
  "";

const getAdminName = (session) =>
  session?.name ||
  session?.adminName ||
  session?.fullName ||
  session?.email ||
  "Administrator";

const getLocalDateKey = (value = new Date()) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const isTaskActivityToday = (task, todayKey) => {
  const activityDates = [
    task.assignedAt,
    task.employeeSubmittedAt,
    task.updatedAt,
  ];

  return activityDates.some(
    (date) => date && getLocalDateKey(date) === todayKey
  );
};

const formatTaskDate = (value) => {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN");
};

const formatTaskDuration = (seconds) => {
  const totalMinutes = Math.floor((Number(seconds) || 0) / 60);

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return `${hours}h ${minutes}m`;
};


const getTaskStatusClass = (status) =>
  String(status || "Pending")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-");

function AdminProjectsTasks({ initialTab = "projects" }) {
  const navigate = useNavigate();
  const [adminSession] = useState(readAdminSession);
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [employees, setEmployees] = useState([]);

  const [projectForm, setProjectForm] = useState(emptyProject);
  const [taskForm, setTaskForm] = useState(emptyTask);
  const [editingProjectId, setEditingProjectId] = useState(null);
  const [editingTaskId, setEditingTaskId] = useState(null);

  const [activeTab, setActiveTab] = useState(initialTab);
  const [loading, setLoading] = useState(true);
  const [savingProject, setSavingProject] = useState(false);
  const [savingTask, setSavingTask] = useState(false);
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [search, setSearch] = useState("");
  const [historyFrom, setHistoryFrom] = useState("");
  const [historyTo, setHistoryTo] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  // Task screenshot management
const [taskAttachments, setTaskAttachments] = useState({});
const [attachmentsLoading, setAttachmentsLoading] = useState({});
const [screenshotPreview, setScreenshotPreview] = useState(null);
const [screenshotGallery, setScreenshotGallery] = useState([]);
const [screenshotIndex, setScreenshotIndex] = useState(0);
const [screenshotLoading, setScreenshotLoading] = useState(false);
const [screenshotZoom, setScreenshotZoom] = useState(1);

  const adminName = getAdminName(adminSession);
  const selectedEmployee = employees.find(
    (employee) => String(employee.id) === String(taskForm.employeeRecordId)
  );

const loadModuleData = async () => {
  setLoading(true);
  setError("");

  // 1. Load Projects from Node.js + MySQL
  try {
    const projectData = await api.getAllProjects();

    console.log("Projects from MySQL:", projectData);

    setProjects(
      Array.isArray(projectData) ? projectData : []
    );
  } catch (projectError) {
    console.error("Projects API Error:", projectError);

    setProjects([]);
    setError(projectError.message || "Unable to load projects.");
  }

  // 2. Load Employees separately
  try {
    const employeeData = await api.getAllEmployees();

    setEmployees(
      Array.isArray(employeeData)
        ? employeeData.filter(
            (employee) => employee.status !== "inactive"
          )
        : []
    );
  } catch (employeeError) {
    console.error("Employees API Error:", employeeError);
    setEmployees([]);
  }

  // 3. Tasks are still using the old API for now
  try {
    const taskData = await api.getAllTasks();

    setTasks(Array.isArray(taskData) ? taskData : []);
  } catch (taskError) {
    console.warn("Tasks API is not available yet:", taskError);
    setTasks([]);
  }

  setLoading(false);
};


  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    loadModuleData();
  }, []);

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return projects;
    return projects.filter((project) =>
      [
        project.projectName,
        project.projectAdmin,
        project.status,
        project.technologies,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [projects, search]);

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return tasks;
    return tasks.filter((task) =>
      [
        task.taskName,
        task.projectName,
        task.employeeName,
        task.employeeId,
        task.status,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [tasks, search]);

const todayKey = getLocalDateKey();

// Tasks assigned or updated today
const todaysTasks = filteredTasks.filter((task) =>
  isTaskActivityToday(task, todayKey)
);

// Today's task statistics
const todayTotalTasks = todaysTasks.length;

const todayPendingTasks = todaysTasks.filter(
  (task) => task.status === "Pending"
).length;

const todayCompletedTasks = todaysTasks.filter(
  (task) => task.status === "Completed"
).length;

const todayInProgressTasks = todaysTasks.filter(
  (task) => task.status === "In Progress"
).length;
// Previous task history: based on assignment date,
// matching the Overall Task Statistics condition
const previousTasks = filteredTasks.filter((task) => {
  if (!task.assignedAt) return false;

  const assignedDate = new Date(task.assignedAt);

  if (Number.isNaN(assignedDate.getTime())) return false;

  const assignedKey = getLocalDateKey(assignedDate);

  // Include tasks assigned before today
  if (assignedKey >= todayKey) return false;

  // Apply history date filters to assignment date
  if (historyFrom && assignedKey < historyFrom) return false;

  if (historyTo && assignedKey > historyTo) return false;

  return true;
});

// Overall statistics: tasks assigned before today only
const previousDateTasks = tasks.filter((task) => {
  if (!task.assignedAt) return false;

  const assignedDate = new Date(task.assignedAt);

  if (Number.isNaN(assignedDate.getTime())) return false;

  const assignedKey = getLocalDateKey(assignedDate);

  return assignedKey < todayKey;
});

const allAssignedTasks = previousDateTasks.filter(
  (task) => Boolean(task.employeeRecordId)
).length;

const allPendingTasks = previousDateTasks.filter(
  (task) => task.status === "Pending"
).length;

const allCompletedTasks = previousDateTasks.filter(
  (task) => task.status === "Completed"
).length;

const allTotalTasks = previousDateTasks.length;

const allProjectsCount = projects.length;

  const resetProjectForm = () => {
    setProjectForm(emptyProject);
    setEditingProjectId(null);
    setShowProjectForm(false);
  };
  // Handle normal project input changes
const handleProjectChange = (event) => {
  const { name, value } = event.target;

  setProjectForm((current) => ({
    ...current,
    [name]: value,
  }));
};

const handleOtherTechnologyChange = (event) => {
  const { value, checked } = event.target;

  setProjectForm((current) => {
    const currentTechnologies = Array.isArray(current.technologies)
      ? current.technologies
      : [];

    return {
      ...current,
      technologies: checked
        ? [...currentTechnologies, value]
        : currentTechnologies.filter((technology) => technology !== value),
    };
  });
};

  const resetTaskForm = () => {
    setTaskForm(emptyTask);
    setEditingTaskId(null);
    setShowTaskForm(false);
  };
const handleRequirementChange = (event) => {
  const selectedCategory = event.target.value;

  setProjectForm((prev) => ({
    ...prev,
    requirementCategory: selectedCategory,
    websiteType: "",
    technologies: [],
    frontendTechnology: "",
    backendTechnology: "",
    databaseTechnology: "",
  }));
};

const handleWebsiteTypeChange = (event) => {
  const selectedType = event.target.value;

  setProjectForm((prev) => ({
    ...prev,
    websiteType: selectedType,
    technologies: [],
    frontendTechnology: "",
    backendTechnology: "",
    databaseTechnology: "",
  }));
};

const handleWebsiteTechnologyChange = (event) => {
  const { name, checked } = event.target;

  setProjectForm((current) => ({
    ...current,
    [name]: checked
      ? event.target.value
      : "",
  }));
};

const handleBackendTechnologyChange = (event) => {
  setProjectForm((current) => ({
    ...current,
    backendTechnology: event.target.value,
  }));
};
  const handleTaskChange = (event) => {
    const { name, value } = event.target;
    setTaskForm((current) => ({ ...current, [name]: value }));
  };

  const handleProjectSubmit = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");

    if (
      projectForm.startDate &&
      projectForm.endDate &&
      projectForm.endDate < projectForm.startDate
    ) {
      setError("Project end date cannot be earlier than its start date.");
      return;
    }

    const isWebsiteDevelopment = projectForm.requirementCategory === "Website Development";
    
  // Collect selected technologies
const selectedTechnologies =
  projectForm.requirementCategory === "Website Development"
    ? [
        projectForm.frontendTechnology,
        projectForm.backendTechnology,
        projectForm.databaseTechnology,
      ].filter(Boolean)
    : projectForm.technologies;

// Prepare project data for API
const projectPayload = {
  ...projectForm,

  projectName: projectForm.projectName.trim(),
  description: projectForm.description.trim(),

  duration: Number(projectForm.duration),

  technologies: selectedTechnologies,

  projectAdmin: adminName,
  updatedAt: new Date().toISOString(),
};

    if (!projectPayload.requirementCategory) {
      setError("Please select a project requirement.");
      return;
    }

    try {
      setSavingProject(true);
      if (editingProjectId) {
        await api.updateProject(editingProjectId, projectPayload);
        setMessage("Project updated successfully.");
      } else {
        await api.addProject(projectPayload);
        setMessage("Project created successfully.");
      }
      resetProjectForm();
      await loadModuleData();
    } catch (saveError) {
      console.error("Unable to save project:", saveError);
      setError("Unable to save project. Please check the Projects API.");
    } finally {
      setSavingProject(false);
    }
  };

const startProjectEdit = (project) => {
  setProjectForm({
    projectName: project.projectName || "",
    requirementCategory: project.requirementCategory || "",
    description: project.description || "",
    frontendTechnology: project.frontendTechnology || "",
    backendTechnology: project.backendTechnology || "",
    databaseTechnology: project.databaseTechnology || "",
    websiteType: project.websiteType || "",
    technologies: Array.isArray(project.technologies)
      ? project.technologies
      : [],
    duration: project.duration ?? "",
    startDate: project.startDate?.slice(0, 10) || "",
    endDate: project.endDate?.slice(0, 10) || "",
    status: project.status || "Planning",
    clientName: project.clientName || "",
  });

  setEditingProjectId(project.id);
  setShowProjectForm(true);
  setActiveTab("projects");
  setMessage("");
  setError("");
};
const handleDeleteProject = async (project) => {
  const linkedTasks = tasks.filter(
    (task) => String(task.projectId) === String(project.id)
  );

  const confirmed = window.confirm(
    linkedTasks.length
      ? `This project has ${linkedTasks.length} linked task(s). Deleting this project will also delete its tasks. Continue?`
      : `Delete project "${project.projectName}"?`
  );

  if (!confirmed) return;

  try {
    setError("");

    // Delete project from MySQL.
    // Related tasks are deleted automatically using ON DELETE CASCADE.
    await api.deleteProject(project.id);

    setMessage("Project and its linked tasks deleted successfully.");

    // Reload updated project data.
    await loadModuleData();

  } catch (deleteError) {
    console.error("Unable to delete project:", deleteError);
    setError("Unable to delete project. Please try again.");
  }
};

  const handleTaskSubmit = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");

    const project = projects.find(
      (item) => String(item.id) === String(taskForm.projectId)
    );
    const employee = selectedEmployee;

    if (!project || !employee) {
      setError("Please select both a project and an active employee.");
      return;
    }

  const taskPayload = {
  projectId: project.id,
  projectName: project.projectName,
  employeeRecordId: employee.id,
  employeeId: getEmployeeCode(employee),
  employeeName: employee.name || "",
  taskName: taskForm.taskName.trim(),
  description: taskForm.description.trim(),
  deadline: taskForm.deadline,
  estimatedHours: Number(taskForm.estimatedHours),
  status: taskForm.status,
  assignedBy: adminName,
  updatedAt: new Date().toISOString(),
};

    try {
      setSavingTask(true);
      if (editingTaskId) {
        await api.updateTask(editingTaskId, taskPayload);
        setMessage("Task updated successfully.");
      } else {
        await api.addTask({
          id: `T${Date.now()}`,
          ...taskPayload,
          assignedAt: new Date().toISOString(),
        });
        setMessage("Task assigned successfully.");
      }
      resetTaskForm();
      await loadModuleData();
    } catch (saveError) {
      console.error("Unable to save task:", saveError);
      setError("Unable to save task. Please check the Tasks API.");
    } finally {
      setSavingTask(false);
    }
  };

  const startTaskEdit = (task) => {
    setTaskForm({
      projectId: String(task.projectId || ""),
      employeeRecordId: String(task.employeeRecordId || ""),
      taskName: task.taskName || "",
      description: task.description || "",
      deadline: task.deadline || "",
      status: task.status || "Pending",
      estimatedHours:task.estimated_hours ?? task.estimatedHours ?? "",
    });
    setEditingTaskId(task.id);
    setShowTaskForm(true);
    setActiveTab("tasks");
    setMessage("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleTaskStatusChange = async (task, status) => {
    try {
      setError("");
      await api.updateTask(task.id, {
        status,
        updatedAt: new Date().toISOString(),
      });
      setMessage(`Task status changed to ${status}.`);
      await loadModuleData();
    } catch (updateError) {
      console.error("Unable to update task status:", updateError);
      setError("Unable to update task status.");
    }
  };

  const handleDeleteTask = async (task) => {
    if (!window.confirm(`Delete task "${task.taskName}"?`)) return;
    try {
      setError("");
      await api.deleteTask(task.id);
      setMessage("Task deleted successfully.");
      await loadModuleData();
    } catch (deleteError) {
      console.error("Unable to delete task:", deleteError);
      setError("Unable to delete task.");
    }
  };

  // Load task attachment metadata and open a complete screenshot gallery.
const handleViewTaskScreenshots = async (task) => {
  try {
    setAttachmentsLoading((prev) => ({ ...prev, [task.id]: true }));
    let attachments = taskAttachments[task.id];
    if (!attachments) {
      attachments = await api.getAdminTaskAttachments(task.id);
      setTaskAttachments((prev) => ({ ...prev, [task.id]: attachments || [] }));
    }
    if (!attachments?.length) {
      setMessage("No screenshots were uploaded for this task.");
      return;
    }
    setScreenshotGallery(attachments);
    setScreenshotIndex(0);
    setScreenshotZoom(1);
    await handleOpenTaskScreenshot(attachments[0]);
  } catch (err) {
    console.error("Unable to load task screenshots:", err);
    setError(err.message || "Unable to load task screenshots.");
  } finally {
    setAttachmentsLoading((prev) => ({ ...prev, [task.id]: false }));
  }
};

const handleOpenTaskScreenshot = async (attachment) => {
  if (!attachment) return;
  try {
    setScreenshotLoading(true);
    const blob = await api.viewAdminTaskAttachment(attachment.id);
    const url = URL.createObjectURL(blob);
    setScreenshotPreview((previous) => {
      if (previous?.url) URL.revokeObjectURL(previous.url);
      return { url, fileName: attachment.fileName || attachment.file_name || "Task Screenshot" };
    });
  } catch (err) {
    console.error("Unable to open screenshot:", err);
    setError(err.message || "Unable to open screenshot.");
  } finally {
    setScreenshotLoading(false);
  }
};

const navigateTaskScreenshot = async (direction) => {
  const nextIndex = screenshotIndex + direction;
  if (nextIndex < 0 || nextIndex >= screenshotGallery.length || screenshotLoading) return;
  setScreenshotIndex(nextIndex);
  setScreenshotZoom(1);
  await handleOpenTaskScreenshot(screenshotGallery[nextIndex]);
};

const closeScreenshotPreview = () => {
  setScreenshotPreview((previous) => {
    if (previous?.url) URL.revokeObjectURL(previous.url);
    return null;
  });
  setScreenshotGallery([]);
  setScreenshotIndex(0);
  setScreenshotZoom(1);
};

// Shared MRT columns keep both task-report tables consistent.
  const taskReportColumns = [
    {
      id: "employee",
      accessorFn: (row) => row.employeeName || "Employee",
      header: "Employee",
   Cell: ({ row }) => {
  const employee = row.original;
  const employeeRecordId = employee.employeeRecordId;

  return (
    <div className="admin-task-mrt-employee">
      <button
        type="button"
        className="admin-task-employee-link"
        disabled={!employeeRecordId}
        onClick={() => {
          navigate(`/admin/employees/${employeeRecordId}?tab=Tasks`);
        }}
      >
        <strong>{employee.employeeName || "Employee"}</strong>

        <p>
          {employee.employeeId || employee.employeeCode || "--"}
        </p>
      </button>
    </div>
  );
},
    },
    {
      accessorKey: "taskName",
      header: "Task Name",
      Cell: ({ row }) => (
        <div className="admin-task-mrt-task-name">
          <strong>{row.original.taskName || "Untitled task"}</strong>
          {/* <small>{row.original.id}</small> */}
        </div>
      ),
    },
    {
      id: "date",
      accessorFn: (row) => formatTaskDate(
        row.employeeSubmittedAt || row.assignedAt || row.updatedAt
      ),
      header: "Date",
    },
    {
      id: "projectName",
      accessorFn: (row) =>
        row.projectName ||
        projects.find((project) => String(project.id) === String(row.projectId))?.projectName ||
        "Project unavailable",
      header: "Project Name",
    },
    
    {
      id: "deadline",
      accessorFn: (row) => formatTaskDate(row.deadline),
      header: "Deadline",
    },
    {
  id: "estimatedHours",
  header: "Estimated Hours",
  accessorFn: (row) => row.estimatedHours ?? "--",
  Cell: ({ row }) => (
    <strong>
      {row.original.estimatedHours != null
        ? `${Number(row.original.estimatedHours).toFixed(2)} hrs`
        : "--"}
    </strong>
  ),
},
{
  id: "actualTime",
  header: "Actual Time",
  accessorFn: (row) =>
    formatTaskDuration(row.totalTimeSeconds),
  Cell: ({ row }) => (
    <strong>
      {formatTaskDuration(row.original.totalTimeSeconds)}
    </strong>
  ),
},
{
  id: "assignedDate",
  header: "Assigned Date",
  accessorFn: (row) => formatTaskDate(row.assignedAt),
},
{
  id: "submittedDate",
  header: "Submitted Date",
  accessorFn: (row) =>
    formatTaskDate(row.employeeSubmittedAt),
},
    
{
  id: "employeeUpdate",
  accessorFn: (row) =>
    row.employeeMessage ||
    row.employeeUpdate ||
    row.workUpdate ||
    "No employee update submitted.",
  header: "Employee Update",
  enableColumnFilter: false,

  Cell: ({ row }) => (
    <div className="admin-task-employee-update">
      <ReadMoreText
        text={
          row.original.employeeMessage ||
          row.original.employeeUpdate ||
          row.original.workUpdate ||
          "No employee update submitted."
        }
        maxLength={70}
      />
    </div>
  ),
},

    {
  accessorKey: "screenshots",
  header: "Screenshots",
  enableSorting: false,
  Cell: ({ row }) => {
    const task = row.original;
    const isLoading = attachmentsLoading[task.id];
    const attachments = taskAttachments[task.id];

    return (
      <button
        type="button"
        className="task-screenshot-btn"
        onClick={() => handleViewTaskScreenshots(task)}
        disabled={isLoading}
      >
        {isLoading
          ? "Loading..."
          : attachments
            ? `View Screenshots (${attachments.length})`
            : "View Screenshots"}
      </button>
    );
  },
},
 {
  accessorKey: "status",
  header: "Status",
  Cell: ({ row }) => {
    const task = row.original;

    return (
      <select
        className={`form-select form-select-sm admin-task-status-select ${getTaskStatusClass(
          task.status
        )}`}
        value={task.status || "Pending"}
        onChange={(event) =>
          handleTaskStatusChange(task, event.target.value)
        }
        aria-label={`Update status for ${task.taskName}`}
      >
        <option value="Pending">Pending</option>
        <option value="In Progress">In Progress</option>
        <option value="Completed">Completed</option>
        <option value="On Hold">On Hold</option>
      </select>
    );
  },
},
    {
      id: "actions",
      header: "Actions",
      enableSorting: false,
      enableColumnFilter: false,
      Cell: ({ row }) => {
        const task = row.original;
        return (
          <div className="d-flex gap-2">
            <button type="button" className="btn admin-project-icon-btn" onClick={() => startTaskEdit(task)} aria-label={`Edit ${task.taskName}`}>
              <i className="bi bi-pencil" />
            </button>
            <button type="button" className="btn admin-project-icon-btn danger" onClick={() => handleDeleteTask(task)} aria-label={`Delete ${task.taskName}`}>
              <i className="bi bi-trash" />
            </button>
          </div>
        );
      },
    },
  ];

  const taskMrtStyleProps = {
    muiTablePaperProps: {
      className: "admin-mrt-paper admin-task-mrt-paper",
      sx: {
        backgroundColor: "var(--navy-light)",
        color: "var(--white)",
        border: "1px solid rgba(89, 242, 254, 0.15)",
        borderRadius: "12px",
        boxShadow: "none",
        overflow: "hidden",
      },
    },
    muiTopToolbarProps: {
      sx: {
        backgroundColor: "var(--navy-light)",
        color: "var(--white)",
        "& .MuiIconButton-root, & .MuiSvgIcon-root": { color: "var(--cyan)" },
        "& .MuiInputBase-root": { color: "var(--white)" },
        "& .MuiFormLabel-root": { color: "var(--muted)" },
      },
    },
    muiBottomToolbarProps: {
      sx: {
        backgroundColor: "var(--navy-light)",
        color: "var(--white)",
        "& .MuiIconButton-root, & .MuiSvgIcon-root": { color: "var(--cyan)" },
        "& .MuiTablePagination-root, & .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows": { color: "var(--white)" },
        "& .MuiSelect-icon": { color: "var(--cyan)" },
      },
    },
    muiTableHeadCellProps: {
      sx: {
        backgroundColor: "var(--navy)",
        color: "var(--cyan)",
        borderBottom: "1px solid var(--teal)",
        fontWeight: 700,
        fontSize: "12px",
        whiteSpace: "nowrap",
      },
    },
    muiTableBodyCellProps: {
      sx: {
        backgroundColor: "var(--navy-light)",
        color: "var(--white)",
        borderBottom: "1px solid rgba(165, 186, 200, 0.15)",
        fontSize: "13px",
        whiteSpace: "nowrap",
      },
    },
    muiTableBodyRowProps: {
      sx: {
        "&:hover td": {
          backgroundColor: "var(--teal)",
          color: "var(--white)",
        },
      },
    },
    initialState: { pagination: { pageSize: 5, pageIndex: 0 } },
    enableSorting: true,
    enableColumnFilters: true,
    enablePagination: true,
    enableGlobalFilter: true,
  };

  

  return (
    <section className="admin-projects-module">
      

      {message && (
        <div className="alert admin-project-alert-success admin-project-dismissible" role="status">
          <span>{message}</span>
          <button
            type="button"
            className="admin-project-alert-close"
            onClick={() => setMessage("")}
            aria-label="Close success message"
          >
            &times;
          </button>
        </div>
      )}
      {error && (
        <div className="alert admin-project-alert-error admin-project-dismissible" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="admin-project-alert-close"
            onClick={() => setError("")}
            aria-label="Close error message"
          >
            &times;
          </button>
        </div>
      )}

   <div className="row g-3 mb-4">
  <div className="col-sm-6 col-xl-2">
    <div className="admin-project-stat">
      <span>Total Projects</span>
      <strong>{projects.length}</strong>
      <i className="bi bi-kanban" />
    </div>
  </div>

  <div className="col-sm-6 col-xl-2">
    <div className="admin-project-stat">
      <span>Today Total Tasks</span>
      <strong>{todayTotalTasks}</strong>
      <i className="bi bi-list-check" />
    </div>
  </div>

  <div className="col-sm-6 col-xl-2">
    <div className="admin-project-stat">
      <span>Today Pending Tasks</span>
      <strong>{todayPendingTasks}</strong>
      <i className="bi bi-hourglass-split" />
    </div>
  </div>

  <div className="col-sm-6 col-xl-2">
  <div className="admin-project-stat">
    <span>Today In Progress Tasks</span>
    <strong>{todayInProgressTasks}</strong>
    <i className="bi bi-hourglass-split" />
  </div>
</div>

  <div className="col-sm-6 col-xl-2">
    <div className="admin-project-stat">
      <span>Today Completed Tasks</span>
      <strong>{todayCompletedTasks}</strong>
      <i className="bi bi-check2-circle" />
    </div>
  </div>
</div>

      <div className="admin-project-panel">
        <div className="admin-project-toolbar d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div className="admin-project-tabs" role="tablist" aria-label="Project management sections">
            <button
              type="button"
              className={activeTab === "projects" ? "active" : ""}
              onClick={() => {
                setActiveTab("projects");
                setMessage("");
                setError("");
              }}
            >
              <i className="bi bi-kanban me-2" />Projects
            </button>
            <button
              type="button"
              className={activeTab === "tasks" ? "active" : ""}
              onClick={() => {
                setActiveTab("tasks");
                setMessage("");
                setError("");
              }}
            >
              <i className="bi bi-list-check me-2" />Tasks
            </button>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <input
              type="search"
              className="form-control admin-project-search"
              placeholder={activeTab === "projects" ? "Search projects..." : "Search tasks or employees..."}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {activeTab === "projects" ? (
              <button
                type="button"
                className="btn admin-project-primary"
                onClick={() => {
                  resetProjectForm();
                  setShowProjectForm(true);
                  setMessage("");
                  setError("");
                }}
              >
                <i className="bi bi-plus-lg me-2" />Add Project
              </button>
            ) : (
              <button
                type="button"
                className="btn admin-project-primary"
                onClick={() => {
                  resetTaskForm();
                  setShowTaskForm(true);
                  setMessage("");
                  setError("");
                }}
                disabled={!projects.length || !employees.length}
              >
                <i className="bi bi-plus-lg me-2" />Assign Task
              </button>
            )}
          </div>
        </div>

      
{activeTab === "projects" && showProjectForm && (
  <form className="admin-project-form" onSubmit={handleProjectSubmit}>
    <div className="d-flex justify-content-between align-items-center mb-3">
      <div>
        <h6 className="mb-1">
          {editingProjectId ? "Edit Project" : "Add Project"}
        </h6>
    <p className="admin-muted small mb-0">
  Task details will be saved in MySQL.
</p>
      </div>

      <button
        type="button"
        className="admin-project-close"
        onClick={resetProjectForm}
      >
        <i className="bi bi-x-lg" />
      </button>
    </div>

    <div className="row g-3">

      {/* Project Name */}
      <div className="col-md-4">
        <label className="form-label">Project Name *</label>
        <input
          className="form-control"
          name="projectName"
          value={projectForm.projectName}
          onChange={handleProjectChange}
          placeholder="Enter project name"
          required
        />
      </div>

 <div className="col-md-4">
    <label className="form-label">Requirement Category</label>

    <select
      name="requirementCategory"
      className="form-select"
      value={projectForm.requirementCategory}
      onChange={handleRequirementChange}
    >
      <option value="">Select Requirement Category</option>
      <option value="Website Development">Website Development</option>
      <option value="Posters">Posters</option>
      <option value="Video Editing">Video Editing</option>
      <option value="Wireframes">Wireframes</option>
      <option value="Digital Marketing">Digital Marketing</option>
    </select>
  </div>

  {/* Website Type - appears beside Requirement Category */}
  {projectForm.requirementCategory === "Website Development" && (
    <div className="col-md-4">
      <label className="form-label">Website Type *</label>

      <select
        className="form-select"
        value={projectForm.websiteType}
        onChange={handleWebsiteTypeChange}
        required
      >
        <option value="">Select Website Type</option>
        <option value="Static Website">Static Website</option>
        <option value="Dynamic Website">Dynamic Website</option>
      </select>
    </div>
  )}

{/* TECHNOLOGY SELECTION */}
{projectForm.requirementCategory && (
  <div className="col-12 technology-selection mt-3">

    <h5 className="technology-selection-title">
      Technology Selection
    </h5>

    {/* STATIC WEBSITE - FRONTEND ONLY */}
    {projectForm.websiteType === "Static Website" && (
      <div className="row g-3">

        <div className="col-md-4">
          <div className="technology-card">
            <h6>Frontend Technologies</h6>

            {[
              "HTML",
              "CSS",
              "JavaScript",
              "Bootstrap",
              "Tailwind CSS"
            ].map((tech) => (
              <label className="form-check" key={tech}>
                <input
                  type="checkbox"
                  className="form-check-input"
                  value={tech}
                  checked={projectForm.technologies.includes(tech)}
                  onChange={handleOtherTechnologyChange}
                />
                <span className="form-check-label">{tech}</span>
              </label>
            ))}
          </div>
        </div>

      </div>
    )}
    {/* DYNAMIC WEBSITE - FRONTEND, BACKEND AND DATABASE */}
    {projectForm.websiteType === "Dynamic Website" && (
      <div className="row g-3">

        {/* FRONTEND */}
        <div className="col-md-4">
          <div className="technology-card">
            <h6>Frontend Technologies</h6>

            {[
              "React.js",
              "HTML",
              "CSS",
              "JavaScript",
              "Bootstrap",
              "Tailwind CSS"
            ].map((tech) => (
              <label className="form-check" key={tech}>
                <input
                  type="checkbox"
                  className="form-check-input"
                  value={tech}
                  checked={projectForm.technologies.includes(tech)}
                  onChange={handleOtherTechnologyChange}
                />
                <span className="form-check-label">{tech}</span>
              </label>
            ))}
          </div>
        </div>

        {/* BACKEND */}
        <div className="col-md-4">
          <div className="technology-card">
            <h6>Backend Technologies</h6>

            {[
              "Node.js",
              "Express.js",
              "PHP",
              "Python"
            ].map((tech) => (
              <label className="form-check" key={tech}>
                <input
                  type="checkbox"
                  className="form-check-input"
                  value={tech}
                  checked={projectForm.technologies.includes(tech)}
                  onChange={handleOtherTechnologyChange}
                />
                <span className="form-check-label">{tech}</span>
              </label>
            ))}
          </div>
        </div>

        {/* DATABASE */}
        <div className="col-md-4">
          <div className="technology-card">
            <h6>Database Technologies</h6>

            {[
              "MySQL",
              "MongoDB",
              "PostgreSQL"
            ].map((tech) => (
              <label className="form-check" key={tech}>
                <input
                  type="checkbox"
                  className="form-check-input"
                  value={tech}
                  checked={projectForm.technologies.includes(tech)}
                  onChange={handleOtherTechnologyChange}
                />
                <span className="form-check-label">{tech}</span>
              </label>
            ))}
          </div>
        </div>

      </div>
    )}

    {/* OTHER REQUIREMENT CATEGORIES */}
    {[
      { category: "Posters", title: "Poster Designing", technology: "Adobe Photoshop" },
      { category: "Video Editing", title: "Video Editing", technology: "Adobe Premiere Pro" },
      { category: "Wireframes", title: "Wireframe Designing", technology: "Figma" },
      { category: "Digital Marketing", title: "Digital Marketing", technology: "Making Ads" },
    ]
      .filter((item) => item.category === projectForm.requirementCategory)
      .map((item) => (
        <div className="row g-3" key={item.category}>
          <div className="col-md-4">
            <div className="technology-card">
              <h6>{item.title}</h6>

              <label className="form-check">
                <input
                  type="checkbox"
                  className="form-check-input"
                  value={item.technology}
                  checked={projectForm.technologies.includes(item.technology)}
                  onChange={handleOtherTechnologyChange}
                />
                <span className="form-check-label">
                  {item.technology}
                </span>
              </label>
            </div>
          </div>
        </div>
      ))}

  </div>
)}

      {/* Description */}
      <div className="col-12">
        <label className="form-label">Description *</label>
        <textarea
          className="form-control"
          name="description"
          rows="3"
          value={projectForm.description}
          onChange={handleProjectChange}
          placeholder="Enter project description"
          required
        />
      </div>

     

      {/* Estimated Duration */}
      <div className="col-md-3">
        <label className="form-label">
          Estimated Duration (Hours) *
        </label>
        <input
          type="number"
          className="form-control"
          name="duration"
          min="1"
          value={projectForm.duration}
          onChange={handleProjectChange}
          placeholder="e.g. 120"
          required
        />
      </div>

      {/* Start Date */}
      <div className="col-md-3">
        <label className="form-label">Start Date *</label>
        <input
          type="date"
          className="form-control"
          name="startDate"
          value={projectForm.startDate}
          onChange={handleProjectChange}
          required
        />
      </div>

      {/* End Date */}
      <div className="col-md-3">
        <label className="form-label">End Date *</label>
        <input
          type="date"
          className="form-control"
          name="endDate"
          min={projectForm.startDate || undefined}
          value={projectForm.endDate}
          onChange={handleProjectChange}
          required
        />
      </div>

      {/* Status */}
      <div className="col-md-3">
        <label className="form-label">Status *</label>
        <select
          className="form-select"
          name="status"
          value={projectForm.status}
          onChange={handleProjectChange}
        >
          <option>Planning</option>
          <option>In Progress</option>
          <option>Completed</option>
          <option>On Hold</option>
        </select>
      </div>

      {/* Client */}
      <div className="col-12">
        <label className="form-label">Client Name</label>
        <input
          className="form-control"
          name="clientName"
          value={projectForm.clientName}
          onChange={handleProjectChange}
          placeholder="Enter client name"
        />
      </div>

      {/* Project Admin */}
      <div className="col-12">
        <label className="form-label">Project Admin</label>
        <input
          className="form-control"
          value={adminName}
          readOnly
        />
      </div>

    </div>

    <div className="d-flex flex-wrap gap-2 mt-4">
      <button
        type="submit"
        className="btn admin-project-primary"
        disabled={savingProject}
      >
        {savingProject
          ? "Saving..."
          : editingProjectId
            ? "Update Project"
            : "Submit Project"}
      </button>

      <button
        type="button"
        className="btn admin-project-secondary"
        onClick={resetProjectForm}
      >
        Cancel
      </button>
    </div>
  </form>
)}


        {activeTab === "tasks" && showTaskForm && (
          <form className="admin-project-form" onSubmit={handleTaskSubmit}>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div>
                <h6 className="mb-1">{editingTaskId ? "Edit Task" : "Assign New Task"}</h6>
                <p className="admin-muted small mb-0">Task details will be saved in tasks.json.</p>
              </div>
              <button type="button" className="admin-project-close" onClick={resetTaskForm} aria-label="Close task form">
                <i className="bi bi-x-lg" />
              </button>
            </div>

            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label">Select Project *</label>
                <select className="form-select" name="projectId" value={taskForm.projectId} onChange={handleTaskChange} required>
                  <option value="">Choose a project</option>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>{project.projectName}</option>
                  ))}
                </select>
              </div>
              <div className="col-md-6">
                <label className="form-label">Assign Employee *</label>
                <select className="form-select" name="employeeRecordId" value={taskForm.employeeRecordId} onChange={handleTaskChange} required>
                  <option value="">Choose an active employee</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.name} — {getEmployeeCode(employee)}
                    </option>
                  ))}
                </select>
              </div>
              {selectedEmployee && (
                <div className="col-12">
                  <div className="admin-project-employee-preview">
                    {/* <i className="bi bi-person-badge" /> */}
                    <div>
                      {/* <strong>{selectedEmployee.name}</strong> */}
{selectedEmployee && (
  <div className="col-12">
    <div className="admin-project-employee-preview">
      <i className="bi bi-person-badge" />
      <div>
        <strong>{selectedEmployee.name}</strong>
        <span>
          Employee Code: {getEmployeeCode(selectedEmployee)}
          {selectedEmployee.designation
            ? ` · ${selectedEmployee.designation}`
            : ""}
        </span>
      </div>
    </div>
  </div>
)}                    </div>
                  </div>
                </div>
              )}
              <div className="col-md-6">
                <label className="form-label">Task Name *</label>
                <input className="form-control" name="taskName" value={taskForm.taskName} onChange={handleTaskChange} placeholder="e.g. Create Login Page" required />
              </div>
              <div className="col-md-6">
                <label className="form-label">Deadline *</label>
                <input type="date" className="form-control" name="deadline" min={new Date().toISOString().slice(0, 10)} value={taskForm.deadline} onChange={handleTaskChange} required />
              </div>
              <div className="col-md-6">
  <label className="form-label">
    Estimated Hours *
  </label>

  <input
    type="number"
    name="estimatedHours"
    className="form-control"
    min="0.25"
    step="0.25"
    value={taskForm.estimatedHours}
    onChange={handleTaskChange}
    placeholder="e.g. 8"
    required
  />
</div>
              <div className="col-md-6">
                <label className="form-label">Task Status</label>
                <select className="form-select" name="status" value={taskForm.status} onChange={handleTaskChange}>
                  <option>Pending</option>
                  <option>In Progress</option>
                  <option>Completed</option>
                  <option>On Hold</option>
                </select>
              </div>
              <div className="col-12">
                <label className="form-label">Task Description</label>
                <textarea className="form-control" name="description" rows="3" value={taskForm.description} onChange={handleTaskChange} placeholder="Explain what the employee needs to complete..." />
              </div>
            </div>

            <div className="d-flex flex-wrap gap-2 mt-4">
              <button type="submit" className="btn admin-project-primary" disabled={savingTask}>
                {savingTask ? "Saving..." : editingTaskId ? "Update Task" : "Assign Task"}
              </button>
              <button type="button" className="btn admin-project-secondary" onClick={resetTaskForm}>Cancel</button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="admin-project-empty"><span className="spinner-border spinner-border-sm me-2" />Loading project data...</div>
        ) : activeTab === "projects" ? (
          <div className="admin-project-list">
            {filteredProjects.length === 0 ? (
              <div className="admin-project-empty">
                <i className="bi bi-kanban" />
                <strong>No projects found</strong>
                <span>Create your first project using Add Project.</span>
              </div>
            ) : (
              <div className="row g-3">
                {filteredProjects.map((project) => {
                  const projectTasks = tasks.filter((task) => String(task.projectId) === String(project.id));
                  const completed = projectTasks.filter((task) => task.status === "Completed").length;
                  const progress = projectTasks.length ? Math.round((completed / projectTasks.length) * 100) : 0;
                  return (
                    <div className="col-12 col-xl-6" key={project.id}>
                      <article className="admin-project-card">
                        <div className="d-flex justify-content-between align-items-start gap-2">
                          <div>
                            {/* <span className="admin-project-id">{project.id}</span> */}
                            <h3>{project.projectName}</h3>
                          </div>
                          <span className={`admin-project-status ${String(project.status || "Planning").toLowerCase().replace(/\s+/g, "-")}`}>{project.status || "Planning"}</span>
                        </div>
                        <p className="admin-muted small mb-3">{project.description || "No project description added."}</p>
                        <div className="admin-project-meta">
                          <span><i className="bi bi-person me-1" />{project.projectAdmin || "Administrator"}</span>
                          <span><i className="bi bi-clock me-1" />{project.duration || 0} Hours</span>
                          {project.clientName && <span><i className="bi bi-building me-1" />{project.clientName}</span>}
                          <span><i className="bi bi-list-task me-1" />{projectTasks.length} tasks</span>
                        </div>
                        {project.requirementCategory && <div className="admin-project-category-label">{project.requirementCategory}</div>}
                        {Array.isArray(project.technologies) && project.technologies.length > 0 && (
                          <div className="admin-project-tags">
                            {project.technologies.map((technology) => <span key={technology}>{technology}</span>)}
                          </div>
                        )}
                        <div className="admin-project-progress">
                          <div className="d-flex justify-content-between small mb-2">
                            <span>Task completion</span><strong>{progress}%</strong>
                          </div>
                          <div className="progress"><div className="progress-bar" role="progressbar" style={{ width: `${progress}%` }} aria-valuenow={progress} aria-valuemin="0" aria-valuemax="100" /></div>
                        </div>
                        <div className="d-flex flex-wrap gap-2 mt-3">
                          <button type="button" className="btn admin-project-action" onClick={() => {
                            setTaskForm({ ...emptyTask, projectId: String(project.id) });
                            setEditingTaskId(null);
                            setShowTaskForm(true);
                            setActiveTab("tasks");
                          }}><i className="bi bi-plus-lg me-1" />Assign Task</button>
                          <button type="button" className="btn admin-project-action" onClick={() => startProjectEdit(project)}><i className="bi bi-pencil me-1" />Edit</button>
                          <button type="button" className="btn admin-project-delete" onClick={() => handleDeleteProject(project)}><i className="bi bi-trash me-1" />Delete</button>
                        </div>
                      </article>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="admin-task-report-sections">
            <section className="admin-task-report-panel">
              <div className="admin-task-report-heading">
                <div>
                  <h6>Today's Task Reports</h6>
                  <p>Tasks assigned or updated today, with the latest employee submission.</p>
                </div>
                <button
                  type="button"
                  className="btn admin-project-refresh"
                  onClick={loadModuleData}
                  disabled={loading}
                >
                  <i className="bi bi-arrow-clockwise me-2" />
                  {loading ? "Refreshing..." : "Refresh"}
                </button>
              </div>

              {todaysTasks.length === 0 ? (
                <div className="admin-project-empty">
                  <i className="bi bi-calendar-check" />
                  <strong>No task activity for today</strong>
                  <span>Tasks assigned or updated today will appear here.</span>
                </div>
              ) : (
                <div className="admin-task-mrt-wrap">
                  <MaterialReactTable
                    columns={taskReportColumns}
                    data={todaysTasks}
                    getRowId={(row) => String(row.id)}
                    {...taskMrtStyleProps}
                  />
                </div>
              )}
            </section>

{/* Overall Task Statistics */}
<section className="admin-task-report-panel admin-task-overall-stats">
  <div className="admin-task-report-heading">
    <div>
      <h6>Overall Task Statistics</h6>
      <p>
        Complete task counts, including today's and all previous tasks.
      </p>
    </div>
  </div>

  <div className="row g-3">
     <div className="col-sm-6 col-xl-3">
    <div className="admin-project-stat">
      <span>Total Projects</span>
      <strong>{allProjectsCount}</strong>
      <i className="bi bi-kanban" />
    </div>
  </div>
    <div className="col-sm-6 col-xl-3">
      <div className="admin-project-stat">
        <span>Total Assigned Tasks</span>
        <strong>{allAssignedTasks}</strong>
        <i className="bi bi-person-check" />
      </div>
    </div>

    <div className="col-sm-6 col-xl-3">
      <div className="admin-project-stat">
        <span>Total Pending Tasks</span>
        <strong>{allPendingTasks}</strong>
        <i className="bi bi-hourglass-split" />
      </div>
    </div>

    <div className="col-sm-6 col-xl-3">
      <div className="admin-project-stat">
        <span>Total Completed Tasks</span>
        <strong>{allCompletedTasks}</strong>
        <i className="bi bi-check2-circle" />
      </div>
    </div>

    
  </div>
</section>
            

            <section className="admin-task-report-panel">
              <div className="admin-task-report-heading admin-task-history-heading">
                <div>
                  <h6>Previous Task History</h6>
                  <p>Earlier task activity. Filter the history by date range.</p>
                </div>
                <div className="admin-task-history-filters">
                  <label>
                    <span>From</span>
                    <input
                      type="date"
                      className="form-control"
                      value={historyFrom}
                      max={historyTo || todayKey}
                      onChange={(event) => setHistoryFrom(event.target.value)}
                    />
                  </label>
                  <label>
                    <span>To</span>
                    <input
                      type="date"
                      className="form-control"
                      value={historyTo}
                      min={historyFrom || undefined}
                      max={todayKey}
                      onChange={(event) => setHistoryTo(event.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn admin-project-secondary admin-task-filter-clear"
                    onClick={() => {
                      setHistoryFrom("");
                      setHistoryTo("");
                    }}
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    className="btn admin-project-refresh"
                    onClick={loadModuleData}
                    disabled={loading}
                    aria-label="Refresh previous task history"
                  >
                    <i className="bi bi-arrow-clockwise" />
                  </button>
                </div>
              </div>

              {previousTasks.length === 0 ? (
                <div className="admin-project-empty">
                  <i className="bi bi-clock-history" />
                  <strong>No previous task history found</strong>
                  <span>Choose a different date range or check back when earlier task activity is available.</span>
                </div>
              ) : (
                <div className="admin-task-mrt-wrap">
                  <MaterialReactTable
                    columns={taskReportColumns}
                    data={previousTasks}
                    getRowId={(row) => String(row.id)}
                    {...taskMrtStyleProps}
                  />
                </div>
              )}
            </section>
          </div>
        )}

        {/* Task Screenshot Preview Modal */}
{screenshotPreview && (
        <div className="admin-task-screenshot-backdrop" onClick={closeScreenshotPreview}>
          <section className="admin-task-screenshot-modal" role="dialog" aria-modal="true"
            aria-label="Task screenshot gallery" onClick={(event) => event.stopPropagation()}>
            <header className="admin-task-screenshot-header">
              <div>
                <span className="admin-task-screenshot-eyebrow">TASK SUBMISSION</span>
                <h5>{screenshotPreview.fileName}</h5>
                <small>Image {screenshotIndex + 1} of {screenshotGallery.length}</small>
              </div>
              <button type="button" className="admin-task-screenshot-close"
                onClick={closeScreenshotPreview} aria-label="Close screenshot gallery">
                <i className="bi bi-x-lg" />
              </button>
            </header>
            <div className="admin-task-screenshot-toolbar">
              <button type="button" className="admin-task-gallery-btn"
                disabled={screenshotIndex === 0 || screenshotLoading}
                onClick={() => navigateTaskScreenshot(-1)}>
                <i className="bi bi-chevron-left" /> Previous
              </button>
              <div className="admin-task-zoom-group">
                <button type="button" className="admin-task-gallery-btn"
                  disabled={screenshotZoom <= 0.5}
                  onClick={() => setScreenshotZoom((v) => Math.max(0.5, +(v - 0.25).toFixed(2)))}>
                  <i className="bi bi-dash-lg" />
                </button>
                <span>{Math.round(screenshotZoom * 100)}%</span>
                <button type="button" className="admin-task-gallery-btn"
                  disabled={screenshotZoom >= 3}
                  onClick={() => setScreenshotZoom((v) => Math.min(3, +(v + 0.25).toFixed(2)))}>
                  <i className="bi bi-plus-lg" />
                </button>
                <button type="button" className="admin-task-gallery-btn reset"
                  onClick={() => setScreenshotZoom(1)}>Reset</button>
              </div>
              <button type="button" className="admin-task-gallery-btn"
                disabled={screenshotIndex >= screenshotGallery.length - 1 || screenshotLoading}
                onClick={() => navigateTaskScreenshot(1)}>
                Next <i className="bi bi-chevron-right" />
              </button>
            </div>
            <div className="admin-task-screenshot-stage">
              {screenshotLoading ? (
                <div className="admin-task-gallery-loading">
                  <span className="spinner-border spinner-border-sm text-info" />
                  <span>Loading screenshot...</span>
                </div>
              ) : (
                <img src={screenshotPreview.url} alt={screenshotPreview.fileName}
                  className="admin-task-screenshot-preview-image"
                  style={{ transform: `scale(${screenshotZoom})` }} />
              )}
            </div>
          </section>
        </div>
      )}
      </div>
    </section>

    
  );
}


export default AdminProjectsTasks;
