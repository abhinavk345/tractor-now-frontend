
import React, { useEffect } from "react";
import "./ParticipantProfileModal.css";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api";

const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

const getImageUrl = (image) => {
  if (!image || typeof image !== "string") return "";

  const value = image.trim();

  if (/^(https?:\/\/|data:|blob:)/i.test(value)) return value;

  return `${API_ORIGIN}/${value.replace(/^\/+/, "")}`;
};

const getInitials = (name = "") =>
  String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "U";

const ParticipantProfileModal = ({
  open,
  loading,
  error,
  profile,
  onClose,
  onRetry,
  title = "User Profile",
  roleLabel = "User",
}) => {
  useEffect(() => {
    if (!open) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleEscape);

    return () => document.removeEventListener("keydown", handleEscape);
  }, [open, onClose]);

  if (!open) return null;

  const imageUrl = getImageUrl(profile?.profileImage);

  const fields = [
    {
      heading: "Contact Information",
      items: [
        ["Mobile Number", profile?.mobile],
        ["Email Address", profile?.email],
      ],
    },
    {
      heading: "Address Information",
      items: [
        ["Village / Town", profile?.village],
        ["District", profile?.district],
        ["State", profile?.state],
        ["PIN Code", profile?.pincode],
      ],
    },
  ];

  return (
    <div
      className="chat-profile-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="chat-profile-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="chat-profile-title"
      >
        <div className="chat-profile-header">
          <h3 id="chat-profile-title">{title}</h3>

          <button
            type="button"
            className="chat-profile-close"
            onClick={onClose}
            aria-label="Close profile"
          >
            ✕
          </button>
        </div>

        {loading ? (
          <div className="chat-profile-loading">
            <div className="chat-profile-spinner" />
            <p>Loading profile...</p>
          </div>
        ) : error ? (
          <div className="chat-profile-error">
            <span>⚠️</span>
            <p>{error}</p>

            <button type="button" onClick={onRetry}>
              Try Again
            </button>
          </div>
        ) : profile ? (
          <div className="chat-profile-content">
            <div className="chat-profile-summary">
              <div className="chat-profile-large-avatar">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={`${profile.fullName || "User"} profile`}
                    onError={(event) => {
                      event.currentTarget.style.display = "none";
                    }}
                  />
                ) : (
                  <span>{getInitials(profile.fullName)}</span>
                )}
              </div>

              <h2>{profile.fullName || "User"}</h2>

              <span className="chat-profile-role">
                {profile.role || roleLabel}
              </span>
            </div>

            <div className="chat-profile-fields">
              {fields.map((section) => (
                <section key={section.heading}>
                  <h4>{section.heading}</h4>

                  {section.items.map(([label, value]) => (
                    <div className="chat-profile-field" key={label}>
                      <span>{label}</span>
                      <strong>{value || "Not provided"}</strong>
                    </div>
                  ))}
                </section>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default ParticipantProfileModal;
