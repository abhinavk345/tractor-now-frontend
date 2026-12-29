
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "/api";

const getServerOrigin = () => {
  // Relative API URL: use the current frontend origin.
  // Vite proxies media requests to Spring Boot.
  if (API_BASE_URL.startsWith("/")) {
    return window.location.origin;
  }

  // Absolute API URL: extract backend origin.
  return API_BASE_URL.replace(/\/api\/?$/, "");
};

const SERVER_ORIGIN = getServerOrigin();

export const getMediaUrl = (fileUrl) => {
  if (!fileUrl || typeof fileUrl !== "string") {
    return "";
  }

  const trimmedUrl = fileUrl.trim();

  if (!trimmedUrl) {
    return "";
  }

  // Already absolute or Base64 URL.
  if (
    /^(https?:\/\/|data:|blob:)/i.test(trimmedUrl)
  ) {
    return trimmedUrl;
  }

  // Preserve relative backend media paths through Vite proxy.
  const normalizedPath = trimmedUrl.startsWith("/")
    ? trimmedUrl
    : `/${trimmedUrl}`;

  try {
    return new URL(normalizedPath, SERVER_ORIGIN).toString();
  } catch (error) {
    console.error("[MEDIA] Invalid media URL:", {
      fileUrl: trimmedUrl,
      serverOrigin: SERVER_ORIGIN,
      error,
    });

    return "";
  }
};
