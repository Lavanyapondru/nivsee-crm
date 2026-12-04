
import { io } from "socket.io-client";

const SOCKET_URL = import.meta.env.VITE_API_URL;

let notificationSocket = null;

// Store components that want to receive new notifications
const notificationListeners = new Set();

// Forward incoming events to subscribed components
const handleNewNotification = (notification) => {
  notificationListeners.forEach((listener) => {
    listener(notification);
  });
};

// Subscribe to new notification events
export const subscribeToNewNotifications = (callback) => {
  notificationListeners.add(callback);

  return () => {
    notificationListeners.delete(callback);
  };
};

export const connectNotificationSocket = (token) => {
  if (!token) {
    console.error("Employee token missing");
    return null;
  }

  if (notificationSocket?.connected) {
    return notificationSocket;
  }

  if (notificationSocket) {
    notificationSocket.disconnect();
  }

  notificationSocket = io(SOCKET_URL, {
    auth: { token },
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: 5,
  });

  notificationSocket.on("connect", () => {
    console.log("Notification Socket connected:", notificationSocket.id);
  });

  notificationSocket.on("connect_error", (error) => {
    console.error("Socket connection error:", error.message);
  });

  notificationSocket.on("disconnect", (reason) => {
    console.log("Socket disconnected:", reason);
  });

  // Listen once and forward events to subscribers
  notificationSocket.on("newNotification", handleNewNotification);

  return notificationSocket;
};

export const disconnectNotificationSocket = () => {
  if (notificationSocket) {
    notificationSocket.disconnect();
    notificationSocket = null;
  }
};
