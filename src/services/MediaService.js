import api from "./AuthService";

// Upload an image
export const uploadMediaFile = async (file, category) => {
  if (!(file instanceof File)) {
    throw new Error("Please select a valid file.");
  }

  if (!category) {
    throw new Error("Media category is required.");
  }

  const formData = new FormData();

  formData.append("file", file);
  formData.append("category", category);

  // Do not manually set Content-Type.
  // Your AuthService interceptor handles FormData.
  const response = await api.post("/files/upload", formData);

  return response.data;
};

// Get all media files
export const getAllMediaFiles = async () => {
  const response = await api.get("/files");
  return response.data;
};

// Get media files by category
export const getMediaFilesByCategory = async (category) => {
  const response = await api.get(
    `/files/category/${encodeURIComponent(category)}`
  );

  return response.data;
};

// Get media file by ID
export const getMediaFileById = async (id) => {
  const response = await api.get(`/files/${id}`);
  return response.data;
};

// Delete media file
export const deleteMediaFile = async (id) => {
  const response = await api.delete(`/files/${id}`);
  return response.data;
};