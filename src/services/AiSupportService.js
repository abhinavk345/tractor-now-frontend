
const API_URL = import.meta.env.VITE_API_BASE_URL;

const getAuthToken = () => {
  return localStorage.getItem("token");
};

// Common request headers
const getHeaders = () => {
  const token = getAuthToken();

  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

// Extract backend error message
const getErrorMessage = async (response) => {
  let errorMessage = `AI service error (${response.status})`;

  try {
    const error = await response.json();
    errorMessage =
      error.message ||
      error.detail ||
      error.error ||
      errorMessage;
  } catch {
    try {
      const text = await response.text();
      if (text) errorMessage = text;
    } catch {
      // Keep default error message.
    }
  }

  return errorMessage;
};

// ==========================================
// NORMAL AI CHAT (NON-STREAMING)
// ==========================================

export const sendAiMessage = async ({
  sessionId,
  message,
  history = [],
}) => {

  const response = await fetch(`${API_URL}/ai/chat`, {
    method: "POST",
    headers: getHeaders(),

    body: JSON.stringify({
      sessionId,
      message,
      history: history.slice(-30),
    }),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  const data = await response.json();

  if (!data.reply) {
    throw new Error("AI returned an empty response.");
  }

  return data;
};

// ==========================================
// AI HEALTH CHECK
// ==========================================

export const checkAiHealth = async () => {

  const response = await fetch(`${API_URL}/ai/health`, {
    method: "GET",
  });

  if (!response.ok) {
    throw new Error("AI server is unavailable.");
  }

  const data = await response.json();

  if (data.status !== "running") {
    throw new Error("AI service is not running.");
  }

  return data;
};

// ==========================================
// STREAMING AI CHAT (SSE)
// ==========================================

export const sendAiMessageStream = async ({
  sessionId,
  message,
  history = [],
  onChunk,
}) => {

  if (!message || !message.trim()) {
    throw new Error("Message cannot be empty.");
  }

  if (typeof onChunk !== "function") {
    throw new Error("onChunk callback is required.");
  }

  const response = await fetch(`${API_URL}/ai/chat/stream`, {
    method: "POST",

    headers: {
      ...getHeaders(),
      Accept: "text/event-stream",
    },

    body: JSON.stringify({
      sessionId,
      message,
      history: history.slice(-30),
    }),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  if (!response.body) {
    throw new Error(
      "Streaming is not supported by this browser."
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");

  let buffer = "";

  try {

    while (true) {
  const { value, done } = await reader.read();

  if (done) {
    break;
  }

  buffer += decoder.decode(value, { stream: true });

  const events = buffer.split(/\r?\n\r?\n/);

  buffer = events.pop() || "";

  for (const event of events) {
    const data = event
      .split(/\r?\n/)
      .find((line) => line.startsWith("data:"));

    if (data) {
      const chunk = data.slice(5);

      if (chunk) {
        onChunk(chunk);
      }
    }
  }
}

// Process any remaining buffered event
if (buffer.trim()) {
  const data = buffer
    .split(/\r?\n/)
    .find((line) => line.startsWith("data:"));

  if (data) {
    const chunk = data.slice(5).trimStart();

    if (chunk) {
      onChunk(chunk);
    }
  }
}

    // Process any remaining event data.
    if (buffer.trim()) {

      const match = buffer.match(/^data:\s?(.*)$/m);

      if (match && match[1]) {
        onChunk(match[1]);
      }
    }

  } catch (error) {

    await reader.cancel().catch(() => {});

    throw error;

  } finally {

    reader.releaseLock();

  }
};
