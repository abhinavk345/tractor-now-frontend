import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  getNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  clearAllNotifications,
} from "../../services/NotificationService";

import "./NotificationPage.css";

const getIcon = (type) => {
  switch (String(type || "").toUpperCase()) {
    case "BOOKING":
      return "📅";

    case "PAYMENT":
      return "💳";

    case "SUCCESS":
      return "✅";

    case "WARNING":
      return "⚠️";

    case "CHAT":
      return "💬";

    default:
      return "🔔";
  }
};

const formatDate = (date) => {
  if (!date) return "";

  const value = new Date(date);

  if (Number.isNaN(value.getTime())) return "";

  return value.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const NotificationPage = () => {
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeFilter, setActiveFilter] = useState("ALL");

  const loadNotifications = useCallback(async () => {
    try {
      setError("");

      const data = await getNotifications();

      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.data)
          ? data.data
          : [];

      setNotifications(list);
    } catch (err) {
      console.error("Notification loading error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to load notifications. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const unreadCount = notifications.filter(
    (item) => !item.isRead
  ).length;

  const filteredNotifications =
    activeFilter === "UNREAD"
      ? notifications.filter((item) => !item.isRead)
      : notifications;

  const handleMarkRead = async (id) => {
    try {
      await markNotificationRead(id);

      setNotifications((previous) =>
        previous.map((item) =>
          item.id === id
            ? { ...item, isRead: true }
            : item
        )
      );
    } catch (err) {
      console.error("Mark read error:", err);
      setError("Unable to update notification.");
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();

      setNotifications((previous) =>
        previous.map((item) => ({
          ...item,
          isRead: true,
        }))
      );
    } catch (err) {
      console.error("Mark all read error:", err);
      setError("Unable to mark all notifications as read.");
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteNotification(id);

      setNotifications((previous) =>
        previous.filter((item) => item.id !== id)
      );
    } catch (err) {
      console.error("Delete notification error:", err);
      setError("Unable to delete notification.");
    }
  };

  const handleClearAll = async () => {
    if (notifications.length === 0) return;

    const confirmed = window.confirm(
      "Are you sure you want to clear all notifications?"
    );

    if (!confirmed) return;

    try {
      await clearAllNotifications();
      setNotifications([]);
    } catch (err) {
      console.error("Clear notifications error:", err);
      setError("Unable to clear notifications.");
    }
  };

  return (
    <div className="notification-page">

      <header className="notification-header">

        <button
          className="notification-back"
          onClick={() => navigate("/farmer/home")}
          aria-label="Go back"
        >
          ←
        </button>

        <div>
          <h1>Notifications</h1>

          <p>
            Stay updated with your TractorNow activities
          </p>
        </div>

        <div className="notification-header-icon">
          🔔
        </div>

      </header>

      <main className="notification-content">

        <section className="notification-summary">

          <div>
            <span className="notification-summary-label">
              Total notifications
            </span>

            <strong>{notifications.length}</strong>
          </div>

          <div>
            <span className="notification-summary-label">
              Unread notifications
            </span>

            <strong>{unreadCount}</strong>
          </div>

        </section>

        <div className="notification-toolbar">

          <div className="notification-filters">

            <button
              className={
                activeFilter === "ALL"
                  ? "notification-filter active"
                  : "notification-filter"
              }
              onClick={() => setActiveFilter("ALL")}
            >
              All
            </button>

            <button
              className={
                activeFilter === "UNREAD"
                  ? "notification-filter active"
                  : "notification-filter"
              }
              onClick={() => setActiveFilter("UNREAD")}
            >
              Unread ({unreadCount})
            </button>

          </div>

          <div className="notification-actions">

            {unreadCount > 0 && (
              <button
                className="notification-text-action"
                onClick={handleMarkAllRead}
              >
                Mark all read
              </button>
            )}

            {notifications.length > 0 && (
              <button
                className="notification-clear-action"
                onClick={handleClearAll}
              >
                Clear all
              </button>
            )}

          </div>

        </div>

        {error && (
          <div className="notification-error">
            {error}

            <button onClick={loadNotifications}>
              Retry
            </button>
          </div>
        )}

        {loading ? (

          <div className="notification-loading">
            <div className="notification-spinner" />
            <p>Loading notifications...</p>
          </div>

        ) : filteredNotifications.length === 0 ? (

          <div className="notification-empty">

            <div className="notification-empty-icon">
              🔔
            </div>

            <h3>No notifications</h3>

            <p>
              {activeFilter === "UNREAD"
                ? "You have no unread notifications."
                : "Your TractorNow notifications will appear here."}
            </p>

          </div>

        ) : (

          <div className="notification-list">

            {filteredNotifications.map((item) => (

              <article
                key={item.id}
                className={`notification-card ${
                  item.isRead ? "read" : "unread"
                }`}
              >

                <div className="notification-item-icon">
                  {getIcon(item.type)}
                </div>

                <div className="notification-item-content">

                  <div className="notification-title-row">

                    <h3>{item.title}</h3>

                    {!item.isRead && (
                      <span className="notification-unread-dot" />
                    )}

                  </div>

                  <p>{item.message}</p>

                  <span className="notification-time">
                    {formatDate(item.createdAt)}
                  </span>

                  <div className="notification-item-actions">

                    {!item.isRead && (
                      <button
                        onClick={() => handleMarkRead(item.id)}
                      >
                        Mark as read
                      </button>
                    )}

                    <button
                      className="notification-delete"
                      onClick={() => handleDelete(item.id)}
                    >
                      Delete
                    </button>

                  </div>

                </div>

              </article>

            ))}

          </div>

        )}

      </main>

    </div>
  );
};

export default NotificationPage;