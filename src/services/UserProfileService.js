import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:8080/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export const getFarmerProfile = async (userId) => {
  const response = await api.get(
    `/users/${userId}/profile`
  );

  return response.data.data;
};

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