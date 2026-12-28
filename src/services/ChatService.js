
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

export const getUserProfile = async (userId) => {
  if (!userId) {
    throw new Error("User ID is required");
  }

  const token = localStorage.getItem("token");

  const response = await axios.get(
    `${API_BASE_URL}/users/${userId}/profile`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      withCredentials: true,
    }
  );

  return response.data?.data;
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

const fetchChatProfile = async (userId, endpoint) => {
  if (!userId) {
    throw new Error("Participant ID is missing");
  }

  const response = await axios.get(
    `${API_BASE_URL}/users/${userId}/${endpoint}`,
    {
      headers: {
        Authorization: `Bearer ${localStorage.getItem("token")}`,
      },
      withCredentials: true,
    }
  );

  if (!response.data?.success || !response.data?.data) {
    throw new Error("Unable to retrieve user profile");
  }

  return response.data.data;
};

export const getFarmerProfile = (userId) =>
  fetchChatProfile(userId, "profile");

export const getOwnerProfile = (userId) =>
  fetchChatProfile(userId, "owner-profile");

export const deleteMessages = async (
  conversationId,
  messageIds,
  deleteForEveryone = false
) => {
  const response = await chatApi.post(
    `/conversations/${conversationId}/messages/delete`,
    {
      messageIds,
      deleteForEveryone,
    }
  );

  return response.data;
};


export const clearConversation = async (conversationId) => {
  const response = await chatApi.put(
    `/conversations/${conversationId}/clear`
  );
  return response.data;
};

export const deleteConversation = async (conversationId) => {
  const response = await chatApi.delete(
    `/conversations/${conversationId}`
  );
  return response.data;
};

export const setConversationBlocked = async (
  conversationId,
  blocked
) => {
  const response = await chatApi.put(
    `/conversations/${conversationId}/block`,
    { blocked }
  );
  return response.data;
};

export const setConversationPinned = async (
  conversationId,
  pinned
) => {
  const response = await chatApi.put(
    `/conversations/${conversationId}/pin`,
    { pinned }
  );
  return response.data;
};

export const setConversationMuted = async (
  conversationId,
  muted
) => {
  const response = await chatApi.put(
    `/conversations/${conversationId}/mute`,
    { muted }
  );
  return response.data;
};
