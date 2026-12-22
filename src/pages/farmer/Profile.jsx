import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";

import {
  getFarmerProfile,
  updateFarmerProfile,
} from "../../services/UserProfileService";

import "./Profile.css";

const Profile = () => {
  const navigate = useNavigate();

  const [profile, setProfile] = useState({
    fullName: "",
    mobile: "",
    email: "",
    village: "",
    district: "",
    state: "",
    pincode: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  const user = JSON.parse(
    localStorage.getItem("user") || "{}"
  );

  const userId = user.id;

  useEffect(() => {
    if (!localStorage.getItem("token") || !userId) {
      navigate("/login", { replace: true });
      return;
    }

    loadProfile();
  }, [userId]);

  const loadProfile = async () => {
    try {
      setLoading(true);

      const data = await getFarmerProfile(userId);

      setProfile({
        fullName: data.fullName || "",
        mobile: data.mobile || "",
        email: data.email || "",
        village: data.village || "",
        district: data.district || "",
        state: data.state || "",
        pincode: data.pincode || "",
      });

      // Keep local user details synchronized.
      localStorage.setItem(
        "user",
        JSON.stringify({
          ...user,
          ...data,
        })
      );

    } catch (error) {
      console.error("Profile loading error:", error);

      Swal.fire(
        "Error",
        error.response?.data?.message ||
          "Unable to load your profile.",
        "error"
      );

    } finally {
      setLoading(false);
    }
  };

  const handleChange = (event) => {
    const { name, value } = event.target;

    setProfile((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleUpdate = async (event) => {
    event.preventDefault();

    if (!/^[6-9][0-9]{9}$/.test(profile.mobile)) {
      Swal.fire(
        "Invalid Mobile",
        "Enter a valid 10-digit mobile number.",
        "warning"
      );
      return;
    }

    if (
      profile.pincode &&
      !/^[0-9]{6}$/.test(profile.pincode)
    ) {
      Swal.fire(
        "Invalid Pincode",
        "Enter a valid 6-digit pincode.",
        "warning"
      );
      return;
    }

    try {
      setSaving(true);

      const updated = await updateFarmerProfile(
        userId,
        profile
      );

      setProfile({
        fullName: updated.fullName || "",
        mobile: updated.mobile || "",
        email: updated.email || "",
        village: updated.village || "",
        district: updated.district || "",
        state: updated.state || "",
        pincode: updated.pincode || "",
      });

      localStorage.setItem(
        "user",
        JSON.stringify({
          ...user,
          ...updated,
        })
      );

      setEditing(false);

      Swal.fire(
        "Success",
        "Your profile has been updated successfully.",
        "success"
      );

    } catch (error) {
      console.error("Profile update error:", error);

      Swal.fire(
        "Update Failed",
        error.response?.data?.message ||
          error.response?.data?.error ||
          "Unable to update your profile.",
        "error"
      );

    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    const result = await Swal.fire({
      title: "Logout?",
      text: "Are you sure you want to logout?",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Yes, Logout",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#dc2626",
    });

    if (result.isConfirmed) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");

      navigate("/login", { replace: true });
    }
  };

  if (loading) {
    return (
      <div className="profile-loading">
        Loading your profile...
      </div>
    );
  }

  return (
    <div className="farmer-profile-page">

      {/* HEADER */}
      <header className="profile-header">
        <div>
          <h2>My Profile</h2>
          <p>Manage your TractorNow account</p>
        </div>

        <button
          className="profile-logout-button"
          onClick={handleLogout}
        >
          Logout
        </button>
      </header>

      {/* PROFILE CARD */}
      <section className="profile-card">

        <div className="profile-user-header">

          <div className="profile-avatar">
            {profile.fullName
              ? profile.fullName.charAt(0).toUpperCase()
              : "F"}
          </div>

          <div>
            <h2>{profile.fullName || "Farmer"}</h2>
            <p>Farmer Account</p>
            <span className="profile-role-badge">
              FARMER
            </span>
          </div>

        </div>

        <div className="profile-divider" />

        <div className="profile-section-heading">
          <div>
            <h3>Personal Information</h3>
            <p>View and update your personal details.</p>
          </div>

          {!editing && (
            <button
              className="profile-edit-button"
              onClick={() => setEditing(true)}
            >
              ✏️ Edit Profile
            </button>
          )}
        </div>

        <form onSubmit={handleUpdate}>

          <div className="profile-form-grid">

            <div className="profile-field">
              <label>Full Name</label>
              <input
                name="fullName"
                value={profile.fullName}
                onChange={handleChange}
                disabled={!editing}
                required
              />
            </div>

            <div className="profile-field">
              <label>Mobile Number</label>
              <input
                name="mobile"
                value={profile.mobile}
                onChange={handleChange}
                disabled={!editing}
                maxLength={10}
                required
              />
            </div>

            <div className="profile-field">
              <label>Email Address</label>
              <input
                type="email"
                name="email"
                value={profile.email}
                onChange={handleChange}
                disabled={!editing}
              />
            </div>

            <div className="profile-field">
              <label>Village</label>
              <input
                name="village"
                value={profile.village}
                onChange={handleChange}
                disabled={!editing}
              />
            </div>

            <div className="profile-field">
              <label>District</label>
              <input
                name="district"
                value={profile.district}
                onChange={handleChange}
                disabled={!editing}
              />
            </div>

            <div className="profile-field">
              <label>State</label>
              <input
                name="state"
                value={profile.state}
                onChange={handleChange}
                disabled={!editing}
              />
            </div>

            <div className="profile-field">
              <label>Pincode</label>
              <input
                name="pincode"
                value={profile.pincode}
                onChange={handleChange}
                disabled={!editing}
                maxLength={6}
              />
            </div>

          </div>

          {editing && (
            <div className="profile-form-actions">

              <button
                type="button"
                className="profile-cancel-button"
                onClick={() => {
                  setEditing(false);
                  loadProfile();
                }}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="profile-save-button"
                disabled={saving}
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>

            </div>
          )}

        </form>

      </section>

      {/* ACCOUNT INFORMATION */}
      <section className="profile-card profile-account-card">

        <h3>Account Information</h3>

        <div className="profile-account-row">
          <span>Mobile Verification</span>
          <strong>
            {user.mobileVerified ? "Verified" : "Not Verified"}
          </strong>
        </div>

        <div className="profile-account-row">
          <span>Email Verification</span>
          <strong>
            {user.emailVerified ? "Verified" : "Not Verified"}
          </strong>
        </div>

        <div className="profile-account-row">
          <span>Account Type</span>
          <strong>Farmer</strong>
        </div>

      </section>

      {/* BOTTOM NAVIGATION - KEEP EXISTING DESIGN */}
      <nav className="bottom-navigation">

        <button
          type="button"
          className="bottom-nav-item"
          onClick={() => navigate("/farmer/home")}
        >
          <span>🏠</span>
          <small>Home</small>
        </button>

        <button
          type="button"
          className="bottom-nav-item"
          onClick={() => navigate("/equipment/search")}
        >
          <span>🔍</span>
          <small>Search</small>
        </button>

        <button
          type="button"
          className="bottom-nav-item"
          onClick={() => navigate("/bookings")}
        >
          <span>📅</span>
          <small>Bookings</small>
        </button>

        <button
          type="button"
          className="bottom-nav-item"
          onClick={() => navigate("/chat")}
        >
          <span>💬</span>
          <small>Chat</small>
        </button>

        <button
          type="button"
          className="bottom-nav-item active"
          onClick={() => navigate("/farmer/profile")}
        >
          <span>👤</span>
          <small>Profile</small>
        </button>

      </nav>

    </div>
  );
};

export default Profile;