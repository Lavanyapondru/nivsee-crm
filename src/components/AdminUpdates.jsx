
import { useEffect, useMemo, useState } from "react";
import { api } from "../services/api";
import "./AdminUpdates.css";

const INITIAL_FORM = {
  title: "",
  category: "meeting",
  recipientType: "all",
  employeeCode: "",
  date: "",
  time: "",
  locationType: "",
  locationDescription: "",
  message: "",
};

const CATEGORY_OPTIONS = [
  { value: "meeting", label: "Meeting", icon: "bi-people" },
  { value: "event", label: "Event", icon: "bi-calendar-event" },
  {
    value: "client_discussion",
    label: "Client Discussion",
    icon: "bi-briefcase",
  },
];

const LOCATION_OPTIONS = [
  { value: "my_cabin", label: "My Cabin" },
  { value: "meeting_room", label: "Meeting Room" },
  { value: "client_location", label: "Client Location" },
];

// Convert 12-hour time to 24-hour format for backend.
const convertTo24Hour = (time) => {
  const match = time.trim().match(
    /^(0?[1-9]|1[0-2]):([0-5]\d)\s*(AM|PM)$/i
  );

  if (!match) return null;

  let hours = Number(match[1]);
  const minutes = match[2];
  const period = match[3].toUpperCase();

  if (period === "AM" && hours === 12) {
    hours = 0;
  } else if (period === "PM" && hours !== 12) {
    hours += 12;
  }

  return `${String(hours).padStart(2, "0")}:${minutes}`;
};

const AdminUpdates = () => {
  const [form, setForm] = useState(INITIAL_FORM);

  const [employees, setEmployees] = useState([]);
  const [loadingEmployees, setLoadingEmployees] = useState(true);
  const [sending, setSending] = useState(false);

  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  // Load active employees.
  const loadEmployees = async () => {
    try {
      setLoadingEmployees(true);
      setErrorMessage("");

      const response = await api.getAllEmployees();

      const employeeList = Array.isArray(response)
        ? response
        : response?.employees || [];

      const activeEmployees = employeeList.filter(
        (employee) =>
          employee.role === "employee" &&
          String(employee.status).toLowerCase() === "active"
      );

      setEmployees(activeEmployees);
    } catch (error) {
      console.error("Unable to load employees:", error);

      setErrorMessage(
        "Unable to load employees. Please refresh and try again."
      );
    } finally {
      setLoadingEmployees(false);
    }
  };

  useEffect(() => {
    loadEmployees();
  }, []);

  // Employee code helper.
  const getEmployeeCode = (employee) =>
    employee.employeeCode ||
    employee.employee_code ||
    employee.employeeId ||
    "";

  // Selected employee details.
  const selectedEmployee = useMemo(
    () =>
      employees.find(
        (employee) =>
          String(getEmployeeCode(employee)) ===
          String(form.employeeCode)
      ),
    [employees, form.employeeCode]
  );

  // Handle input changes.
  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setSuccessMessage("");
    setErrorMessage("");
  };

  // Handle location selection.
  const handleLocationChange = (event) => {
    const { value } = event.target;

    setForm((previous) => ({
      ...previous,
      locationType: value,
      locationDescription: "",
    }));

    setSuccessMessage("");
    setErrorMessage("");
  };

  // Handle recipient selection.
  const handleRecipientChange = (event) => {
    const { value } = event.target;

    setForm((previous) => ({
      ...previous,
      recipientType: value,
      employeeCode:
        value === "all" ? "" : previous.employeeCode,
    }));

    setSuccessMessage("");
    setErrorMessage("");
  };

  // Submit update.
  const handleSubmit = async (event) => {
    event.preventDefault();

    setSuccessMessage("");
    setErrorMessage("");

    if (!form.title.trim()) {
      setErrorMessage("Please enter an update title.");
      return;
    }

    if (!form.date) {
      setErrorMessage("Please select the date.");
      return;
    }

    if (!form.time.trim()) {
      setErrorMessage("Please enter the time.");
      return;
    }

    const time24Hour = convertTo24Hour(form.time);

    if (!time24Hour) {
      setErrorMessage(
        "Please enter a valid time in 09:50 AM format."
      );
      return;
    }

    if (!form.locationType) {
      setErrorMessage("Please select a location.");
      return;
    }

    if (
      form.locationType === "client_location" &&
      !form.locationDescription.trim()
    ) {
      setErrorMessage(
        "Please enter the client location description."
      );
      return;
    }

    if (
      form.recipientType === "individual" &&
      !form.employeeCode
    ) {
      setErrorMessage("Please select an employee.");
      return;
    }

    if (!form.message.trim()) {
      setErrorMessage("Please enter the update message.");
      return;
    }

    // API payload.
    const payload = {
      title: form.title.trim(),
      message: form.message.trim(),
      category: form.category,
      recipientType: form.recipientType,

      date: form.date,
      time: time24Hour,

      locationType: form.locationType,

      locationDescription:
        form.locationType === "client_location"
          ? form.locationDescription.trim()
          : "",

      ...(form.recipientType === "individual" && {
        employeeCode: form.employeeCode,
      }),
    };

    try {
      setSending(true);

      const response = await api.sendAdminUpdate(payload);

      setSuccessMessage(
        response.message || "Update sent successfully!"
      );

      setForm(INITIAL_FORM);
    } catch (error) {
      console.error("Unable to send Admin update:", error);

      setErrorMessage(
        error.message ||
          "Unable to send update. Please try again."
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="admin-updates-module">

      {/* Page Heading */}
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h4 className="fw-bold mb-1">
            <i className="bi bi-megaphone-fill text-info me-2"></i>
            Admin Updates
          </h4>

          <p className="text-secondary mb-0">
            Share important announcements with your employees.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-outline-info"
          onClick={loadEmployees}
          disabled={loadingEmployees}
        >
          <i className="bi bi-arrow-clockwise me-2"></i>
          Refresh Employees
        </button>
      </div>

      {/* Summary Cards */}
      <div className="row g-3 mb-4">

        <div className="col-md-6">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-3 bg-info bg-opacity-10 p-3">
                <i className="bi bi-people-fill fs-3 text-info"></i>
              </div>

              <div>
                <h4 className="fw-bold mb-0">
                  {loadingEmployees ? "--" : employees.length}
                </h4>

                <small className="text-secondary">
                  Active Employees
                </small>
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-6">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body d-flex align-items-center gap-3">
              <div className="rounded-3 bg-primary bg-opacity-10 p-3">
                <i className="bi bi-broadcast fs-3 text-primary"></i>
              </div>

              <div>
                <h5 className="fw-bold mb-0">Real-time</h5>

                <small className="text-secondary">
                  Employee notification delivery
                </small>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Update Form */}
      <div className="card border-0 shadow-sm">

        <div className="card-header bg-transparent py-3">
          <h5 className="fw-bold mb-1">
            <i className="bi bi-send-fill text-info me-2"></i>
            Create New Update
          </h5>

          <small className="text-secondary">
            Complete the details below to notify employees.
          </small>
        </div>

        <div className="card-body p-4">

          <form onSubmit={handleSubmit}>

            {/* Title */}
            <div className="mb-4">
              <label className="form-label fw-semibold">
                Update Title <span className="text-danger">*</span>
              </label>

              <input
                type="text"
                name="title"
                className="form-control"
                placeholder="Enter update title"
                value={form.title}
                onChange={handleChange}
                maxLength={255}
                required
              />
            </div>

            {/* Category */}
            <div className="mb-4">
              <label className="form-label fw-semibold">
                Update Category <span className="text-danger">*</span>
              </label>

              <div className="row g-3">
                {CATEGORY_OPTIONS.map((category) => (
                  <div className="col-md-4" key={category.value}>
                    <label
                      className={`border rounded-3 p-3 d-flex align-items-center gap-2 h-100 ${
                        form.category === category.value
                          ? "border-info bg-info bg-opacity-10"
                          : ""
                      }`}
                      style={{ cursor: "pointer" }}
                    >
                      <input
                        type="radio"
                        name="category"
                        value={category.value}
                        checked={form.category === category.value}
                        onChange={handleChange}
                      />

                      <i className={`${category.icon} text-info fs-5`}></i>

                      <span className="fw-semibold">
                        {category.label}
                      </span>
                    </label>
                  </div>
                ))}
              </div>
            </div>

            {/* Date, Time and Location - Same Row */}
            <div className="row g-3 mb-4">

              {/* Date */}
              <div className="col-md-4">
                <label className="form-label fw-semibold">
                  <i className="bi bi-calendar3 text-info me-2"></i>
                  Date <span className="text-danger">*</span>
                </label>

                <input
                  type="date"
                  name="date"
                  className="form-control"
                  value={form.date}
                  onChange={handleChange}
                  required
                />
              </div>

              {/* Time */}
              <div className="col-md-4">
                <label className="form-label fw-semibold">
                  <i className="bi bi-clock text-info me-2"></i>
                  Time <span className="text-danger">*</span>
                </label>

                <input
                  type="text"
                  name="time"
                  className="form-control"
                  placeholder="09:50 AM"
                  value={form.time}
                  onChange={handleChange}
                  pattern="(0?[1-9]|1[0-2]):[0-5][0-9]\s?(AM|PM|am|pm)"
                  title="Enter time in 09:50 AM format"
                  maxLength={8}
                  required
                />

                <small className="text-secondary">
                  Example: 09:50 AM
                </small>
              </div>

              {/* Location */}
              <div className="col-md-4">
                <label className="form-label fw-semibold">
                  <i className="bi bi-geo-alt text-info me-2"></i>
                  Location <span className="text-danger">*</span>
                </label>

                <select
                  name="locationType"
                  className="form-select"
                  value={form.locationType}
                  onChange={handleLocationChange}
                  required
                >
                  <option value="">Select Location</option>

                  {LOCATION_OPTIONS.map((location) => (
                    <option
                      key={location.value}
                      value={location.value}
                    >
                      {location.label}
                    </option>
                  ))}
                </select>
              </div>

            </div>

            {/* Client Location Description - Only for Client Location */}
            {form.locationType === "client_location" && (
              <div className="mb-4">

                <label className="form-label fw-semibold">
                  <i className="bi bi-pin-map-fill text-info me-2"></i>
                  Client Location Description
                  <span className="text-danger"> *</span>
                </label>

                <textarea
                  name="locationDescription"
                  className="form-control"
                  rows="3"
                  placeholder="Enter client name, address, building name, area, or meeting location..."
                  value={form.locationDescription}
                  onChange={handleChange}
                  required
                />

                <small className="text-secondary">
                  Enter the complete client location details.
                </small>

              </div>
            )}

            {/* Recipient Type */}
            <div className="mb-4">

              <label className="form-label fw-semibold">
                Send Update To <span className="text-danger">*</span>
              </label>

              <select
                name="recipientType"
                className="form-select"
                value={form.recipientType}
                onChange={handleRecipientChange}
              >
                <option value="all">
                  All Active Employees
                </option>

                <option value="individual">
                  Individual Employee
                </option>
              </select>

            </div>

            {/* Individual Employee Dropdown */}
            {form.recipientType === "individual" && (
              <div className="mb-4">

                <label className="form-label fw-semibold">
                  Select Employee <span className="text-danger">*</span>
                </label>

                <select
                  name="employeeCode"
                  className="form-select"
                  value={form.employeeCode}
                  onChange={handleChange}
                  disabled={loadingEmployees}
                  required
                >
                  <option value="">
                    {loadingEmployees
                      ? "Loading employees..."
                      : "Select an employee"}
                  </option>

                  {employees.map((employee) => {
                    const code = getEmployeeCode(employee);

                    return (
                      <option key={code} value={code}>
                        {employee.name} ({code})
                      </option>
                    );
                  })}
                </select>

                {selectedEmployee && (
                  <div className="alert alert-info mt-3 mb-0">

                    <strong>Selected Employee:</strong>{" "}
                    {selectedEmployee.name}

                    <br />

                    <strong>Employee Code:</strong>{" "}
                    {getEmployeeCode(selectedEmployee)}

                    <br />

                    <strong>Email:</strong>{" "}
                    {selectedEmployee.email || "--"}

                  </div>
                )}

                {!loadingEmployees && employees.length === 0 && (
                  <small className="text-danger d-block mt-2">
                    No active employees available.
                  </small>
                )}

              </div>
            )}

            {/* Update Message */}
            <div className="mb-4">

              <label className="form-label fw-semibold">
                Update Message <span className="text-danger">*</span>
              </label>

              <textarea
                name="message"
                className="form-control"
                rows="6"
                placeholder="Enter meeting details, event information, client discussion updates, etc."
                value={form.message}
                onChange={handleChange}
                required
              />

              <small className="text-secondary">
                Write clear and complete information for the recipient.
              </small>

            </div>

            {/* Success Message */}
            {successMessage && (
              <div className="alert alert-success d-flex align-items-center gap-2">
                <i className="bi bi-check-circle-fill"></i>
                {successMessage}
              </div>
            )}

            {/* Error Message */}
            {errorMessage && (
              <div className="alert alert-danger d-flex align-items-center gap-2">
                <i className="bi bi-exclamation-circle-fill"></i>
                {errorMessage}
              </div>
            )}

            {/* Submit Buttons */}
            <div className="d-flex justify-content-end gap-2 flex-wrap">

              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => {
                  setForm(INITIAL_FORM);
                  setSuccessMessage("");
                  setErrorMessage("");
                }}
                disabled={sending}
              >
                <i className="bi bi-arrow-counterclockwise me-2"></i>
                Reset
              </button>

              <button
                type="submit"
                className="btn btn-info text-dark fw-semibold px-4"
                disabled={
                  sending ||
                  loadingEmployees ||
                  (form.recipientType === "individual" &&
                    employees.length === 0)
                }
              >
                {sending ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2"></span>
                    Sending...
                  </>
                ) : (
                  <>
                    <i className="bi bi-send-fill me-2"></i>
                    Send Update
                  </>
                )}
              </button>

            </div>

          </form>
        </div>
      </div>

    </div>
  );
};

export default AdminUpdates;
