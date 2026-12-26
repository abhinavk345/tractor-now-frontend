import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";

import { useNavigate, useParams } from "react-router-dom";
import { createConversation } from "../../services/ChatService";
import { getMediaUrl } from "../../utils/mediaUrl";

import "./EquipmentSearch.css";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api";

/**
 * Equipment images have been returned by different API responses as:
 * - imageUrl: "/uploads/equipment/..."
 * - imageUrl: { fileUrl: "/uploads/..." }
 * - image: { url: "/uploads/..." }
 *
 * Normalize these shapes before rendering.
 */
const resolveEquipmentImage = (equipment) => {
  if (!equipment) return "";

  const candidates = [
    equipment.imageUrl,
    equipment.image,
    equipment.equipmentImage,
    equipment.media,
    equipment.thumbnailUrl,
    equipment.photoUrl,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) {
      return getMediaUrl(candidate.trim());
    }

    if (candidate && typeof candidate === "object") {
      const nestedUrl =
        candidate.fileUrl ||
        candidate.imageUrl ||
        candidate.url ||
        candidate.path ||
        candidate.location;

      if (typeof nestedUrl === "string" && nestedUrl.trim()) {
        return getMediaUrl(nestedUrl.trim());
      }
    }
  }

  if (Array.isArray(equipment.images)) {
    const firstImage = equipment.images.find(Boolean);

    if (typeof firstImage === "string" && firstImage.trim()) {
      return getMediaUrl(firstImage.trim());
    }

    if (firstImage && typeof firstImage === "object") {
      const nestedUrl =
        firstImage.fileUrl ||
        firstImage.imageUrl ||
        firstImage.url ||
        firstImage.path ||
        firstImage.location;

      if (typeof nestedUrl === "string" && nestedUrl.trim()) {
        return getMediaUrl(nestedUrl.trim());
      }
    }
  }

  return "";
};

const EquipmentDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [equipment, setEquipment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [imageError, setImageError] = useState(false);

  const equipmentImageUrl = useMemo(
    () => resolveEquipmentImage(equipment),
    [equipment]
  );

  // Fetch equipment from backend.
  useEffect(() => {
    let isMounted = true;

    const fetchEquipment = async () => {
      try {
        setLoading(true);
        setError("");
        setEquipment(null);
        setImageError(false);

        const token = localStorage.getItem("token");

        const response = await axios.get(`${API_BASE_URL}/equipment/${id}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          withCredentials: true,
        });

        // Support both a direct DTO and common wrapped API responses.
        const responseData = response.data;
        const equipmentData =
          responseData?.data?.equipment ||
          responseData?.data ||
          responseData?.equipment ||
          responseData;

        if (isMounted) {
          setEquipment(equipmentData);
        }
      } catch (err) {
        console.error("Equipment loading error:", err);

        if (isMounted) {
          setError(
            err.response?.data?.message ||
              "Unable to load equipment details."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    if (id) {
      fetchEquipment();
    } else {
      setLoading(false);
      setError("Equipment ID is missing.");
    }

    return () => {
      isMounted = false;
    };
  }, [id]);

  // Start chat with equipment owner.
  const handleChat = async () => {
    try {
      if (!equipment?.ownerId) {
        alert("Equipment owner information is unavailable.");
        return;
      }

      const user = JSON.parse(localStorage.getItem("user") || "{}");

      if (Number(user.id) === Number(equipment.ownerId)) {
        alert("You cannot start a conversation with yourself.");
        return;
      }

      setChatLoading(true);

      const conversation = await createConversation(equipment.ownerId);

      navigate(`/chat?conversationId=${conversation.id}`);
    } catch (err) {
      console.error("Chat creation error:", err);

      alert(
        err.response?.data?.message ||
          "Unable to start conversation. Please try again."
      );
    } finally {
      setChatLoading(false);
    }
  };

  // Book equipment.
  const handleBooking = () => {
    if (equipment?.id) {
      navigate(`/booking/${equipment.id}`);
    }
  };

  if (loading) {
    return (
      <div className="equipment-details-loading">
        Loading equipment details...
      </div>
    );
  }

  if (error || !equipment) {
    return (
      <div className="equipment-details-error">
        <h3>Equipment not found</h3>
        <p>{error || "This equipment is unavailable."}</p>

        <button onClick={() => navigate("/equipment/search")}>
          Back to Search
        </button>
      </div>
    );
  }

  return (
    <div className="equipment-details-page">
      {/* Header */}
      <header className="equipment-details-header">
        <button
          onClick={() => navigate(-1)}
          className="back-button"
          type="button"
        >
          ← Back
        </button>

        <h2>Equipment Details</h2>
      </header>

      <main className="equipment-details-container">
        {/* Equipment image */}
        <div className="equipment-details-image">
          {equipmentImageUrl && !imageError ? (
            <img
              key={equipmentImageUrl}
              src={equipmentImageUrl}
              alt={equipment.name || "Equipment"}
              loading="eager"
              onError={() => {
                console.error(
                  "Equipment image could not be loaded:",
                  equipmentImageUrl
                );
                setImageError(true);
              }}
            />
          ) : (
            <div
              className="equipment-image-placeholder"
              role="img"
              aria-label="Equipment image unavailable"
            >
              <span aria-hidden="true">🚜</span>
              <small>
                {equipmentImageUrl
                  ? "Image unavailable"
                  : "No image uploaded"}
              </small>
            </div>
          )}
        </div>

        {/* Equipment information */}
        <section className="equipment-details-info">
          <div className="equipment-title-row">
            <div>
              <h1>{equipment.name}</h1>

              <p className="equipment-type">
                {equipment.type?.replaceAll("_", " ")}
              </p>
            </div>

            <span
              className={
                equipment.available
                  ? "equipment-available"
                  : "equipment-unavailable"
              }
            >
              {equipment.available ? "Available" : "Unavailable"}
            </span>
          </div>

          <h2 className="equipment-price">
            ₹{equipment.pricePerHour ?? 0}
            <small> / hour</small>
          </h2>

          <div className="equipment-location">
            <span>📍</span>

            <p>
              {[equipment.village, equipment.district, equipment.state]
                .filter(Boolean)
                .join(", ")}
            </p>
          </div>

          <div className="equipment-description">
            <h3>Description</h3>

            <p>
              {equipment.description || "No description available."}
            </p>
          </div>

          {/* Specifications */}
          <div className="equipment-specifications">
            <h3>Specifications</h3>

            <div className="specification-item">
              <span>Equipment Type</span>
              <strong>{equipment.type || "—"}</strong>
            </div>

            <div className="specification-item">
              <span>Operator Available</span>
              <strong>{equipment.operatorAvailable ? "Yes" : "No"}</strong>
            </div>

            <div className="specification-item">
              <span>Availability</span>
              <strong>
                {equipment.available ? "Available" : "Unavailable"}
              </strong>
            </div>
          </div>

          {/* Owner information */}
          <div className="equipment-owner-card">
            <div className="owner-avatar">👤</div>

            <div className="owner-information">
              <h3>{equipment.ownerName || "Equipment Owner"}</h3>
              <p>Equipment Owner</p>
            </div>

            <button
              className="chat-owner-button"
              onClick={handleChat}
              disabled={chatLoading || !equipment.available}
              type="button"
            >
              {chatLoading ? "Opening..." : "💬 Chat with Owner"}
            </button>
          </div>

          {/* Actions */}
          <div className="equipment-details-actions">
            <button
              className="book-equipment-button"
              onClick={handleBooking}
              disabled={!equipment.available}
              type="button"
            >
              Book Equipment
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};

export default EquipmentDetails;
