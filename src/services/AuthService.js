
import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

if (!API_BASE_URL) {
  throw new Error("VITE_API_BASE_URL is not configured.");
}

// ======================================
// COMMON AXIOS INSTANCE
// ======================================

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

// ======================================
// REQUEST INTERCEPTOR
// ======================================

api.interceptors.request.use(
  (config) => {
    // JWT authentication
    const token = localStorage.getItem("token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Handle FormData separately
    if (config.data instanceof FormData) {
      // Remove JSON Content-Type.
      // Browser/Axios will automatically generate:
      // multipart/form-data; boundary=...
      delete config.headers["Content-Type"];
      delete config.headers["content-type"];

    } else if (config.data !== undefined && config.data !== null) {
      // JSON requests
      config.headers["Content-Type"] = "application/json";
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// ======================================
// COMMON ERROR HANDLER
// ======================================

const handleApiError = (error, defaultMessage) => {
  console.error("API Error:", error);

  if (error.response) {
    const status = error.response.status;
    const data = error.response.data;

    return new Error(
      data?.message ||
      data?.error ||
      (status === 401 || status === 403
        ? "Invalid credentials or unauthorized request."
        : defaultMessage)
    );
  }

  if (error.request) {
    return new Error(
      "Unable to connect to server. Please check your connection."
    );
  }

  return new Error(error.message || defaultMessage);
};

// ======================================
// LOGIN API
// ======================================

export const loginUser = async (loginData) => {
  try {
    const response = await api.post("/auth/login", loginData);
    return response.data;
  } catch (error) {
    throw handleApiError(error, "Unable to login. Please try again.");
  }
};

// ======================================
// FARMER REGISTRATION API
// ======================================

export const registerFarmer = async (farmerData) => {
  try {
    const response = await api.post(
      "/auth/register/farmer",
      farmerData
    );

    return response.data;
  } catch (error) {
    throw handleApiError(error, "Unable to register. Please try again.");
  }
};

// ======================================
// SEND PASSWORD RESET OTP
// ======================================

export const sendPasswordResetOtp = async (data) => {
  try {
    const response = await api.post(
      "/auth/forgot-password",
      {
        method: data.method,
        identifier: data.identifier,
      }
    );

    return response.data;
  } catch (error) {
    throw handleApiError(error, "Unable to send OTP.");
  }
};

// ======================================
// VERIFY PASSWORD RESET OTP
// ======================================

export const verifyPasswordResetOtp = async (data) => {
  try {
    const response = await api.post(
      "/auth/verify-reset-otp",
      {
        method: data.method,
        identifier: data.identifier,
        otp: data.otp,
      }
    );

    return response.data;
  } catch (error) {
    throw handleApiError(error, "Invalid or expired OTP.");
  }
};

// ======================================
// RESET PASSWORD
// ======================================

export const resetPassword = async (data) => {
  try {
    const response = await api.post(
      "/auth/reset-password",
      {
        newPassword: data.newPassword,
        confirmPassword: data.confirmPassword,
      }
    );

    return response.data;
  } catch (error) {
    throw handleApiError(
      error,
      "Unable to reset password. Please try again."
    );
  }
};

// ======================================
// EQUIPMENT CATEGORY API
// ======================================

export const getEquipmentCategories = async () => {
  try {
    const response = await api.get("/equipment/categories");
    return response.data;
  } catch (error) {
    throw handleApiError(
      error,
      "Unable to load equipment categories."
    );
  }
};

// ======================================
// EQUIPMENT OWNER REGISTRATION API
// ======================================

export const registerEquipmentOwner = async (ownerData) => {
  try {
    const response = await api.post(
      "/auth/register/owner",
      ownerData
    );

    return response.data;
  } catch (error) {
    throw handleApiError(
      error,
      "Unable to register equipment owner. Please try again."
    );
  }
};


api.interceptors.response.use(
  (response) => response,

  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      localStorage.removeItem("tractorNowLastActivity");

      if (window.location.pathname !== "/login") {
        window.location.replace("/login");
      }
    }

    return Promise.reject(error);
  }
);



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


export default api;
