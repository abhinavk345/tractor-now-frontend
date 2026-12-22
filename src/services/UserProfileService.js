
import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:8080/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

// Attach JWT token to every request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// GET Farmer Profile
export const getFarmerProfile = async (userId) => {
  const response = await api.get(
    `/users/${userId}/profile`
  );

  return response.data.data;
};

// UPDATE Farmer Profile
export const updateFarmerProfile = async (
  userId,
  profileData
) => {
  const response = await api.put(
    `/users/${userId}/profile`,
    profileData
  );

  return response.data.data;
};

// UPLOAD Profile Image
export const uploadProfileImage = async (userId, file) => {
  const formData = new FormData();

  formData.append("file", file);

  const response = await api.put(
    `/users/${userId}/profile-image`,
    formData
  );

  return response.data;
};

export default api;