
import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  sendGoogleEmailOtp,
  verifyGoogleEmailOtp} from "../services/GoogleAuthService.js";
import "./VerifyGoogleEmail.css";

const RESEND_TIME = 30;

const VerifyGoogleEmail = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const { userId, email } = location.state || {};

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [timer, setTimer] = useState(0);

  useEffect(() => {
    if (!userId || !email) {
      navigate("/login", { replace: true });
    }
  }, [userId, email, navigate]);

  useEffect(() => {
    if (timer <= 0) return;

    const interval = setInterval(() => {
      setTimer((prev) => Math.max(prev - 1, 0));
    }, 1000);

    return () => clearInterval(interval);
  }, [timer]);

  const handleSendOtp = async () => {
    setError("");
    setMessage("");

    try {
      setSending(true);

      const result = await sendGoogleEmailOtp(userId);

      setMessage(result.message || "OTP sent to your email.");
      setTimer(RESEND_TIME);
      setOtp("");
    } catch (err) {
      console.error("Email OTP sending error:", err);

      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "Unable to send OTP."
      );
    } finally {
      setSending(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!/^[0-9]{6}$/.test(otp)) {
      setError("Please enter a valid 6-digit OTP.");
      return;
    }

    try {
      setLoading(true);

      const result = await verifyGoogleEmailOtp(userId, otp);

      if (result.status === "SUCCESS") {
        // Store login information only after backend verification.
        if (result.token) {
          localStorage.setItem("token", result.token);
        }

        if (result.userId) {
          localStorage.setItem("userId", result.userId);
        }

        if (result.fullName) {
          localStorage.setItem("fullName", result.fullName);
        }

        if (result.email) {
          localStorage.setItem("email", result.email);
        }

        if (result.role) {
          localStorage.setItem("role", result.role);
        }

        setMessage("Email verified successfully!");

        navigate(
          result.role === "FARMER"
            ? "/farmer/home"
            : "/",
          { replace: true }
        );
      } else {
        setError(result.message || "OTP verification failed.");
      }
    } catch (err) {
      console.error("Email OTP verification error:", err);

      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "Invalid or expired OTP."
      );
    } finally {
      setLoading(false);
    }
  };

  if (!userId || !email) return null;

  return (
    <div className="verify-google-email-page">
      <div className="verify-google-email-card">

        <div className="email-icon">✉</div>

        <h2>Verify Your Email</h2>

        <p className="email-description">
          We've sent a verification code to:
        </p>

        <p className="email-address">{email}</p>

        {error && (
          <div className="email-error">
            {error}
          </div>
        )}

        {message && (
          <div className="email-success">
            {message}
          </div>
        )}

        <button
          type="button"
          className="send-otp-button"
          onClick={handleSendOtp}
          disabled={sending || timer > 0}
        >
          {sending
            ? "Sending OTP..."
            : timer > 0
              ? `Resend OTP in ${timer}s`
              : "Send Email OTP"}
        </button>

        <form onSubmit={handleVerifyOtp}>
          <label htmlFor="google-email-otp">
            Enter 6-digit OTP
          </label>

          <input
            id="google-email-otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="Enter OTP"
            value={otp}
            onChange={(e) =>
              setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
            }
            maxLength={6}
            required
          />

          <button
            type="submit"
            className="verify-otp-button"
            disabled={loading || otp.length !== 6}
          >
            {loading ? "Verifying..." : "Verify Email"}
          </button>
        </form>

        <button
          type="button"
          className="back-login-button"
          onClick={() => navigate("/login")}
        >
          Back to Login
        </button>

      </div>
    </div>
  );
};

export default VerifyGoogleEmail;
