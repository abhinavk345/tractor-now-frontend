import axios from "axios";

const API_BASE_URL = "http://localhost:8080/api";

const getAuthConfig = () => {
  const token = localStorage.getItem("token");

  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };
};

export const getOwnerEarnings = async () => {
  const response = await axios.get(
    `${API_BASE_URL}/owner/earnings`,
    getAuthConfig()
  );

  return response.data;
};