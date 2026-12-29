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
  const [weather, setWeather] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState("");

  // Fetch current weather near the equipment.
  useEffect(() => {
    if (
      equipment?.latitude == null ||
      equipment?.longitude == null ||
      equipment.latitude === "" ||
      equipment.longitude === ""
    ) {
      setWeather(null);
      setWeatherError("Equipment location coordinates unavailable.");
      return;
    }

    const latitude = Number(equipment.latitude);
    const longitude = Number(equipment.longitude);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      setWeather(null);
      setWeatherError("Invalid equipment coordinates.");
      return;
    }

    const controller = new AbortController();

    const fetchWeather = async () => {
      try {
        setWeatherLoading(true);
        setWeatherError("");

        const params = new URLSearchParams({
          latitude: String(latitude),
          longitude: String(longitude),
          current:
            "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m",
          timezone: "auto",
          forecast_days: "1",
        });

        const response = await fetch(
          `https://api.open-meteo.com/v1/forecast?${params}`,
          { signal: controller.signal },
        );

        if (!response.ok) {
          throw new Error("Weather service is unavailable.");
        }

        const data = await response.json();

        if (!data.current) {
          throw new Error("Weather information is unavailable.");
        }

        setWeather(data.current);
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Weather fetching error:", err);
          setWeather(null);
          setWeatherError("Unable to load local weather.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setWeatherLoading(false);
        }
      }
    };

    fetchWeather();

    return () => controller.abort();
  }, [equipment?.latitude, equipment?.longitude]);

  const getWeatherCondition = (code) => {
    if (code === 0) return { icon: "☀️", label: "Clear sky" };
    if ([1, 2].includes(code)) return { icon: "🌤️", label: "Partly cloudy" };
    if (code === 3) return { icon: "☁️", label: "Overcast" };
    if ([45, 48].includes(code)) return { icon: "🌫️", label: "Foggy" };
    if ([51, 53, 55, 56, 57].includes(code))
      return { icon: "🌦️", label: "Drizzle" };
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code))
      return { icon: "🌧️", label: "Rain" };
    if ([71, 73, 75, 77, 85, 86].includes(code))
      return { icon: "❄️", label: "Snow" };
    if ([95, 96, 99].includes(code))
      return { icon: "⛈️", label: "Thunderstorm" };

    return { icon: "🌤️", label: "Weather information" };
  };

  const equipmentImageUrl = useMemo(
    () => resolveEquipmentImage(equipment),
    [equipment],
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
            err.response?.data?.message || "Unable to load equipment details.",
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
          "Unable to start conversation. Please try again.",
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
                  equipmentImageUrl,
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
                {equipmentImageUrl ? "Image unavailable" : "No image uploaded"}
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

            <div className="equipment-status-weather">
              <span
                className={
                  equipment.available
                    ? "equipment-available"
                    : "equipment-unavailable"
                }
              >
                {equipment.available ? "Available" : "Unavailable"}
              </span>

              <div className="equipment-weather">
                <div className="equipment-weather-heading">
                  <span>🌦️</span>
                  <strong>Local Weather</strong>
                </div>

                {weatherLoading ? (
                  <p className="weather-message">Loading weather...</p>
                ) : weather ? (
                  <>
                    <div className="weather-main">
                      <span className="weather-icon">
                        {getWeatherCondition(weather.weather_code).icon}
                      </span>

                      <strong>{Math.round(weather.temperature_2m)}°C</strong>
                    </div>

                    <p className="weather-condition">
                      {getWeatherCondition(weather.weather_code).label}
                    </p>

                    <div className="weather-details">
                      <span>💧 {weather.relative_humidity_2m}% humidity</span>

                      <span>💨 {weather.wind_speed_10m} km/h wind</span>
                    </div>

                    <small className="weather-updated">
                      Feels like {Math.round(weather.apparent_temperature)}°C
                    </small>
                  </>
                ) : (
                  <p className="weather-message">
                    {weatherError || "Weather unavailable"}
                  </p>
                )}
              </div>
            </div>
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

            <p>{equipment.description || "No description available."}</p>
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
