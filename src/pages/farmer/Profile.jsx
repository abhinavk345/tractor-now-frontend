
import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";

import {
  getFarmerProfile,
  updateFarmerProfile,
  uploadProfileImage,
} from "../../services/UserProfileService";

import "./Profile.css";

const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
};

const Profile = () => {
  const navigate = useNavigate();

  const user = getStoredUser();
  const userId = user?.id;

  const fileInputRef = useRef(null);

  const [profile, setProfile] = useState({
    fullName: "",
    mobile: "",
    email: "",
    village: "",
    district: "",
    state: "",
    pincode: "",
    profileImage: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageError, setImageError] = useState(false);

  // Load profile only when the logged-in user changes.
  useEffect(() => {
    if (!localStorage.getItem("token") || !userId) {
      navigate("/login", { replace: true });
      return;
    }

    loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
        profileImage: data.profileImage || "",
      });

      setImageError(false);

      const currentUser = getStoredUser() || {};

      localStorage.setItem(
        "user",
        JSON.stringify({
          ...currentUser,
          ...data,
        })
      );
      window.dispatchEvent(new Event("tractor-user-updated"));
    } catch (error) {
      console.error("Profile loading error:", error);

      Swal.fire(
        "Error",
        error.response?.data?.message || "Unable to load your profile.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  // Upload profile photo directly without temporary blob URLs.
  const handleProfileImageChange = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      Swal.fire("Invalid Image", "Maximum image size is 5 MB.", "warning");
      event.target.value = "";
      return;
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      Swal.fire(
        "Invalid Image",
        "Only JPG, PNG and WEBP images are allowed.",
        "warning"
      );
      event.target.value = "";
      return;
    }

    try {
      setUploadingImage(true);

      const currentUser = getStoredUser();

      if (!currentUser?.id) {
        throw new Error("User session not found. Please login again.");
      }

      const response = await uploadProfileImage(currentUser.id, file);

      if (!response?.profileImage) {
        throw new Error("Server did not return the uploaded image.");
      }

      // Update image from the server response only.
      setImageError(false);

      setProfile((previous) => ({
        ...previous,
        profileImage: response.profileImage,
      }));

      localStorage.setItem(
        "user",
        JSON.stringify({
          ...currentUser,
          profileImage: response.profileImage,
        })
      );

      Swal.fire("Success", "Profile photo updated successfully!", "success");
    } catch (error) {
      console.error("Profile image upload error:", error);

      Swal.fire(
        "Upload Failed",
        error.response?.data?.message ||
          error.message ||
          "Unable to upload profile photo.",
        "error"
      );
    } finally {
      setUploadingImage(false);
      event.target.value = "";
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

    if (profile.pincode && !/^[0-9]{6}$/.test(profile.pincode)) {
      Swal.fire("Invalid Pincode", "Enter a valid 6-digit pincode.", "warning");
      return;
    }

    try {
      setSaving(true);

      const updated = await updateFarmerProfile(userId, profile);

      setProfile((previous) => ({
        ...previous,
        fullName: updated.fullName || "",
        mobile: updated.mobile || "",
        email: updated.email || "",
        village: updated.village || "",
        district: updated.district || "",
        state: updated.state || "",
        pincode: updated.pincode || "",
        profileImage: updated.profileImage || previous.profileImage,
      }));

      const currentUser = getStoredUser() || {};

      localStorage.setItem(
        "user",
        JSON.stringify({
          ...currentUser,
          ...updated,
          profileImage: updated.profileImage || currentUser.profileImage,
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

  const handleCancel = () => {
    setEditing(false);
    loadProfile();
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
    return <div className="profile-loading">Loading your profile...</div>;
  }

  const profileInitial = (profile.fullName || "F")
    .trim()
    .charAt(0)
    .toUpperCase();

  return (
    <div className="farmer-profile-page">
      {/* HEADER */}
      <header className="profile-header">
        <div>
          <h2>My Profile</h2>
          <p>Manage your TractorNow account</p>
        </div>

        <button className="profile-logout-button" onClick={handleLogout}>
          Logout
        </button>
      </header>

      {/* PROFILE CARD */}
      <section className="profile-card">
        <div className="profile-user-header">
          {/* PROFILE PHOTO */}
          <div className="profile-photo-section">
            <div className="profile-photo-wrapper">
              {profile.profileImage && !imageError ? (
                <img
                  src={profile.profileImage}
                  alt=""
                  className="profile-photo"
                  onError={() => setImageError(true)}
                />
              ) : (
                <div className="profile-photo-fallback">
                  {profileInitial}
                </div>
              )}

              {uploadingImage && (
                <div className="profile-image-overlay">
                  Uploading...
                </div>
              )}
            </div>

            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              ref={fileInputRef}
              onChange={handleProfileImageChange}
              hidden
            />

            <button
              type="button"
              className="profile-photo-button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingImage}
            >
              {uploadingImage ? "Uploading..." : "Change Profile Photo"}
            </button>

            <small>JPG, PNG or WEBP (Maximum 5 MB)</small>
          </div>

          <div>
            <h2>{profile.fullName || "Farmer"}</h2>
            <p>Farmer Account</p>
            <span className="profile-role-badge">FARMER</span>
          </div>
        </div>

        <div className="profile-divider" />

        {/* PERSONAL INFORMATION */}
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
                onClick={handleCancel}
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
          <strong>{user?.mobileVerified ? "Verified" : "Not Verified"}</strong>
        </div>

        <div className="profile-account-row">
          <span>Email Verification</span>
          <strong>{user?.emailVerified ? "Verified" : "Not Verified"}</strong>
        </div>

        <div className="profile-account-row">
          <span>Account Type</span>
          <strong>Farmer</strong>
        </div>
      </section>

      {/* BOTTOM NAVIGATION - EXISTING DESIGN PRESERVED */}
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
