
import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:8080/api";

const chatApi = axios.create({
  baseURL: `${API_BASE_URL}/chat`,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

chatApi.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// Get farmer/owner conversations
export const getConversations = async (userId) => {
  const response = await chatApi.get("/conversations", {
    params: { userId },
  });

  return response.data;
};

// Create conversation
export const createConversation = async (
  farmerId,
  ownerId
) => {
  const response = await chatApi.post(
    "/conversations",
    { farmerId, ownerId }
  );

  return response.data;
};

// Get messages
export const getMessages = async (conversationId) => {
  const response = await chatApi.get(
    `/conversations/${conversationId}/messages`
  );

  return response.data;
};

// Send message
export const sendMessage = async (
  conversationId,
  senderId,
  message
) => {
  const response = await chatApi.post(
    `/conversations/${conversationId}/messages`,
    { senderId, message }
  );

  return response.data;
};

// Mark message read
export const markMessageRead = async (messageId) => {
  const response = await chatApi.put(
    `/messages/${messageId}/read`
  );

  return response.data;
};
