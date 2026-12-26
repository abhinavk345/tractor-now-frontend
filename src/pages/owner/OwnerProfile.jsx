import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getOwnerBookings } from "../../services/bookingService";

import { getConversations } from "../../services/ChatService";

import {
  getOwnerProfile,
  updateOwnerProfile,
  uploadOwnerProfileImage,
} from "../../services/OwnerProfileService";

import "./OwnerProfile.css";

const initialProfile = {
  fullName: "",
  mobile: "",
  email: "",
  village: "",
  district: "",
  state: "",
  pincode: "",
};

const OwnerProfile = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [profile, setProfile] = useState(initialProfile);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
const [stats, setStats] = useState({
    bookingCount: null,
    messageCount: null,
  });
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState("");

  useEffect(() => {
    loadProfile();
     loadStats();
  }, []);

  const loadProfile = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getOwnerProfile();

      setProfile({
        ...initialProfile,
        ...data,
      });

      // Keep the sidebar/header user information updated.
      const oldUser = JSON.parse(
        localStorage.getItem("user") || "{}"
      );

      localStorage.setItem(
        "user",
        JSON.stringify({
          ...oldUser,
          ...data,
        })
      );
    } catch (err) {
      console.error("Owner profile error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to load owner profile."
      );
    } finally {
      setLoading(false);
    }
  };

  const extractArray = (response, possibleKeys = []) => {
    let value = response;

    if (value && !Array.isArray(value) && value.data !== undefined) {
      value = value.data;
    }

    if (Array.isArray(value)) return value;

    for (const key of possibleKeys) {
      if (Array.isArray(value?.[key])) return value[key];
    }

    if (value?.data && value.data !== value) {
      return extractArray(value.data, possibleKeys);
    }

    if (value?.result && value.result !== value) {
      return extractArray(value.result, possibleKeys);
    }

    return [];
  };

  const loadStats = async () => {
    setStatsLoading(true);
    setStatsError("");

    try {
      const [bookingResponse, conversationResponse] =
        await Promise.all([getOwnerBookings(), getConversations()]);

      const bookings = extractArray(bookingResponse, [
        "bookings", "items", "content", "records",
      ]);
      const conversations = extractArray(conversationResponse, [
        "conversations", "items", "content", "records",
      ]);

      const totalMessages = conversations.reduce(
        (total, conversation) => total + Number(conversation.messageCount || 0),
        0
      );

      setStats({
        bookingCount: bookings.length,
        messageCount: totalMessages,
      });
    } catch (err) {
      console.error("Owner profile statistics error:", err);
      setStats({ bookingCount: null, messageCount: null });
      setStatsError(
        err.response?.data?.message || err.message ||
        "Unable to load profile statistics."
      );
    } finally {
      setStatsLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setProfile((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const updated = await updateOwnerProfile({
        fullName: profile.fullName.trim(),
        mobile: profile.mobile.trim(),
        email: profile.email.trim(),
        village: profile.village,
        district: profile.district,
        state: profile.state,
        pincode: profile.pincode,
      });

      setProfile((prev) => ({
        ...prev,
        ...updated,
      }));

      const oldUser = JSON.parse(
        localStorage.getItem("user") || "{}"
      );

      localStorage.setItem(
        "user",
        JSON.stringify({
          ...oldUser,
          ...updated,
        })
      );

      setEditing(false);
      setSuccess("Profile updated successfully.");

    } catch (err) {
      console.error("Update profile error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to update profile."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Only JPG, PNG and WEBP images are allowed.");
      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must not exceed 5 MB.");
      e.target.value = "";
      return;
    }

    try {
      setUploading(true);
      setError("");
      setSuccess("");

      const result = await uploadOwnerProfileImage(file);

      setProfile((prev) => ({
        ...prev,
        profileImage: result.profileImage,
      }));

      const oldUser = JSON.parse(
        localStorage.getItem("user") || "{}"
      );

      localStorage.setItem(
        "user",
        JSON.stringify({
          ...oldUser,
          profileImage: result.profileImage,
        })
      );

      setSuccess("Profile photo updated successfully.");

    } catch (err) {
      console.error("Profile image error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to upload profile photo."
      );
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const getInitials = () => {
    return (
      profile.fullName?.trim()?.charAt(0)?.toUpperCase() || "O"
    );
  };

  if (loading) {
    return (
      <div className="owner-profile-loading">
        <div className="owner-profile-spinner"></div>
        <p>Loading your profile...</p>
      </div>
    );
  }

  return (
    <div className="owner-profile-page">

      {/* HEADER */}
      <header className="owner-profile-header">
        <div>
          <h1>My Profile</h1>
          <p>Manage your personal and contact information.</p>
        </div>

        <div className="owner-profile-header-actions">
          <button
            type="button"
            className="owner-profile-dashboard-btn"
            onClick={() => navigate("/owner/dashboard")}
          >
            ← Go to Dashboard
          </button>

          <button
            type="button"
            className="owner-profile-refresh-btn"
            onClick={() => {
              loadProfile();
              loadStats();
            }}
          >
            ↻ Refresh
          </button>
        </div>
      </header>

      {error && (
        <div className="owner-profile-alert error">
          {error}
        </div>
      )}

      {success && (
        <div className="owner-profile-alert success">
          {success}
        </div>
      )}

      {/* PROFILE CARD */}
      <section className="owner-profile-card">

        <div className="owner-profile-cover">
          <div className="owner-profile-cover-icon">🚜</div>
        </div>

        <div className="owner-profile-user">
          <div className="owner-profile-photo">
            {profile.profileImage ? (
              <img
                src={profile.profileImage}
                alt="Owner profile"
              />
            ) : (
              <span>{getInitials()}</span>
            )}

            <button
              type="button"
              title="Change profile photo"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
            >
              {uploading ? "..." : "📷"}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              hidden
              onChange={handleImageUpload}
            />
          </div>

          <div className="owner-profile-user-info">
            <h2>{profile.fullName || "Equipment Owner"}</h2>
            <p>Equipment Owner</p>
            <span className="owner-profile-role">
              ● Active Account
            </span>
          </div>

          <button
            type="button"
            className="owner-profile-edit-btn"
            onClick={() => {
              setEditing((prev) => !prev);
              setError("");
              setSuccess("");
            }}
          >
            {editing ? "✕ Cancel Editing" : "✎ Edit Profile"}
          </button>
        </div>

<div className="owner-profile-divider"></div>

        {/* PROFILE FORM */}
        <form onSubmit={handleSave}>

          <div className="owner-profile-section-title">
            <span>👤</span>
            <div>
              <h3>Personal Information</h3>
              <p>Your basic account details.</p>
            </div>
          </div>

          <div className="owner-profile-grid">

            <div className="owner-profile-field">
              <label>Full Name</label>
              <input
                type="text"
                name="fullName"
                value={profile.fullName}
                onChange={handleChange}
                disabled={!editing}
                required
                maxLength={100}
                placeholder="Enter full name"
              />
            </div>

            <div className="owner-profile-field">
              <label>Mobile Number</label>
              <input
                type="tel"
                name="mobile"
                value={profile.mobile}
                onChange={handleChange}
                disabled={!editing}
                required
                pattern="[6-9][0-9]{9}"
                maxLength={10}
                placeholder="10-digit mobile number"
              />
            </div>

            <div className="owner-profile-field">
              <label>Email Address</label>
              <input
                type="email"
                name="email"
                value={profile.email || ""}
                onChange={handleChange}
                disabled={!editing}
                placeholder="Enter email address"
              />

              {profile.emailVerified && (
                <small className="owner-profile-verified">
                  ✓ Email verified
                </small>
              )}
            </div>

            <div className="owner-profile-field">
              <label>Account Role</label>
              <input
                value="Equipment Owner"
                disabled
              />
            </div>

          </div>

          <div className="owner-profile-divider"></div>

          <div className="owner-profile-section-title">
            <span>📍</span>
            <div>
              <h3>Address Information</h3>
              <p>Your business and location details.</p>
            </div>
          </div>

          <div className="owner-profile-grid">

            <div className="owner-profile-field">
              <label>Village / Town</label>
              <input
                type="text"
                name="village"
                value={profile.village || ""}
                onChange={handleChange}
                disabled={!editing}
                placeholder="Enter village or town"
              />
            </div>

            <div className="owner-profile-field">
              <label>District</label>
              <input
                type="text"
                name="district"
                value={profile.district || ""}
                onChange={handleChange}
                disabled={!editing}
                placeholder="Enter district"
              />
            </div>

            <div className="owner-profile-field">
              <label>State</label>
              <input
                type="text"
                name="state"
                value={profile.state || ""}
                onChange={handleChange}
                disabled={!editing}
                placeholder="Enter state"
              />
            </div>

            <div className="owner-profile-field">
              <label>PIN Code</label>
              <input
                type="text"
                name="pincode"
                value={profile.pincode || ""}
                onChange={handleChange}
                disabled={!editing}
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder="6-digit PIN code"
              />
            </div>

          </div>

          {editing && (
            <div className="owner-profile-form-actions">
              <button
                type="button"
                className="owner-profile-cancel-btn"
                onClick={() => {
                  setEditing(false);
                  loadProfile();
                }}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="owner-profile-save-btn"
                disabled={saving}
              >
                {saving ? "Saving..." : "✓ Save Changes"}
              </button>
            </div>
          )}

        </form>
      </section>

      {/* OWNER STATISTICS */}
      <section
        className="owner-profile-stats"
        aria-label="Owner statistics"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "16px",
          width: "100%",
          margin: "18px 0",
          position: "relative",
          zIndex: 1,
        }}
      >
        <div
          className="owner-profile-stat-card"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            minHeight: "94px",
            padding: "20px",
            background: "#ffffff",
            border: "1px solid #e5ece7",
            borderRadius: "14px",
            boxShadow: "0 4px 14px rgba(0,0,0,0.06)",
            color: "#183b2b",
          }}
        >
          <div
            style={{
              display: "grid",
              placeItems: "center",
              width: "52px",
              height: "52px",
              flex: "0 0 52px",
              borderRadius: "13px",
              background: "#e8f2ff",
              fontSize: "25px",
            }}
          >
            📅
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: "26px", fontWeight: 700 }}>
              {statsLoading ? "..." : stats.bookingCount ?? "—"}
            </h3>
            <p style={{ margin: "5px 0 0", color: "#68756d", fontSize: "13px" }}>
              Total Bookings
            </p>
          </div>
        </div>

        <div
          className="owner-profile-stat-card"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            minHeight: "94px",
            padding: "20px",
            background: "#ffffff",
            border: "1px solid #e5ece7",
            borderRadius: "14px",
            boxShadow: "0 4px 14px rgba(0,0,0,0.06)",
            color: "#183b2b",
          }}
        >
          <div
            style={{
              display: "grid",
              placeItems: "center",
              width: "52px",
              height: "52px",
              flex: "0 0 52px",
              borderRadius: "13px",
              background: "#e8f8ee",
              fontSize: "25px",
            }}
          >
            💬
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: "26px", fontWeight: 700 }}>
              {statsLoading ? "..." : stats.messageCount ?? "—"}
            </h3>
            <p style={{ margin: "5px 0 0", color: "#68756d", fontSize: "13px" }}>
              Total Messages
            </p>
          </div>
        </div>

        {statsError && (
          <p
            role="status"
            style={{
              gridColumn: "1 / -1",
              margin: 0,
              color: "#9a6700",
              fontSize: "12px",
            }}
          >
            Statistics note: {statsError}
          </p>
        )}
      </section>

      {/* ACCOUNT INFORMATION */}
      <section className="owner-profile-account-card">
        <h3>Account Information</h3>

        <div className="owner-profile-account-grid">
          <div>
            <span>Account ID</span>
            <strong>#{profile.id || "—"}</strong>
          </div>

          <div>
            <span>Mobile Verification</span>
            <strong>
              {profile.mobileVerified ? "Verified" : "Not verified"}
            </strong>
          </div>

          <div>
            <span>Email Verification</span>
            <strong>
              {profile.emailVerified ? "Verified" : "Not verified"}
            </strong>
          </div>

          <div>
            <span>Member Since</span>
            <strong>
              {profile.createdAt
                ? new Date(profile.createdAt).toLocaleDateString()
                : "—"}
            </strong>
          </div>
        </div>
      </section>

    </div>
  );
};

export default OwnerProfile;