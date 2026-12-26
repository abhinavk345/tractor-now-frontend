const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api";

const SERVER_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

export const getMediaUrl = (fileUrl) => {
  if (!fileUrl) return "";

  if (
    fileUrl.startsWith("http://") ||
    fileUrl.startsWith("https://") ||
    fileUrl.startsWith("data:")
  ) {
    return fileUrl;
  }

  return new URL(
    fileUrl.replace(/^\/+/, ""),
    `${SERVER_ORIGIN}/`
  ).toString();
};