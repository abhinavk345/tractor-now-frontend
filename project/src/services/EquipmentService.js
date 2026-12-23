
import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:8080/api";

const equipmentApi = axios.create({
  baseURL: `${API_BASE_URL}/equipment`,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

equipmentApi.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export const getAllEquipment = async () => {
  const response = await equipmentApi.get("");
  return response.data;
};

export const getEquipmentById = async (id) => {
  const response = await equipmentApi.get(`/${id}`);
  return response.data;
};

export const searchEquipment = async (params) => {
  const response = await equipmentApi.get("/search", { params });
  return response.data;
};

export default equipmentApi;
