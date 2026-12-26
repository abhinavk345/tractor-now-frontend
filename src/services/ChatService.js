
import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:8080/api";

const chatApi = axios.create({
  baseURL: `${API_BASE_URL}/chat`,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

chatApi.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export const getConversations = async () => {
  const response = await chatApi.get("/conversations");
  return response.data;
};

export const createConversation = async (ownerId) => {
  const response = await chatApi.post("/conversations", {
    ownerId,
  });

  return response.data;
};

export const getMessages = async (conversationId) => {
  const response = await chatApi.get(
    `/conversations/${conversationId}/messages`
  );

  return response.data;
};

export const sendMessage = async (conversationId, message) => {
  const response = await chatApi.post(
    `/conversations/${conversationId}/messages`,
    { message }
  );

  return response.data;
};

export const markMessageRead = async (messageId) => {
  const response = await chatApi.put(
    `/messages/${messageId}/read`
  );

  return response.data;
};

export const sendAttachment = async (
  conversationId,
  file,
  message = ""
) => {
  const formData = new FormData();

  formData.append("file", file);

  if (message.trim()) {
    formData.append("message", message.trim());
  }

  const response = await chatApi.post(
    `/conversations/${conversationId}/attachments`,
    formData,
    {
      headers: {
        "Content-Type": undefined,
      },
    }
  );

  return response.data;
};
