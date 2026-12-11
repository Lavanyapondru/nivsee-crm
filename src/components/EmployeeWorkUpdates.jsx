
import { useState } from "react";
import { api } from "../services/api";
import {
  Clock,
  Upload,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Send,
  FileImage
} from "lucide-react";
import "./EmployeeWorkUpdates.css";

const API_URL = import.meta.env.VITE_API_URL;

const TIME_SLOTS = [
  { start: "10:00:00", end: "11:00:00", label: "10:00 AM - 11:00 AM" },
  { start: "11:00:00", end: "12:00:00", label: "11:00 AM - 12:00 PM" },
  { start: "12:00:00", end: "13:00:00", label: "12:00 PM - 1:00 PM" },
  { start: "13:00:00", end: "14:00:00", label: "1:00 PM - 2:00 PM" },
  { start: "14:00:00", end: "15:00:00", label: "2:00 PM - 3:00 PM" },
  { start: "15:00:00", end: "16:00:00", label: "3:00 PM - 4:00 PM" },
  { start: "16:00:00", end: "17:00:00", label: "4:00 PM - 5:00 PM" },
  { start: "17:00:00", end: "18:00:00", label: "5:00 PM - 6:00 PM" },
  { start: "18:00:00", end: "19:00:00", label: "6:00 PM - 7:00 PM" },
  { start: "19:00:00",  end: "20:00:00", label: "7:00 PM - 8:00 PM", optional: true,},
];

const createEmptyEntries = () =>
  TIME_SLOTS.map((slot) => ({
    startTime: slot.start,
    endTime: slot.end,
    description: "",
    screenshot: null
  }));

const getTodayDate = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const getReportEntries = (report) => {
  if (!report) return [];

  return report.entries || report.workUpdate?.entries || [];
};

const getImageUrl = (path) => {
  if (!path) return "";

  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }

  return `${API_URL}${path.startsWith("/") ? "" : "/"}${path}`;
};

function EmployeeWorkUpdates({
  report,
  loading = false,
  checkedIn,
  checkedOut,
  onSubmitted
}) {
  const [entries, setEntries] = useState(createEmptyEntries);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState({});

  const submittedReport =
    report?.workUpdate ||
    report?.report ||
    report;

  const isSubmitted = Boolean(submittedReport);

  const handleDescriptionChange = (index, value) => {
    setEntries((previous) =>
      previous.map((entry, i) =>
        i === index ? { ...entry, description: value } : entry
      )
    );

    setErrors((previous) => ({
      ...previous,
      [index]: ""
    }));
  };

  const handleScreenshotChange = (index, file) => {
    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {
      setMessage("Please upload a JPG, PNG or WebP image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage("Each screenshot must be 5 MB or smaller.");
      return;
    }

    setMessage("");

    setEntries((previous) =>
      previous.map((entry, i) =>
        i === index ? { ...entry, screenshot: file } : entry
      )
    );
  };
const handleRemoveScreenshot = (index) => {
  setEntries((previous) =>
    previous.map((entry, i) =>
      i === index ? { ...entry, screenshot: null } : entry
    )
  );

  setMessage("");
};
 const validateEntries = () => {
  const nextErrors = {};

  entries.forEach((entry, index) => {
    const slot = TIME_SLOTS[index];

    // Skip the optional slot when it is completely empty
    if (
      slot.optional &&
      !entry.description.trim() &&
      !entry.screenshot
    ) {
      return;
    }

    if (!entry.description.trim()) {
      nextErrors[index] = "Please enter this hour's work update.";
    }
  });

  setErrors(nextErrors);
  return Object.keys(nextErrors).length === 0;
};


const handleSubmit = async (event) => {
  event.preventDefault();
  setMessage("");
  if (!checkedIn || checkedOut) {
    setMessage(
      "You cannot submit Work Updates after checking out."
    );
    return;
  }
  if (!validateEntries()) {
    setMessage(
      "Please complete all nine required hourly descriptions. The 7–8 PM slot is optional."
    );
    return;
  }

  const formData = new FormData();

  formData.append("reportDate", getTodayDate());

  const entriesForBackend = entries
    .filter((entry, index) => {
      const slot = TIME_SLOTS[index];

      if (!slot.optional) return true;

      return (
        entry.description.trim() ||
        entry.screenshot
      );
    })
    .map((entry) => ({
      startTime: entry.startTime,
      endTime: entry.endTime,
      description: entry.description.trim(),
    }));

  // Append entries only once.
  formData.append("entries", JSON.stringify(entriesForBackend));

  // Append screenshots using their corresponding slot indexes.
  entries.forEach((entry, index) => {
    if (entry.screenshot) {
      formData.append(`screenshot_${index}`, entry.screenshot);
    }
  });

  try {
    setSaving(true);

    const response = await api.submitMyWorkUpdates(formData);

    const savedReport =
      response?.workUpdate ||
      response?.report ||
      response?.data ||
      response;

    onSubmitted?.(savedReport);
    setMessage("Your Work Updates have been submitted successfully.");

  } catch (error) {
    console.error("Work Updates submission failed:", error);

    setMessage(
      error.message || "Unable to submit Work Updates. Please try again."
    );

  } finally {
    setSaving(false);
  }
};


  if (loading) {
    return (
      <div className="ewu-status">
        <Clock size={20} />
        <span>Checking today's Work Updates submission...</span>
      </div>
    );
  }

  if (isSubmitted) {
    const submittedEntries = getReportEntries(submittedReport);

    return (
      <section className="ewu-container">
        <div className="ewu-header">
          <div>
            <h2>Today's Work Updates</h2>
            <p>Your report has been submitted successfully.</p>
          </div>

          <span className="ewu-submitted-badge">
            <CheckCircle2 size={15} />
            Submitted
          </span>
        </div>

        <div className="ewu-readonly-notice">
          <LockIcon />
          <span>
            This report is read-only. Submitted Work Updates cannot be
            edited, deleted or submitted again.
          </span>
        </div>

        <div className="ewu-entries">
          {TIME_SLOTS.map((slot, index) => {
            const entry = submittedEntries.find(
              (item) =>
                String(item.start_time || item.startTime || "").slice(0, 5) ===
                slot.start.slice(0, 5)
            ) || submittedEntries[index];

            const screenshot = entry?.screenshot;

            return (
<div
  className={`ewu-row ${slot.optional ? "optional-slot" : ""}`}
  key={slot.start}
  >                <div className="ewu-time">
                  <Clock size={16} />
                  <span>{slot.label}</span>
                </div>

                <div className="ewu-readonly-description">
{entry?.description ||
  (slot.optional
    ? "Not added (optional)"
    : "No description available")}                </div>

                <div className="ewu-screenshot-preview">
                  {screenshot ? (
                    <a
                      href={getImageUrl(screenshot)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <img
                        src={getImageUrl(screenshot)}
                        alt={`Screenshot for ${slot.label}`}
                      />
                      <span>View screenshot</span>
                    </a>
                  ) : (
                    <span className="ewu-no-screenshot">
                      <ImageIcon size={15} />
                      No screenshot
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section className="ewu-container">
      <div className="ewu-header">
        <div>
          <h2>Daily Work Updates</h2>
          <p>
            Enter the work completed during each hourly slot before
            checking in.
          </p>
        </div>

        <span className="ewu-slot-count">
  9 Required + 1 Optional
        </span>
      </div>

      <div className="ewu-info">
        <AlertCircle size={17} />
  <span className="text-white fs-6">
  All nine descriptions are 10:00 AM to 7:00 PM required. The 7:00 PM–8:00 PM
  update is optional. Screenshots are required.
  You can submit this report only once per day.
</span>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="ewu-entries">
          {TIME_SLOTS.map((slot, index) => (
            <div className="ewu-row" key={slot.start}>
              <label className="ewu-time" htmlFor={`ewu-description-${index}`}>
  <Clock size={16} />
  <span>{slot.label}</span>

  {slot.optional && (
    <small className="ewu-optional-label">Optional</small>
  )}
</label>
              <div className="ewu-description-field">
                <input
                  id={`ewu-description-${index}`}
                  type="text"
                  value={entries[index].description}
                  placeholder="Describe the work completed during this hour..."
                  maxLength={500}
                  onChange={(event) =>
                    handleDescriptionChange(index, event.target.value)
                  }
                  disabled={saving}
                />

                {errors[index] && (
                  <small className="ewu-error">{errors[index]}</small>
                )}
              </div>

              <div className="ewu-upload-field">
                <input
                  id={`ewu-screenshot-${index}`}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => {
                    handleScreenshotChange(index, event.target.files?.[0]);
                    event.target.value = "";
                  }}
                  disabled={saving}
                  hidden
                />

                <label
                  htmlFor={`ewu-screenshot-${index}`}
                  className="ewu-upload-button"
                >
                  <Upload size={15} />
                  {entries[index].screenshot
                    ? "Change image"
                    : "Upload image"}
                </label>

           {entries[index].screenshot && (
  <div className="ewu-selected-file">
    <span className="ewu-file-name">
      <FileImage size={13} />
      {entries[index].screenshot.name}
    </span>

    <button
      type="button"
      className="ewu-remove-image"
      onClick={() => handleRemoveScreenshot(index)}
      disabled={saving}
      title="Remove selected image"
    >
      Remove
    </button>
  </div>
)}
              </div>
            </div>
          ))}
        </div>

        {message && (
          <div
            className={`ewu-message ${
              message.includes("successfully") ? "success" : "error"
            }`}
          >
            {message.includes("successfully") ? (
              <CheckCircle2 size={17} />
            ) : (
              <AlertCircle size={17} />
            )}
            <span>{message}</span>
          </div>
        )}

        <div className="ewu-footer">
          <span>Accepted: JPG, PNG, WebP · Maximum 5 MB per image</span>

          <button
            type="submit"
            className="ewu-submit-button"
           disabled={saving || !checkedIn || checkedOut}
          >
            <Send size={16} />
            {saving ? "Submitting..." : "Submit Work Updates"}
          </button>
        </div>
      </form>
    </section>
  );
}

function LockIcon() {
  return <AlertCircle size={17} />;
}

export default EmployeeWorkUpdates;
