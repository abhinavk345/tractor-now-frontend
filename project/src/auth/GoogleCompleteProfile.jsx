
import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./GoogleCompleteProfile.css";
// import { completeGoogleProfile } from "../services/GoogleAuthService";
import {
  completeGoogleProfile
} from "../../../src/services/GoogleAuthService.js";

const GoogleCompleteProfile = () => {
  const location = useLocation();
  const navigate = useNavigate();

  // Google onboarding details
  const {
    onboardingToken,
    email = "",
    fullName = "",
  } = location.state || {};

  const [form, setForm] = useState({
    fullName,
    email,
    mobile: "",
    village: "",
    district: "",
    state: "",
    pincode: "",
    role: "FARMER",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Submit profile
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!onboardingToken) {
      setError("Google onboarding session expired. Please login again.");
      return;
    }

    // Validate required fields
    const requiredFields = [
      "fullName",
      "mobile",
      "village",
      "district",
      "state",
      "pincode",
    ];

    for (const field of requiredFields) {
      if (!String(form[field] || "").trim()) {
        setError(`Please enter ${field}.`);
        return;
      }
    }

    if (!/^[6-9][0-9]{9}$/.test(form.mobile)) {
      setError("Enter a valid 10-digit mobile number.");
      return;
    }

    if (!/^[0-9]{6}$/.test(form.pincode)) {
      setError("Enter a valid 6-digit PIN code.");
      return;
    }

    // Prepare backend profile data
    const profileData = {
      fullName: form.fullName.trim(),
      mobile: form.mobile.trim(),
      village: form.village.trim(),
      district: form.district.trim(),
      state: form.state.trim(),
      pincode: form.pincode.trim(),
      role: form.role,
    };

    console.log("Submitting Google profile...");
    console.log("API URL:", import.meta.env.VITE_API_BASE_URL);
    console.log("Profile data:", profileData);
    console.log("Onboarding token exists:", !!onboardingToken);

    try {
      setLoading(true);

      const result = await completeGoogleProfile(
        onboardingToken,
        profileData
      );

      console.log("Google profile response:", result);

      if (result.status === "EMAIL_VERIFICATION_REQUIRED") {
  navigate("/verify-email", {
    state: {
      userId: result.userId,
      email: result.email,
    },
    replace: true,
  });
  return;
}

      if (result.status === "SUCCESS") {
        navigate("/login", { replace: true });
        return;
      }

      setError(
        result.message || "Profile completion was unsuccessful."
      );

    } catch (err) {
      console.error("Google profile error:", err);
      console.error("Status:", err.response?.status);
      console.error("Backend response:", err.response?.data);
      console.error("Request URL:", err.config?.url);

      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "Unable to complete profile. Please try again."
      );

    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="complete-profile-container google-profile-page">
      <div className="complete-profile-card">

        <h2>Complete Your Profile</h2>

        <p>Please provide your details to continue.</p>

        {!onboardingToken && (
          <div className="error-message">
            Google onboarding session expired. Please login again.

            <button
              type="button"
              onClick={() => navigate("/login")}
            >
              Go to Login
            </button>
          </div>
        )}

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>

          <input
            type="text"
            name="fullName"
            placeholder="Full Name"
            value={form.fullName}
            onChange={handleChange}
            required
          />

          <input
            type="email"
            name="email"
            placeholder="Email Address"
            value={form.email}
            readOnly
            required
          />

          <input
            type="tel"
            name="mobile"
            placeholder="10-digit Mobile Number"
            value={form.mobile}
            onChange={handleChange}
            maxLength={10}
            required
          />

          <input
            type="text"
            name="village"
            placeholder="Village"
            value={form.village}
            onChange={handleChange}
            required
          />

          <input
            type="text"
            name="district"
            placeholder="District"
            value={form.district}
            onChange={handleChange}
            required
          />

          <input
            type="text"
            name="state"
            placeholder="State"
            value={form.state}
            onChange={handleChange}
            required
          />

          <input
            type="text"
            name="pincode"
            placeholder="6-digit PIN Code"
            value={form.pincode}
            onChange={handleChange}
            maxLength={6}
            required
          />

          <select
            name="role"
            value={form.role}
            onChange={handleChange}
          >
            <option value="FARMER">Farmer</option>
            <option value="EQUIPMENT_OWNER">Equipment Owner</option>
          </select>

          <button
            type="submit"
            disabled={loading || !onboardingToken}
          >
            {loading ? "Submitting..." : "Complete Profile"}
          </button>

        </form>
      </div>
    </div>
  );
};

export default GoogleCompleteProfile;
