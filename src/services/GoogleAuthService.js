
import axios from "axios";

const API =
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:8080/api";

const googleApi = axios.create({
  baseURL: API.replace(/\/+$/, ""),
  headers: {
    "Content-Type": "application/json",
  },
});

export const googleLogin = async (credential) => {
  const response = await googleApi.post(
    "/auth/google",
    { credential }
  );

  return response.data;
};

export const completeGoogleProfile = async (
  onboardingToken,
  profile
) => {
  if (!onboardingToken) {
    throw new Error("Google onboarding token is missing.");
  }

  const response = await googleApi.post(
    "/auth/google/complete-profile",
    profile,
    {
      headers: {
        Authorization: `Bearer ${onboardingToken}`,
      },
    }
  );

  return response.data;
};

export const sendGoogleEmailOtp = async (userId) => {
  const response = await googleApi.post(
    "/auth/google/send-email-otp",
    { userId }
  );

  return response.data;
};

export const verifyGoogleEmailOtp = async (userId, otp) => {
  const response = await googleApi.post(
    "/auth/google/verify-email-otp",
    { userId, otp }
  );

  return response.data;
};
