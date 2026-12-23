import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:8080/api";

const getAuthHeaders = () => {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Authentication token not found. Please login again.");
  }

  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
};

export const getNotifications = async () => {
  const response = await axios.get(
    `${API_BASE_URL}/notifications`,
    {
      headers: getAuthHeaders(),
    }
  );

  return response.data;
};

export const getUnreadCount = async () => {
  const response = await axios.get(
    `${API_BASE_URL}/notifications/unread-count`,
    {
      headers: getAuthHeaders(),
    }
  );

  return response.data;
};

export const markNotificationRead = async (id) => {
  const response = await axios.put(
    `${API_BASE_URL}/notifications/${id}/read`,
    {},
    {
      headers: getAuthHeaders(),
    }
  );

  return response.data;
};

export const markAllNotificationsRead = async () => {
  const response = await axios.put(
    `${API_BASE_URL}/notifications/read-all`,
    {},
    {
      headers: getAuthHeaders(),
    }
  );

  return response.data;
};

export const deleteNotification = async (id) => {
  const response = await axios.delete(
    `${API_BASE_URL}/notifications/${id}`,
    {
      headers: getAuthHeaders(),
    }
  );

  return response.data;
};

export const clearAllNotifications = async () => {
  const response = await axios.delete(
    `${API_BASE_URL}/notifications/clear-all`,
    {
      headers: getAuthHeaders(),
    }
  );

  return response.data;
};