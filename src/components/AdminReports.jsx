
// import { useCallback, useEffect, useMemo, useState } from "react";
// import { MaterialReactTable } from "material-react-table";
// import {
//   FileSpreadsheet,
//   RefreshCw,
//   Users,
//   Clock,
//   Coffee,
//   CalendarCheck,
// } from "lucide-react";
// import { api } from "../services/api";
// import "./Reports.css";
// import LeavesReports from "./AdminReports/LeavesReports";
// import ComingSoon from "./AdminReports/ComingSoon";

// const INITIAL_FILTERS = {
//   startDate: "",
//   endDate: "",
//   employeeId: "",
//   status: "",
// };

// const formatDuration = (seconds = 0) => {
//   const totalMinutes = Math.floor(Number(seconds || 0) / 60);
//   const hours = Math.floor(totalMinutes / 60);
//   const minutes = totalMinutes % 60;

//   return `${hours}h ${minutes}m`;
// };

// const formatDate = (value) => {
//   if (!value) return "-";

//   const date = new Date(value);
//   if (Number.isNaN(date.getTime())) return String(value);

//   return date.toLocaleDateString("en-IN");
// };

// const formatTime = (value) => {
//   if (!value) return "-";

//   // Your attendance timestamps may be stored as milliseconds.
//   const date = new Date(Number(value));
//   if (Number.isNaN(date.getTime())) return String(value);

//   return date.toLocaleTimeString("en-IN", {
//     hour: "2-digit",
//     minute: "2-digit",
//   });
// };

// const getStatusLabel = (status) => {
//   const labels = {
//     checked_out: "Checked Out",
//     working: "Working",
//     on_break: "On Break",
//     missed_checkout: "Missed Checkout",
//   };

//   return labels[status] || status || "-";
// };

// function AdminReports() {
//   const [filters, setFilters] = useState(INITIAL_FILTERS);
//   const [appliedFilters, setAppliedFilters] = useState(INITIAL_FILTERS);
//   const [report, setReport] = useState(null);
//   const [loading, setLoading] = useState(false);
//   const [error, setError] = useState("");
//   const [activeReportTab, setActiveReportTab] = useState("attendance");

//   const fetchReport = useCallback(async (selectedFilters) => {
//     try {
//       setLoading(true);
//       setError("");

//       const data = await api.getAttendanceReport(selectedFilters);
//       console.log("Attendance Report API Response:", data);
// console.log("First Attendance Record:", data.data?.[0]);
//       setReport(data);
//     } catch (err) {
//       setError(err.message || "Unable to load attendance report.");
//       setReport(null);
//     } finally {
//       setLoading(false);
//     }
//   }, []);

//   useEffect(() => {
//     fetchReport(appliedFilters);
//   }, [fetchReport, appliedFilters]);

//   const records = report?.data || [];
//   const summary = report?.summary || {};
//   const dailyAttendance = report?.dailyAttendance || [];


// const columns = useMemo(
//   () => [
//     {
//       accessorKey: "attendanceDate",
//       header: "Date",
//       Cell: ({ cell }) => formatDate(cell.getValue()),
//     },
//     {
//       accessorKey: "employeeName",
//       header: "Employee Name",
//     },
//     {
//       accessorKey: "employeeCode",
//       header: "Employee ID",
//     },
//     {
//       accessorKey: "checkIn",
//       header: "Check In",
//       Cell: ({ cell }) => formatTime(cell.getValue()),
//     },
//     {
//       accessorKey: "checkOut",
//       header: "Check Out",
//       Cell: ({ cell }) => formatTime(cell.getValue()),
//     },
//     {
//       accessorKey: "totalBreakSeconds",
//       header: "Break Duration",
//       Cell: ({ cell }) =>
//         formatDuration(cell.getValue() ?? 0),
//     },
//     {
//       accessorKey: "attendanceStatus",
//       header: "Status",
//       Cell: ({ cell }) => (
//         <span className={`report-status ${cell.getValue() || ""}`}>
//           {getStatusLabel(cell.getValue())}
//         </span>
//       ),
//     },
//     {
//       accessorKey: "reportSubmitted",
//       header: "Report Submitted",
//       Cell: ({ cell }) =>
//         cell.getValue() ? "Yes" : "No",
//     },
//   ],
//   []
// );


//   const handleFilterChange = (event) => {
//     const { name, value } = event.target;

//     setFilters((previous) => ({
//       ...previous,
//       [name]: value,
//     }));
//   };

//   const handleApplyFilters = (event) => {
//     event.preventDefault();

//     if (
//       filters.startDate &&
//       filters.endDate &&
//       filters.startDate > filters.endDate
//     ) {
//       setError("Start date cannot be after end date.");
//       return;
//     }

//     setAppliedFilters({ ...filters });
//   };

//   const handleResetFilters = () => {
//     setFilters(INITIAL_FILTERS);
//     setAppliedFilters(INITIAL_FILTERS);
//   };

//   const exportCSV = () => {
//     if (!records.length) {
//       setError("There are no attendance records to export.");
//       return;
//     }

//     const headings = [
//       "Date",
//       "Employee Name",
//       "Employee ID",
//       "Email",
//       "Check In",
//       "Check Out",
//       "Break Duration",
//       "Status",
//       "Report Submitted",
//     ];

//     const rows = records.map((record) => [
//       formatDate(record.attendance_date),
//       record.employee_name || record.name || "",
//       record.employee_code || record.employee_id || "",
//       record.email || "",
//       formatTime(record.check_in),
//       formatTime(record.check_out),
//       formatDuration(
//         record.totalBreakSeconds ??
//         record.total_break_seconds ??
//         0
//       ),
//       getStatusLabel(record.status),
//       record.report_submitted ? "Yes" : "No",
//     ]);

//     const csvContent = [headings, ...rows]
//       .map((row) =>
//         row
//           .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
//           .join(",")
//       )
//       .join("\n");

//     const blob = new Blob(["\uFEFF" + csvContent], {
//       type: "text/csv;charset=utf-8;",
//     });

//     const url = URL.createObjectURL(blob);
//     const link = document.createElement("a");

//     link.href = url;
//     link.download = "attendance-report.csv";
//     link.click();

//     URL.revokeObjectURL(url);
//   };

//   const chartMaximum = Math.max(
//     1,
//     ...dailyAttendance.map((item) => Number(item.totalRecords || item.total || 0))
//   );

//   return (
//     <div className="admin-reports">
//       <div className="reports-heading">
//         <div>
//           <h3>Reports & Analytics</h3>
//           <p>Attendance reports based on actual employee records</p>
//         </div>

//        {activeReportTab === "attendance" && (
//   <button
//     type="button"
//     className="reports-export-btn"
//     onClick={exportCSV}
//     disabled={!records.length}
//   >
//     <FileSpreadsheet size={17} />
//     Export Excel (CSV)
//   </button>
// )}
//       </div>

//     <div className="reports-tabs">
//   <button
//     type="button"
//     className={activeReportTab === "attendance" ? "active" : ""}
//     onClick={() => setActiveReportTab("attendance")}
//   >
//     Attendance
//   </button>

//   <button
//     type="button"
//     className={activeReportTab === "leaves" ? "active" : ""}
//     onClick={() => setActiveReportTab("leaves")}
//   >
//     Leaves
//   </button>

//   <button type="button" disabled>
//     Projects
//   </button>

//   <button type="button" disabled>
//     Tasks
//   </button>
// </div>


// {activeReportTab === "leaves" ? (
//   <LeavesReports />
// ) : (
//   <>
//     {/* Keep your EXISTING Attendance filters, cards,
//         charts and Material React Table here. */}
//   </>
// )}


//       <form className="reports-filter-card" onSubmit={handleApplyFilters}>
//         <div className="reports-filter-grid">
//           <label>
//             Start Date
//             <input
//               type="date"
//               name="startDate"
//               value={filters.startDate}
//               onChange={handleFilterChange}
//             />
//           </label>

//           <label>
//             End Date
//             <input
//               type="date"
//               name="endDate"
//               value={filters.endDate}
//               onChange={handleFilterChange}
//             />
//           </label>
// <input
//   type="text"
//   name="employeeId"
//   placeholder="Enter employee code (e.g. NVS0001)"
//   value={filters.employeeId}
//   onChange={handleFilterChange}
// />

//           <label>
//             Attendance Status
//             <select
//               name="status"
//               value={filters.status}
//               onChange={handleFilterChange}
//             >
//               <option value="">All Statuses</option>
//               <option value="checked_out">Checked Out</option>
//               <option value="working">Working</option>
//               <option value="on_break">On Break</option>
//               <option value="missed_checkout">Missed Checkout</option>
//             </select>
//           </label>
//         </div>

//         <div className="reports-filter-actions">
//           <button type="submit" className="reports-apply-btn">
//             Apply Filters
//           </button>

//           <button
//             type="button"
//             className="reports-reset-btn"
//             onClick={handleResetFilters}
//           >
//             <RefreshCw size={15} />
//             Reset
//           </button>
//         </div>
//       </form>

//       {error && (
//         <div className="reports-error" role="alert">
//           {error}
//         </div>
//       )}

//       {loading ? (
//         <div className="reports-loading">Loading attendance report...</div>
//       ) : (
//         <>
//           <div className="reports-summary-grid">
//             <div className="reports-summary-card">
//               <Users />
//               <span>Total Records</span>
//               <strong>{summary.totalRecords ?? records.length}</strong>
//             </div>

//             <div className="reports-summary-card">
//               <CalendarCheck />
//               <span>Checked Out</span>
//               <strong>{summary.checkedOut ?? 0}</strong>
//             </div>

//             <div className="reports-summary-card">
//               <Clock />
//               <span>Currently Working</span>
//               <strong>{summary.currentlyWorking ?? 0}</strong>
//             </div>

//             <div className="reports-summary-card">
//               <Coffee />
//               <span>Total Break Time</span>
//               <strong>
//                 {formatDuration(summary.totalBreakSeconds ?? 0)}
//               </strong>
//             </div>
//           </div>

//           <section className="reports-chart-card">
//             <h5>Daily Attendance Overview</h5>

//             {dailyAttendance.length ? (
//               <div className="reports-chart">
//                 {dailyAttendance.map((item, index) => {
//                   const total = Number(
//                     item.totalRecords || item.total || 0
//                   );
//                   const height = Math.max(
//                     5,
//                     (total / chartMaximum) * 100
//                   );

//                   return (
//                     <div className="reports-chart-column" key={item.date || index}>
//                       <strong>{total}</strong>
//                       <div className="reports-chart-track">
//                         <div
//                           className="reports-chart-bar"
//                           style={{ height: `${height}%` }}
//                         />
//                       </div>
//                       <span>{formatDate(item.date || item.attendance_date)}</span>
//                     </div>
//                   );
//                 })}
//               </div>
//             ) : (
//               <p className="reports-empty">
//                 No daily attendance data for the selected filters.
//               </p>
//             )}
//           </section>

//           <section className="reports-table-card">
//             <div className="reports-table-heading">
//               <h5>Attendance Details</h5>
//               <span>{records.length} records</span>
//             </div>

//             <MaterialReactTable
//               columns={columns}
//               data={records}
//               enableColumnFilters
//               enableSorting
//               enablePagination
//               initialState={{
//                 pagination: { pageSize: 10, pageIndex: 0 },
//                 density: "compact",
//               }}
//               muiTablePaperProps={{
//                 elevation: 0,
//                 className: "reports-mrt-paper",
//               }}
//               muiTopToolbarProps={{
//   sx: {
//     backgroundColor: "var(--navy) !important",
//     color: "var(--white) !important",
//   },
// }}

// muiBottomToolbarProps={{
//   sx: {
//     backgroundColor: "var(--navy) !important",
//     color: "var(--white) !important",
//   },
// }}

// muiTableContainerProps={{
//   sx: {
//     backgroundColor: "var(--navy-light)",
//   },
// }}

// muiSearchTextFieldProps={{
//   sx: {
//     "& .MuiInputBase-root": {
//       color: "var(--white)",
//     },
//   },
// }}
//             />
//           </section>
//         </>
//       )}
//     </div>
//   );
// }

// export default AdminReports;
import React from "react";
import ComingSoon from "./AdminReports/ComingSoon";
import "./Reports.css";

const AdminReports = () => {
  return (
    <div className="admin-reports-page">
      <ComingSoon title="Reports & Analytics" />
    </div>
  );
};

export default AdminReports;