
import React, { useEffect, useState } from "react";
import axios from "axios";

import { useNavigate, useParams } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";

import { createConversation } from "../../services/ChatService";

import "./EquipmentSearch.css";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:8080/api";

const EquipmentDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useLanguage();

  const [equipment, setEquipment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  // Fetch equipment from backend
  useEffect(() => {
    const fetchEquipment = async () => {
      try {
        setLoading(true);
        setError("");

        const token = localStorage.getItem("token");

        const response = await axios.get(
          `${API_BASE_URL}/equipment/${id}`,
          {
            headers: token
              ? { Authorization: `Bearer ${token}` }
              : {},
            withCredentials: true,
          }
        );

        setEquipment(response.data);
      } catch (err) {
        console.error("Equipment loading error:", err);

        setError(
          err.response?.data?.message ||
          "Unable to load equipment details."
        );
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchEquipment();
    }
  }, [id]);

  // Start chat with equipment owner
  const handleChat = async () => {
    try {
      if (!equipment?.ownerId) {
        alert("Equipment owner information is unavailable.");
        return;
      }

      const user = JSON.parse(
        localStorage.getItem("user") || "{}"
      );

      if (Number(user.id) === Number(equipment.ownerId)) {
        alert("You cannot start a conversation with yourself.");
        return;
      }

      setChatLoading(true);

      const conversation = await createConversation(
        equipment.ownerId
      );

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

  // Book equipment
  const handleBooking = () => {
    navigate(`/booking/${equipment.id}`);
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
        >
          ← Back
        </button>

        <h2>Equipment Details</h2>
      </header>

      <main className="equipment-details-container">

        {/* Equipment image */}
        <div className="equipment-details-image">
          {equipment.imageUrl ? (
            <img
              src={equipment.imageUrl}
              alt={equipment.name}
            />
          ) : (
            <div className="equipment-image-placeholder">
              🚜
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
            ₹{equipment.pricePerHour}
            <small> / hour</small>
          </h2>

          <div className="equipment-location">
            <span>📍</span>

            <p>
              {[
                equipment.village,
                equipment.district,
                equipment.state,
              ]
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
              <strong>{equipment.type}</strong>
            </div>

            <div className="specification-item">
              <span>Operator Available</span>
              <strong>
                {equipment.operatorAvailable ? "Yes" : "No"}
              </strong>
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
            <div className="owner-avatar">
              👤
            </div>

            <div className="owner-information">
              <h3>{equipment.ownerName || "Equipment Owner"}</h3>
              <p>Equipment Owner</p>
            </div>

            <button
              className="chat-owner-button"
              onClick={handleChat}
              disabled={chatLoading || !equipment.available}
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
