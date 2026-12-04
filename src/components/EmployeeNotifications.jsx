
import React, { useEffect, useMemo, useRef, useState } from "react";
import { MaterialReactTable } from "material-react-table";
import { api } from "../services/api";
import { subscribeToNewNotifications } from "../services/notificationSocket";


// ==================================================
// HELPER FUNCTIONS
// ==================================================

const getNotificationDate = (notification) =>
  notification.created_at || notification.createdAt || null;


const formatNotificationDate = (value) => {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};


// Convert notification date to YYYY-MM-DD
const getLocalDateKey = (value) => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};


// ==================================================
// EMPLOYEE NOTIFICATIONS COMPONENT
// ==================================================

const EmployeeNotifications = ({ onUnreadCountChange }) => {

  // Notification states
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Loading and error states
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Processing states
  const [processingId, setProcessingId] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Date filter states
  const [historyFrom, setHistoryFrom] = useState("");
  const [historyTo, setHistoryTo] = useState("");

  // Prevent duplicate Socket.IO notifications
  const receivedNotificationIds = useRef(new Set());

  // Store real-time notifications during API loading
  const realtimeNotifications = useRef(new Map());


  // ==================================================
  // 1. CHECK NOTIFICATION READ STATUS
  // ==================================================

  const isNotificationRead = (notification) => {
    return Boolean(
      notification.is_read ?? notification.isRead
    );
  };


  // ==================================================
  // 2. FETCH NOTIFICATIONS
  // ==================================================

  const fetchNotifications = async (showLoader = true) => {
    try {
      if (showLoader) {
        setLoading(true);
      }

      setError("");

      const [notificationResponse, countResponse] =
        await Promise.all([
          api.getEmployeeNotifications(),
          api.getEmployeeUnreadNotificationCount(),
        ]);

      const fetchedNotifications =
        notificationResponse.notifications || [];

      console.log("Notification History:", notificationResponse);
      console.log("Unread Count:", countResponse);

      // Get IDs returned by API
      const fetchedIds = new Set(
        fetchedNotifications.map((item) => String(item.id))
      );

      // Remember fetched IDs
      fetchedIds.forEach((id) => {
        receivedNotificationIds.current.add(id);
      });

      // Preserve notifications received during API loading
      const pendingNotifications = Array.from(
        realtimeNotifications.current.values()
      ).filter(
        (item) => !fetchedIds.has(String(item.id))
      );

      // Merge notifications without duplicates
      setNotifications((previous) => {
        const merged = [
          ...pendingNotifications,
          ...fetchedNotifications,
          ...previous,
        ];

        const uniqueNotifications = Array.from(
          new Map(
            merged.map((item) => [
              String(item.id),
              item,
            ])
          ).values()
        );

        return uniqueNotifications.sort(
          (a, b) =>
            new Date(getNotificationDate(b)).getTime() -
            new Date(getNotificationDate(a)).getTime()
        );
      });

      // Calculate unread count
      const apiUnreadCount =
        countResponse.unreadCount ??
        countResponse.count ??
        0;

      const pendingUnreadCount = pendingNotifications.filter(
        (item) => !isNotificationRead(item)
      ).length;

      setUnreadCount(apiUnreadCount + pendingUnreadCount);

    } catch (err) {
      console.error("Notification Fetch Error:", err);

      setError(
        err.message || "Unable to load notifications."
      );

    } finally {
      if (showLoader) {
        setLoading(false);
      }
    }
  };


  // Load notifications when component mounts
  useEffect(() => {
    fetchNotifications();
  }, []);


  // ==================================================
  // 3. REAL-TIME SOCKET.IO LISTENER
  // ==================================================

  useEffect(() => {

    const unsubscribe = subscribeToNewNotifications(
      (notification) => {

        console.log(
          "New Real-Time Notification:",
          notification
        );

        const notificationId = String(notification.id);

        // Prevent duplicate notifications
        if (
          receivedNotificationIds.current.has(notificationId)
        ) {
          return;
        }

        receivedNotificationIds.current.add(notificationId);

        const newNotification = {
          ...notification,
          is_read: false,
          isRead: false,
        };

        // Store real-time notification
        realtimeNotifications.current.set(
          notificationId,
          newNotification
        );

        // Add notification immediately
        setNotifications((previous) => [
          newNotification,
          ...previous,
        ]);

        // Update unread count
        setUnreadCount((previous) => previous + 1);
      }
    );

    return unsubscribe;

  }, []);


  // ==================================================
  // 4. SYNCHRONIZE SIDEBAR UNREAD COUNT
  // ==================================================

  useEffect(() => {
    onUnreadCountChange?.(unreadCount);
  }, [unreadCount, onUnreadCountChange]);


  // ==================================================
  // 5. MARK INDIVIDUAL NOTIFICATION AS READ
  // ==================================================

  const handleMarkAsRead = async (notificationId) => {

    try {
      setProcessingId(notificationId);

      await api.markEmployeeNotificationAsRead(
        notificationId
      );

      // Update notification locally.
      // It will automatically move into MRT history.
      setNotifications((previous) =>
        previous.map((notification) =>
          String(notification.id) === String(notificationId)
            ? {
                ...notification,
                is_read: true,
                isRead: true,
              }
            : notification
        )
      );

      // Remove from pending real-time notifications
      realtimeNotifications.current.delete(
        String(notificationId)
      );

      // Update sidebar unread count
      setUnreadCount((previous) =>
        Math.max(0, previous - 1)
      );

      console.log(
        `Notification ${notificationId} marked as read`
      );

    } catch (err) {
      console.error("Mark As Read Error:", err);

      alert(
        err.message || "Unable to mark notification as read."
      );

    } finally {
      setProcessingId(null);
    }
  };


  // ==================================================
  // 6. MARK ALL NOTIFICATIONS AS READ
  // ==================================================

  const handleMarkAllAsRead = async () => {

    if (unreadCount === 0 || markingAll) return;

    try {
      setMarkingAll(true);

      await api.markAllEmployeeNotificationsAsRead();

      // Move all notifications into read history
      setNotifications((previous) =>
        previous.map((notification) => ({
          ...notification,
          is_read: true,
          isRead: true,
        }))
      );

      // Clear pending real-time notifications
      realtimeNotifications.current.clear();

      // Reset sidebar unread count
      setUnreadCount(0);

      console.log("All notifications marked as read");

    } catch (err) {
      console.error("Mark All As Read Error:", err);

      alert(
        err.message ||
        "Unable to mark all notifications as read."
      );

    } finally {
      setMarkingAll(false);
    }
  };


  // ==================================================
  // 7. SEPARATE UNREAD NOTIFICATIONS
  // ==================================================

  const unreadNotifications = useMemo(() => {

    return notifications
      .filter(
        (notification) => !isNotificationRead(notification)
      )
      .sort(
        (a, b) =>
          new Date(getNotificationDate(b)).getTime() -
          new Date(getNotificationDate(a)).getTime()
      );

  }, [notifications]);


  // ==================================================
  // 8. FILTER READ NOTIFICATIONS BY DATE RANGE
  // ==================================================

  const readNotifications = useMemo(() => {

    return notifications
      .filter(isNotificationRead)

      .filter((notification) => {

        const notificationDate = getLocalDateKey(
          getNotificationDate(notification)
        );

        if (!notificationDate) return false;

        const matchesFrom =
          !historyFrom ||
          notificationDate >= historyFrom;

        const matchesTo =
          !historyTo ||
          notificationDate <= historyTo;

        return matchesFrom && matchesTo;
      })

      .sort(
        (a, b) =>
          new Date(getNotificationDate(b)).getTime() -
          new Date(getNotificationDate(a)).getTime()
      );

  }, [notifications, historyFrom, historyTo]);


  // ==================================================
  // 9. MRT TABLE COLUMNS
  // ==================================================

  const historyColumns = useMemo(
    () => [

      {
        accessorFn: (row) =>
          formatNotificationDate(
            getNotificationDate(row)
          ),
        id: "notificationDate",
        header: "Notification Date",
        size: 190,
      },

      {
        accessorKey: "title",
        header: "Notification",
        size: 180,
      },

      {
        accessorKey: "message",
        header: "Message",
        size: 350,
      },

      {
        accessorKey: "type",
        header: "Type",
        size: 110,

        Cell: ({ cell }) => (
          <span className="notification-type-badge">
            {cell.getValue() || "General"}
          </span>
        ),
      },

      {
        accessorFn: () => "Read",
        id: "readStatus",
        header: "Status",
        size: 100,

        Cell: () => (
          <span className="notification-history-read">
            ✓ Read
          </span>
        ),
      },

    ],
    []
  );


  // ==================================================
  // 10. REFRESH HISTORY
  // ==================================================

  const handleRefreshHistory = async () => {

    setRefreshing(true);

    try {
      await fetchNotifications(false);
    } finally {
      setRefreshing(false);
    }
  };


  // ==================================================
  // 11. CLEAR DATE FILTERS
  // ==================================================

  const handleClearHistoryFilters = () => {
    setHistoryFrom("");
    setHistoryTo("");
  };


  // ==================================================
  // 12. LOADING STATE
  // ==================================================

  if (loading) {
    return (
      <div className="notification-loading">
        Loading notifications...
      </div>
    );
  }


  // ==================================================
  // 13. ERROR STATE
  // ==================================================

  if (error) {
    return (
      <div className="notification-error">
        {error}

        <button onClick={() => fetchNotifications()}>
          Retry
        </button>
      </div>
    );
  }


  // ==================================================
  // 14. NOTIFICATION PAGE UI
  // ==================================================

  return (

    <div className="employee-notifications">

      {/* =================================
          PAGE HEADER
      ================================= */}

      <div className="notification-header">

        <div>
          <h2>Notifications</h2>

          <p>
            Stay updated with your latest activities.
          </p>
        </div>

        <div className="notification-header-actions">

          <div className="notification-unread-count">
            {unreadCount} Unread
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              className="mark-all-read-btn"
              onClick={handleMarkAllAsRead}
              disabled={markingAll}
            >
              {markingAll
                ? "Updating..."
                : "Mark All as Read"}
            </button>
          )}

        </div>

      </div>


      {/* =================================
          UNREAD NOTIFICATIONS
      ================================= */}

      <section className="notification-section">

        {/* <div className="notification-section-heading">

          <div>
            <h3>Unread Notifications</h3>

            <p>
              New notifications that need your attention.
            </p>
          </div>

          <span className="notification-section-count">
            {unreadNotifications.length} New
          </span>

        </div> */}


        {unreadNotifications.length === 0 ? (

          <div className="notification-empty">
            <h3>You're all caught up!</h3>

            <p>
              You don't have any unread notifications.
            </p>
          </div>

        ) : (

          <div className="notification-list">

            {unreadNotifications.map((notification) => (

              <div
                key={notification.id}
                className="notification-card unread"
              >

                {/* Notification Icon */}

                <div className="notification-icon">

                  {notification.type === "task"
                    ? "📋"
                    : notification.type === "leave"
                    ? "📅"
                    : notification.type === "profile"
                    ? "👤"
                    : "🔔"}

                </div>


                {/* Notification Content */}

                <div className="notification-content">

                  <div className="notification-title-row">

                    <h4>{notification.title}</h4>

                    <span className="unread-indicator">
                      New
                    </span>

                  </div>

                  <p>{notification.message}</p>

                  <small>
                    {notification.type || "General"} |{" "}

                    {formatNotificationDate(
                      getNotificationDate(notification)
                    )}
                  </small>


                  {/* Mark as Read Button */}

                  <button
                    type="button"
                    className="mark-read-btn"
                    disabled={
                      processingId === notification.id
                    }
                    onClick={() =>
                      handleMarkAsRead(notification.id)
                    }
                  >
                    {processingId === notification.id
                      ? "Updating..."
                      : "Mark as Read"}
                  </button>

                </div>

              </div>

            ))}

          </div>

        )}

      </section>


      {/* =================================
          READ NOTIFICATION HISTORY
      ================================= */}

      <section className="notification-history-section">


        {/* HISTORY TOOLBAR */}

        <div className="notification-history-toolbar">


          {/* Heading and Read Badge */}

          <div className="notification-history-title">

            <div>
              <h3>Read Notification History</h3>

              <p>
                All notifications you have already read.
              </p>
            </div>

            <span className="notification-section-count read-count">
              {readNotifications.length} Read
            </span>

          </div>


          {/* Date Filters and Actions */}

          <div className="notification-history-controls">


            {/* FROM DATE */}

            <div className="notification-date-filter">

              <label htmlFor="history-from">
                From Date
              </label>

              <input
                id="history-from"
                type="date"
                value={historyFrom}
                max={historyTo || undefined}
                onChange={(event) =>
                  setHistoryFrom(event.target.value)
                }
              />

            </div>


            {/* TO DATE */}

            <div className="notification-date-filter">

              <label htmlFor="history-to">
                To Date
              </label>

              <input
                id="history-to"
                type="date"
                value={historyTo}
                min={historyFrom || undefined}
                onChange={(event) =>
                  setHistoryTo(event.target.value)
                }
              />

            </div>


            {/* REFRESH AND CLEAR BUTTONS */}

            <div className="notification-history-actions">

              <button
                type="button"
                className="notification-refresh-btn"
                onClick={handleRefreshHistory}
                disabled={refreshing}
              >
                <i className="fas fa-sync-alt"></i>

                {refreshing
                  ? "Refreshing..."
                  : "Refresh"}
              </button>


              <button
                type="button"
                className="notification-clear-filter"
                onClick={handleClearHistoryFilters}
              >
                <i className="fas fa-times"></i>
                Clear
              </button>

            </div>

          </div>

        </div>


        {/* =================================
            MRT HISTORY TABLE
        ================================= */}

        <div className="notification-history-table">

          <MaterialReactTable

            columns={historyColumns}

            data={readNotifications}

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
              elevation: 0,

              sx: {
                backgroundColor: "transparent",
                color: "#E8F5FA",
                border: "1px solid #59F2FE26",
                borderRadius: "14px",
                overflow: "hidden",
              },
            }}

            muiTableContainerProps={{
              sx: {
                backgroundColor: "#08202F",
                maxWidth: "100%",
                overflowX: "auto",
              },
            }}

            muiTableHeadCellProps={{
              sx: {
                backgroundColor: "#0C3045",
                color: "#59F2FE",
                fontSize: "12px",
                fontWeight: 700,
                borderBottom: "1px solid #59F2FE55",
                borderRight: "none",
                whiteSpace: "nowrap",

                "& .MuiSvgIcon-root": {
                  color: "#FFFFFF",
                },

                "& .MuiIconButton-root": {
                  color: "#FFFFFF",
                },
              },
            }}

            muiTableBodyCellProps={{
              sx: {
                backgroundColor: "#08202F",
                color: "#E8F5FA",
                fontSize: "13px",
                borderBottom: "1px solid #59F2FE35",
                borderRight: "none",
              },
            }}

            muiTableBodyRowProps={{
              sx: {
                "&:nth-of-type(even) td": {
                  backgroundColor: "#0A2637",
                },

                "&:hover td": {
                  backgroundColor: "#10384A !important",
                },
              },
            }}

            muiTopToolbarProps={{
              sx: {
                backgroundColor: "#0C3045",
                color: "#E8F5FA",

                "& .MuiSvgIcon-root": {
                  color: "#FFFFFF",
                },

                "& .MuiIconButton-root": {
                  color: "#FFFFFF",
                },
              },
            }}

            muiBottomToolbarProps={{
              sx: {
                backgroundColor: "#0C3045",
                color: "#E8F5FA",

                "& .MuiSvgIcon-root": {
                  color: "#FFFFFF",
                },

                "& .MuiIconButton-root": {
                  color: "#FFFFFF",
                },
              },
            }}

            muiSearchTextFieldProps={{
              placeholder: "Search read notifications...",
              size: "small",
              variant: "outlined",
            }}

            localization={{
              noRecordsToDisplay:
                "No read notifications found for this date.",
            }}

          />

        </div>

      </section>

    </div>
  );
};


export default EmployeeNotifications;
