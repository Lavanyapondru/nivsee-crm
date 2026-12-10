
const EMPLOYEE_API = "http://192.168.0.100:5000";
const ADMIN_API = "http://192.168.0.100:5001";
const REPORTING_API = "http://192.168.0.100:5002";
const LEAVE_API = "http://192.168.0.100:5003";
const PROJECT_API = "http://192.168.0.100:5004";
const TASK_API = "http://192.168.0.100:5005";
// New Node.js backend

const API_URL = import.meta.env.VITE_API_URL;
const AUTH_API = `${API_URL}/api/auth`;


// Common helper for protected attendance API requests
const attendanceRequest = async (endpoint, options = {}) => {
  const token = localStorage.getItem("nivsee_employee_token");

  if (!token) {
    throw new Error("Employee token not found. Please login again.");
  }

  const response = await fetch(
    `${API_URL}/api/attendance${endpoint}`,
    {
      ...options,
      headers: {
        ...(options.body
          ? { "Content-Type": "application/json" }
          : {}),
        ...options.headers,
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Attendance request failed");
  }

  return data;
};


// PROTECTED EMPLOYEE LEAVE API REQUEST


const employeeLeaveRequest = async (endpoint, options = {}) => {
  const token = localStorage.getItem("nivsee_employee_token");

  if (!token) {
    throw new Error("Employee token not found. Please login again.");
  }

  const response = await fetch(
    `${API_URL}/api/leaves${endpoint}`,
    {
      ...options,
      headers: {
        ...(options.body
          ? { "Content-Type": "application/json" }
          : {}),
        ...options.headers,
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Employee leave request failed");
  }

  return data;
};


// PROTECTED ADMIN LEAVE API REQUEST
const adminLeaveRequest = async (endpoint, options = {}) => {
  const token = localStorage.getItem("nivsee_admin_token");

  if (!token) {
    throw new Error("Admin token not found. Please login again.");
  }

  const response = await fetch(
    `${API_URL}/api/leaves${endpoint}`,
    {
      ...options,
      headers: {
        ...(options.body
          ? { "Content-Type": "application/json" }
          : {}),
        ...options.headers,
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Admin leave request failed");
  }

  return data;
};




// Protected API helper for admin attendance
const adminAttendanceRequest = async () => {
    const token = localStorage.getItem("nivsee_admin_token");

    if (!token) {
        throw new Error("Admin token not found. Please login again.");
    }

    const response = await fetch(
        `${API_URL}/api/admin/attendance`,
        {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    );

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.message || "Unable to fetch admin attendance"
        );
    }

    return data;
};
// ==========================================
// PROJECT API HELPERS - NODE.JS + MYSQL
// ==========================================

const adminProjectRequest = async (endpoint, options = {}) => {
  const token = localStorage.getItem("nivsee_admin_token");

  if (!token) {
    throw new Error("Admin token not found. Please login again.");
  }

  const response = await fetch(
    `${API_URL}/api/projects${endpoint}`,
    {
      ...options,
      headers: {
        ...(options.body
          ? { "Content-Type": "application/json" }
          : {}),
        ...options.headers,
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Project request failed");
  }

  return data;
};


// Convert React project data into MySQL API format
const mapProjectToBackend = (project) => ({
  project_name: project.projectName,
  requirement_category: project.requirementCategory || null,
  description: project.description || "",
  technologies: Array.isArray(project.technologies)
    ? project.technologies.join(", ")
    : project.technologies || "",
  frontend_technology: project.frontendTechnology || null,
  backend_technology: project.backendTechnology || null,
  database_technology: project.databaseTechnology || null,
  client_name: project.clientName || null,
  duration: Number(project.duration) || 0,
  start_date: project.startDate || null,
  end_date: project.endDate || null,
  status: project.status || "Planning",
});
// Protected API helper for Admin Leave Management

const mapProjectFromBackend = (project) => ({
  ...project,

  id: project.id,
  projectName: project.project_name || "",

  requirementCategory: project.requirement_category || "",

  description: project.description || "",

  technologies: (project.technologies || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean),

  frontendTechnology: project.frontend_technology || "",
  backendTechnology: project.backend_technology || "",
  databaseTechnology: project.database_technology || "",

  clientName: project.client_name || "",

  duration: project.duration ?? 0,

  startDate: project.start_date
    ? String(project.start_date).slice(0, 10)
    : "",

  endDate: project.end_date
    ? String(project.end_date).slice(0, 10)
    : "",

  status: project.status || "Planning",

  projectAdmin: project.admin_name || "",
});

// Protected API helper for employee task requests
const employeeTaskRequest = async (endpoint, options = {}) => {
  const token = localStorage.getItem("nivsee_employee_token");

  if (!token) {
    throw new Error("Employee token not found. Please login again.");
  }

  const response = await fetch(`${API_URL}/api/tasks${endpoint}`, {
    ...options,
    headers: {
// Set JSON content type only for normal JSON requests.
// FormData must set its own multipart boundary.
...(options.body && !(options.body instanceof FormData)
  ? { "Content-Type": "application/json" }
  : {}),
      ...options.headers,
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Employee task request failed");
  }

  return data;
};

// ==========================================
// PROTECTED EMPLOYEE NOTIFICATION API
// ==========================================

const employeeNotificationRequest = async (endpoint, options = {}) => {
  const token = localStorage.getItem("nivsee_employee_token");

  if (!token) {
    throw new Error("Employee token not found. Please login again.");
  }

  const response = await fetch(
    `${API_URL}/api/notifications${endpoint}`,
    {
      ...options,
      headers: {
        ...(options.body
          ? { "Content-Type": "application/json" }
          : {}),
        ...options.headers,
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Employee notification request failed"
    );
  }

  return data;
};

const mapTaskFromBackend = (task) => ({
  ...task,
  id: task.id,

  taskName: task.task_name || task.taskName || "",
  projectId: task.project_id ?? task.projectId,
  projectName: task.projectName || task.project_name || "",

  employeeRecordId: task.employee_id ?? task.employeeRecordId,
  employeeId: task.employeeCode || task.employee_code || task.employeeId || "",
  employeeName: task.employeeName || task.employee_name || "",

  assignedAt: task.assigned_at || task.assignedAt || null,
  deadline: task.deadline || null,

  employeeMessage:
    task.employee_message || task.employeeMessage || "",

  employeeSubmittedAt:
    task.employee_submitted_at || task.employeeSubmittedAt || null,

  estimatedHours:
    task.estimated_hours ?? task.estimatedHours ?? null,

  totalTimeSeconds:
    task.total_time_seconds ?? task.time_spent_seconds ?? 0,

  status: task.status || "Pending",
}); 


// ==========================================
// PROTECTED EMPLOYEE WORK UPDATES API
// ==========================================

const employeeWorkUpdateRequest = async (endpoint, options = {}) => {
  const token = localStorage.getItem("nivsee_employee_token");

  if (!token) {
    throw new Error("Employee token not found. Please login again.");
  }

  const response = await fetch(
    `${API_URL}/api/work-updates${endpoint}`,
    {
      ...options,
      headers: {
        // FormData must set its own multipart Content-Type boundary.
        ...(options.body && !(options.body instanceof FormData)
          ? { "Content-Type": "application/json" }
          : {}),
        ...options.headers,
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Work Updates request failed");
  }

  return data;
};

// ==========================================
// PROTECTED ADMIN WORK UPDATES API
// ==========================================
const adminWorkUpdateRequest = async (endpoint, options = {}) => {
  const token = localStorage.getItem("nivsee_admin_token");

  if (!token) {
    throw new Error("Admin token not found. Please login again.");
  }

  const response = await fetch(
    `${API_URL}/api/work-updates${endpoint}`,
    {
      ...options,
      headers: {
        ...options.headers,
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Admin Work Updates request failed."
    );
  }

  return data;
};

export const api = {

// Admin login using Node.js + MySQL + JWT
adminLogin: async (email, password) => {
  const response = await fetch(`${AUTH_API}/admin-login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ email, password })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Admin login failed");
  }

  return data;
},


// Employee login using Node.js + MySQL + JWT
employeeLogin: async (identifier, password) => {
    const response = await fetch(`${AUTH_API}/employee-login`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            identifier: identifier.trim(),
            password
        })
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Employee login failed");
    }

    return data;
},

// Verify protected employee dashboard access
getEmployeeDashboard: async (token) => {
    const response = await fetch(`${AUTH_API}/employee-dashboard`, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Unable to access employee dashboard");
    }

    return data;
},


// Get protected admin dashboard
getAdminDashboard: async (token) => {
  const response = await fetch(`${AUTH_API}/admin-dashboard`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to access admin dashboard");
  }

  return data;
},

// Get the logged-in employee's own profile
getMyEmployeeProfile: async () => {
    const token = localStorage.getItem("nivsee_employee_token");

    if (!token) {
        throw new Error("Employee token not found. Please login again.");
    }

    const response = await fetch(`${AUTH_API}/employee-profile`, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Unable to fetch employee profile");
    }

    return data.employee;
},


// Change logged-in employee password
changeEmployeePassword: async ({
    currentPassword,
    newPassword,
    confirmPassword
}) => {
    const token = localStorage.getItem("nivsee_employee_token");

    if (!token) {
        throw new Error("Employee token not found. Please login again.");
    }

    const response = await fetch(
        `${AUTH_API}/employee/change-password`,
        {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
                currentPassword,
                newPassword,
                confirmPassword
            })
        }
    );

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.message || "Unable to change password."
        );
    }

    return data;
},

  // Employee login: email, employee ID or phone
  getEmployees: async (loginValue) => {
    const value = loginValue.trim().toLowerCase();
    const normalizedValue = value.replace(/\D/g, "");

    const response = await fetch(`${EMPLOYEE_API}/employees`);

    if (!response.ok) {
      throw new Error("Unable to fetch employee details");
    }

    const employees = await response.json();

    return employees.filter((employee) => {
      return (
        employee.email?.toLowerCase() === value ||
        employee.id?.toLowerCase() === value ||
        (
          normalizedValue.length > 0 &&
          employee.phone?.replace(/\D/g, "") === normalizedValue
        )
      );
    });
  },

  // Activate or deactivate employee
updateEmployeeStatus: async (employeeId, status) => {
    const token = localStorage.getItem("nivsee_admin_token");

    const response = await fetch(
        `${API_URL}/api/employees/${encodeURIComponent(employeeId)}/status`,
        {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ status })
        }
    );

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Unable to update employee status");
    }

    return data;
},

// Get attendance history for a selected employee (Admin)
getEmployeeAttendance: async (employeeId) => {
    const token = localStorage.getItem("nivsee_admin_token");

    if (!token) {
        throw new Error("Admin token not found. Please login again.");
    }

    const response = await fetch(
        `${API_URL}/api/admin/attendance/employee/${encodeURIComponent(employeeId)}`,
        {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    );

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.message || "Unable to fetch employee attendance"
        );
    }

    return data.attendance || [];
},

  // Admin login: email
  getAdmins: async (email) => {
  const response = await fetch(
    `${ADMIN_API}/admins?email=${encodeURIComponent(email.trim())}`
  );

  if (!response.ok) {
    throw new Error("Unable to fetch admin details");
  }

  return response.json();
},

 
// Get all employees from Node.js + MySQL
getAllEmployees: async () => {
    const token = localStorage.getItem("nivsee_admin_token");

    const response = await fetch(`${AUTH_API.replace("/api/auth", "/api/employees")}`, {
        method: "GET",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Unable to fetch employees");
    }
console.log("Full API Response:", data);
console.log("Employee Records:", data.employees);
    return data.employees;
},


// ==========================================
// EXPORT EMPLOYEE RECORDS AS CSV
// ==========================================

exportEmployeesCSV: async () => {

    // Get Admin JWT token
    const token = localStorage.getItem("nivsee_admin_token");

    if (!token) {
        throw new Error("Admin token not found. Please login again.");
    }

    // Request CSV file from backend
    const response = await fetch(
        `${API_URL}/api/employees/export-csv`,
        {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    );

    // Handle backend errors
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));

        throw new Error(
            errorData.message || "Unable to export employee records"
        );
    }

    // Return downloaded file as Blob
    return await response.blob();
},

// Get one employee's complete details
getEmployeeById: async (employeeId) => {
    const token = localStorage.getItem("nivsee_admin_token");

    const response = await fetch(
        `${API_URL}/api/employees/${encodeURIComponent(employeeId)}`,
        {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    );

    const data = await response.json();

    // Display the actual backend error for debugging
    if (!response.ok) {
        console.error("Backend Employee API Error:", data);

        throw new Error(
            data.error ||
            data.message ||
            "Unable to fetch employee details"
        );
    }

    return data.employee;
},

 
// Add employee using Node.js backend and Multer
addEmployee: async (formData) => {

    // Get admin JWT token from localStorage
    const token = localStorage.getItem("nivsee_admin_token");
    // Send employee details and photo to Node.js backend
    const response = await fetch(`${API_URL}/api/employees`, {
        method: "POST",
        // Send admin authentication token
        headers: {
            Authorization: `Bearer ${token}`
        },
        // Send FormData containing text fields and employee photo
        body: formData
    });

    // Read backend response
    const data = await response.json();

    // Handle API errors
    if (!response.ok) {
        throw new Error(data.message || "Unable to add employee");
    }

    // Return successful response
    return data;
},


// ============================================
// ADMIN UPDATES
// ============================================


// ============================================
// ADMIN UPDATES API
// Supports JSON and FormData requests
// ============================================

sendAdminUpdate: async (updateData) => {
    const token = localStorage.getItem("nivsee_admin_token");

    if (!token) {
        throw new Error("Admin token not found. Please login again.");
    }

    // Check whether request contains FormData
    const isFormData = updateData instanceof FormData;

    const response = await fetch(
        `${API_URL}/api/admin/updates`,
        {
            method: "POST",

            headers: {
                // Browser automatically sets multipart boundary for FormData
                ...(isFormData
                    ? {}
                    : { "Content-Type": "application/json" }),

                Authorization: `Bearer ${token}`
            },

            body: isFormData
                ? updateData
                : JSON.stringify(updateData)
        }
    );

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.message || "Unable to send Admin update."
        );
    }

    return data;
},

 

// Update employee using Node.js + MySQL backend
updateEmployee: async (employeeId, formData) => {

    // Get admin JWT token
    const token = localStorage.getItem("nivsee_admin_token");

    // Send updated employee details to backend
    const response = await fetch(
        `${API_URL}/api/employees/${encodeURIComponent(employeeId)}`,
        {
            method: "PUT",

            // Send admin authentication token
            headers: {
                Authorization: `Bearer ${token}`
            },

            // Send employee details and optional photo
            body: formData
        }
    );

    // Read backend response
    const data = await response.json();

    // Handle errors
    if (!response.ok) {
        throw new Error(data.message || "Unable to update employee");
    }

    return data;
},


// ==========================================
// ATTENDANCE API - NODE.JS + MYSQL
// ==========================================

// Get attendance records for the logged-in employee
getAttendance: async (employeeId) => {
  const data = await attendanceRequest("/my", {
    method: "GET",
  });

  // Backend returns { message, attendance }
  return data.attendance || [];
},

// Get all attendance records for Admin Dashboard
// Keeping the existing JSON Server API for now

// Get all employee attendance and work reports from MySQL
getAllAttendance: async () => {
    const data = await adminAttendanceRequest();

    return data.attendance || [];
},

getEmployeeAttendance: async (employeeId) => {
  const token = localStorage.getItem("nivsee_admin_token");

  if (!token) {
    throw new Error("Admin token not found. Please login again.");
  }

  const response = await fetch(
    `${API_URL}/api/admin/attendance/employee/${encodeURIComponent(employeeId)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to fetch employee attendance");
  }

  return data.attendance || [];
},


// Save employee check-in in MySQL
addAttendance: async (attendance) => {
  const data = await attendanceRequest("/check-in", {
    method: "POST",
    body: JSON.stringify({
      date: attendance.date,
    }),
  });

  return data.attendance;
},

// Update check-out, breaks and work report in MySQL
updateAttendance: async (attendanceId, updates) => {
  const id = encodeURIComponent(attendanceId);
  let endpoint = "";
  let method = "PATCH";
  let body;

  // 1. Employee checks out
 if (Object.prototype.hasOwnProperty.call(updates, "checkOut")) {
    endpoint = `/${id}/check-out`;

    body = JSON.stringify({
        earlyCheckoutReason: updates.earlyCheckoutReason || ""
    });
}

  // 2. Employee submits work report
  else if (updates.report) {
    endpoint = `/${id}/report`;
    method = "POST";
    body = JSON.stringify(updates.report);
  }

  // 3. Employee starts or ends a break
  else if (updates.breaks) {
    const lastBreak = updates.breaks[updates.breaks.length - 1];

    if (!lastBreak) {
      throw new Error("Break information is missing.");
    }

    if (lastBreak.end == null) {
      // Start break
      endpoint = `/${id}/break/start`;
      method = "POST";
    } else {
      // End break
      endpoint = `/${id}/break/end`;
      method = "PATCH";
    }
  } else {
    throw new Error("Unsupported attendance update.");
  }

  const data = await attendanceRequest(endpoint, {
    method,
    ...(body ? { body } : {}),
  });

  return data.attendance;
},


// Get attendance records for all employees for admindashboard

// Get all employee attendance and work reports from MySQL
getAllAttendance: async () => {
    const data = await adminAttendanceRequest();

    return data.attendance || [];
},



// ==========================================
// ADMIN ATTENDANCE REPORT API
// Node.js + MySQL + JWT
// ==========================================

getAttendanceReport: async (filters = {}) => {
  const token = localStorage.getItem("nivsee_admin_token");

  if (!token) {
    throw new Error("Admin token not found. Please login again.");
  }

  const queryParams = new URLSearchParams();

  if (filters.startDate) {
    queryParams.append("startDate", filters.startDate);
  }

  if (filters.endDate) {
    queryParams.append("endDate", filters.endDate);
  }

  if (filters.employeeId) {
    queryParams.append("employeeId", filters.employeeId);
  }

  if (filters.status) {
    queryParams.append("status", filters.status);
  }

  const queryString = queryParams.toString();

  const response = await fetch(
    `${API_URL}/api/reports/attendance${queryString ? `?${queryString}` : ""}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Unable to fetch attendance report"
    );
  }

  return data;
},



// ==========================================
// ADMIN LEAVES REPORT API
// Node.js + MySQL + JWT
// ==========================================

getLeaveReport: async (filters = {}) => {
  const token = localStorage.getItem("nivsee_admin_token");

  if (!token) {
    throw new Error("Admin token not found. Please login again.");
  }

  const queryParams = new URLSearchParams();

  if (filters.startDate) {
    queryParams.append("startDate", filters.startDate);
  }

  if (filters.endDate) {
    queryParams.append("endDate", filters.endDate);
  }

  if (filters.employeeCode) {
    queryParams.append("employeeCode", filters.employeeCode);
  }

  if (filters.status) {
    queryParams.append("status", filters.status);
  }

  if (filters.leaveType) {
    queryParams.append("leaveType", filters.leaveType);
  }

  const queryString = queryParams.toString();

  const response = await fetch(
    `${API_URL}/api/reports/leaves${queryString ? `?${queryString}` : ""}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Unable to fetch leave report"
    );
  }

  return data;
},


// LEAVE MANAGEMENT APIs
// Node.js + Express + MySQL + JWT
// ==========================================

// 1. Admin: Get all employee leave applications
getAllLeaves: async () => {
  const data = await adminLeaveRequest("");

  return data.leaves || [];
},

// 2. Employee: Get logged-in employee's leave history
getEmployeeLeaves: async (employeeRecordId) => {
  // Employee identity comes from the verified JWT.
  const data = await employeeLeaveRequest("/my");

  return data.leaves || [];
},

// 3. Employee: Submit a new leave application
addLeave: async (leave) => {
  // Calculate inclusive leave days
  const startDate = new Date(`${leave.fromDate}T00:00:00`);
  const endDate = new Date(`${leave.toDate}T00:00:00`);

  const totalDays =
    Math.round((endDate - startDate) / (1000 * 60 * 60 * 24)) + 1;

  const requestBody = {
    leaveType: leave.leaveType || "General",
    fromDate: leave.fromDate,
    toDate: leave.toDate,
    totalDays,
    reason: leave.reason,
  };

  return await employeeLeaveRequest("", {
    method: "POST",
    body: JSON.stringify(requestBody),
  });
},

// 4. Admin: Approve or reject a leave application
updateLeave: async (leaveId, updates) => {
  const requestBody = {
    status: updates.status,
    remarks: updates.remarks || "",
  };

  return await adminLeaveRequest(
    `/${encodeURIComponent(leaveId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify(requestBody),
    }
  );
},



 
  // ==========================================
  // PROJECTS API - NODE.JS + MYSQL + JWT
  // ==========================================

  getAllProjects: async () => {
    const data = await adminProjectRequest("");

    return (data.projects || []).map(mapProjectFromBackend);
  },

  addProject: async (project) => {
    const data = await adminProjectRequest("", {
      method: "POST",
      body: JSON.stringify(mapProjectToBackend(project)),
    });

    return data.project
      ? mapProjectFromBackend(data.project)
      : data;
  },

  updateProject: async (projectId, updates) => {
    const data = await adminProjectRequest(
      `/${encodeURIComponent(projectId)}`,
      {
        method: "PUT",
        body: JSON.stringify(mapProjectToBackend(updates)),
      }
    );

    return data.project
      ? mapProjectFromBackend(data.project)
      : data;
  },

  deleteProject: async (projectId) => {
    return await adminProjectRequest(
      `/${encodeURIComponent(projectId)}`,
      {
        method: "DELETE",
      }
    );
  },


  // ==========================================
  // TASKS API - NODE.JS + MYSQL + JWT
  // ==========================================

  // Get all tasks (Admin)
getAllTasks: async () => {
  const data = await adminTaskRequest("");
  return (data.tasks || []).map(mapTaskFromBackend);
},


// Get tasks for a selected employee (Admin)
getAdminEmployeeTasks: async (employeeId) => {
  const data = await adminTaskRequest(
    `/employee/${encodeURIComponent(employeeId)}`
  );

  return (data.tasks || []).map(mapTaskFromBackend);
},

// Get screenshots attached to a task (Admin)
getAdminTaskAttachments: async (taskId) => {
  const data = await adminTaskRequest(
    `/${encodeURIComponent(taskId)}/attachments`
  );

  return data.attachments || [];
},

// View a task screenshot (Admin)
viewAdminTaskAttachment: async (attachmentId) => {
  const token = localStorage.getItem("nivsee_admin_token");

  if (!token) {
    throw new Error("Admin token not found. Please login again.");
  }

  const response = await fetch(
    `${API_URL}/api/tasks/attachments/${encodeURIComponent(attachmentId)}/view`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "Unable to load task screenshot.");
  }

  return await response.blob();
},


  // Create and assign task (Admin)
// Create and assign task (Admin)
addTask: async (task) => {
  const data = await adminTaskRequest("", {
    method: "POST",
    body: JSON.stringify({
      project_id: task.projectId,
      employee_id: task.employeeRecordId,
      task_name: task.taskName,
      description: task.description || "",
      deadline: task.deadline || null,
      estimated_hours: Number(task.estimatedHours),
    }),
  });

  return data.task || data;
},

// Update task (Admin)
updateTask: async (taskId, updates) => {
  const data = await adminTaskRequest(
    `/${encodeURIComponent(taskId)}`,
    {
      method: "PUT",
      body: JSON.stringify({
        project_id: updates.project_id ?? updates.projectId,
        employee_id: updates.employee_id ?? updates.employeeRecordId ?? updates.employeeId,
        task_name: updates.task_name ?? updates.taskName,
        description: updates.description || "",
        deadline: updates.deadline ?? updates.dueDate ?? null,
        estimated_hours: Number(
          updates.estimatedHours ?? updates.estimated_hours
        ),
      }),
    }
  );

  return data.task || data;
},

  // Delete task (Admin)
  deleteTask: async (taskId) => {
    return adminTaskRequest(
      `/${encodeURIComponent(taskId)}`,
      { method: "DELETE" }
    );
  },
  // Get tasks assigned to the logged-in employee
getEmployeeTasks: async () => {
  const data = await employeeTaskRequest("/my");
  return (data.tasks || []).map(mapTaskFromBackend);
},

// Get screenshots belonging to one of my assigned tasks
getMyTaskAttachments: async (taskId) => {
  const data = await employeeTaskRequest(
    `/my/${encodeURIComponent(taskId)}/attachments`
  );

  return data.attachments || [];
},

// View a screenshot using the employee's own token
viewMyTaskAttachment: async (attachmentId) => {
  const token = localStorage.getItem("nivsee_employee_token");

  if (!token) {
    throw new Error("Employee token not found. Please login again.");
  }

  const response = await fetch(
    `${API_URL}/api/tasks/my/attachments/${encodeURIComponent(attachmentId)}/view`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!response.ok) {
    let message = "Unable to view screenshot";

    try {
      const data = await response.json();
      message = data.message || message;
    } catch {
      // Keep the default error message
    }

    throw new Error(message);
  }

  return response.blob();
},

// Start a task
startMyTask: async (taskId) => {
  return await employeeTaskRequest(
    `/${encodeURIComponent(taskId)}/start`,
    { method: "POST" }
  );
},

// Pause a task
pauseMyTask: async (taskId) => {
  return await employeeTaskRequest(
    `/${encodeURIComponent(taskId)}/pause`,
    { method: "POST" }
  );
},

// Submit completed task, work update and screenshots
// Submit completed task, work update and screenshots
submitMyTask: async (taskId, formData) => {
  return await employeeTaskRequest(
    `/${encodeURIComponent(taskId)}/submit`,
    {
      method: "POST",
      body: formData,
    }
  );
},


  // ==========================================
  // EMPLOYEE WORK UPDATES APIs
  // ==========================================

  // Get the logged-in employee's submitted work updates
  getMyWorkUpdates: async () => {
    return await employeeWorkUpdateRequest("/my", {
      method: "GET",
    });
  },

  // Submit daily hourly work updates with screenshots
  submitMyWorkUpdates: async (formData) => {
    return await employeeWorkUpdateRequest("", {
      method: "POST",
      body: formData,
    });
  },


// ==========================================
// ADMIN WORK UPDATES APIs
// ==========================================

getAllWorkUpdates: async (filters = {}) => {
  const queryParams = new URLSearchParams();

  if (filters.employeeId) {
    queryParams.append("employeeId", filters.employeeId);
  }

  if (filters.fromDate) {
    queryParams.append("fromDate", filters.fromDate);
  }

  if (filters.toDate) {
    queryParams.append("toDate", filters.toDate);
  }

  const queryString = queryParams.toString();

  return await adminWorkUpdateRequest(
    `/admin${queryString ? `?${queryString}` : ""}`,
    { method: "GET" }
  );
},
// ==========================================
// EMPLOYEE NOTIFICATION APIs
// ==========================================

// Get notification history
getEmployeeNotifications: async () => {
  return await employeeNotificationRequest("/my", {
    method: "GET",
  });
},

// Get unread notification count
getEmployeeUnreadNotificationCount: async () => {
  return await employeeNotificationRequest("/unread-count", {
    method: "GET",
  });
},

// Mark one notification as read
markEmployeeNotificationAsRead: async (notificationId) => {
  return await employeeNotificationRequest(
    `/${encodeURIComponent(notificationId)}/read`,
    {
      method: "PATCH",
    }
  );
},

// Mark all notifications as read
markAllEmployeeNotificationsAsRead: async () => {
  return await employeeNotificationRequest("/read-all", {
    method: "PATCH",
  });
},

};


// ==========================================
// TASKS API HELPER - NODE.JS + MYSQL + JWT
// Keep this helper OUTSIDE the api object.
// ==========================================

const adminTaskRequest = async (endpoint, options = {}) => {
  const token = localStorage.getItem("nivsee_admin_token");

  if (!token) {
    throw new Error("Admin token not found. Please login again.");
  }

  const response = await fetch(`${API_URL}/api/tasks${endpoint}`, {
    ...options,
    headers: {
      ...(options.body
        ? { "Content-Type": "application/json" }
        : {}),
      ...options.headers,
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Task request failed");
  }

  return data;

  
};



