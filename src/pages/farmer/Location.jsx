import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Circle,
  useMap,
} from "react-leaflet";
import L from "leaflet";

import "leaflet/dist/leaflet.css";
import "./Location.css";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Fix default Leaflet marker icons
const equipmentIcon = new L.Icon({
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const farmerIcon = new L.DivIcon({
  className: "farmer-map-marker",
  html: '<div class="farmer-location-dot">📍</div>',
  iconSize: [38, 38],
  iconAnchor: [19, 19],
});

const getStoredLocation = () => {
  try {
    return JSON.parse(localStorage.getItem("farmerLocation") || "null");
  } catch {
    return null;
  }
};

const extractEquipment = (response) => {
  const body = response?.data;

  if (Array.isArray(body)) return body;
  if (Array.isArray(body?.data)) return body.data;
  if (Array.isArray(body?.data?.content)) return body.data.content;
  if (Array.isArray(body?.content)) return body.content;

  return [];
};

const RecenterMap = ({ position, zoom }) => {
  const map = useMap();

  useEffect(() => {
    if (position) {
      map.flyTo(position, zoom || 13, {
        duration: 1,
      });
    }
  }, [position, zoom, map]);

  return null;
};

const Location = () => {
  const navigate = useNavigate();

  const [location, setLocation] = useState(getStoredLocation());
  const [equipment, setEquipment] = useState([]);
  const [loading, setLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [error, setError] = useState("");
  const [radius, setRadius] = useState(10);
  const [selectedCategory, setSelectedCategory] = useState("ALL");

  const [mapPosition, setMapPosition] = useState(
    location?.latitude && location?.longitude
      ? [Number(location.latitude), Number(location.longitude)]
      : [22.5, 80],
  );

  const hasValidLocation =
    Number.isFinite(Number(location?.latitude)) &&
    Number.isFinite(Number(location?.longitude));

  // Get farmer's current GPS location
  const updateLocation = () => {
    if (!navigator.geolocation) {
      setError("Your browser does not support GPS location.");
      return;
    }

    setLocationLoading(true);
    setError("");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const updatedLocation = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };

        setLocation(updatedLocation);
        setMapPosition([updatedLocation.latitude, updatedLocation.longitude]);

        localStorage.setItem("farmerLocation", JSON.stringify(updatedLocation));

        setLocationLoading(false);
      },
      (err) => {
        console.error("GPS error:", err);

        setError(
          err.code === 1
            ? "Please allow location permission."
            : "Unable to fetch your current location.",
        );

        setLocationLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0,
      },
    );
  };

  // Load nearby equipment from Spring Boot
  useEffect(() => {
    if (!hasValidLocation) return;

    let active = true;

    const fetchNearbyEquipment = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get("/equipment/nearby", {
          params: {
            latitude: location.latitude,
            longitude: location.longitude,
            radius,
          },
        });

        if (active) {
          setEquipment(extractEquipment(response));
        }
      } catch (err) {
        console.error("Nearby equipment error:", err);

        if (active) {
          setError(
            err.response?.data?.message || "Unable to load nearby equipment.",
          );
          setEquipment([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchNearbyEquipment();

    return () => {
      active = false;
    };
  }, [location?.latitude, location?.longitude, radius, hasValidLocation]);

  const categories = useMemo(() => {
    return [
      "ALL",
      ...new Set(
        equipment.map((item) => item.category || item.type).filter(Boolean),
      ),
    ];
  }, [equipment]);

  const filteredEquipment = useMemo(() => {
    return equipment.filter((item) => {
      const latitude = Number(item.latitude);
      const longitude = Number(item.longitude);

      const validCoordinates =
        Number.isFinite(latitude) &&
        Number.isFinite(longitude) &&
        latitude >= -90 &&
        latitude <= 90 &&
        longitude >= -180 &&
        longitude <= 180;

      const categoryMatch =
        selectedCategory === "ALL" ||
        (item.category || item.type) === selectedCategory;

      return validCoordinates && categoryMatch;
    });
  }, [equipment, selectedCategory]);

  const openDirections = (item) => {
    const lat = Number(item.latitude);
    const lng = Number(item.longitude);

    window.open(
      `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const openEquipment = (item) => {
    navigate(`/equipment/${item.id}`, {
      state: { equipment: item },
    });
  };

  return (
    <div className="location-page">
      {/* HEADER */}
      <header className="location-header">
        <button
          type="button"
          className="location-back"
          onClick={() => navigate("/farmer/home")}
        >
          ←
        </button>

        <div>
          <h2>🗺️ Map View</h2>
          <p>Find agricultural equipment near you</p>
        </div>

        <button
          type="button"
          className="location-refresh"
          onClick={updateLocation}
          disabled={locationLoading}
        >
          {locationLoading ? "..." : "📍 Locate Me"}
        </button>
      </header>

      {/* FILTERS */}
      <section className="map-filter-section">
        <div className="map-radius-filter">
          <label>Search Radius</label>

          <select
            value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
          >
            <option value={5}>5 KM</option>
            <option value={10}>10 KM</option>
            <option value={25}>25 KM</option>
            <option value={50}>50 KM</option>
          </select>
        </div>

        <div className="map-category-filter">
          {categories.map((category) => (
            <button
              type="button"
              key={category}
              className={selectedCategory === category ? "selected" : ""}
              onClick={() => setSelectedCategory(category)}
            >
              {category === "ALL" ? "All Equipment" : category}
            </button>
          ))}
        </div>
      </section>

      {/* MAP */}
      <section className="equipment-map-container">
        {!hasValidLocation ? (
          <div className="map-location-required">
            <span>📍</span>
            <h3>Enable Your Location</h3>
            <p>
              Allow GPS access to discover agricultural equipment around you.
            </p>

            <button
              type="button"
              onClick={updateLocation}
              disabled={locationLoading}
            >
              {locationLoading
                ? "Fetching location..."
                : "Get Current Location"}
            </button>
          </div>
        ) : (
          <MapContainer
            center={mapPosition}
            zoom={13}
            scrollWheelZoom
            className="equipment-leaflet-map"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            <RecenterMap position={mapPosition} zoom={13} />

            <Marker position={mapPosition} icon={farmerIcon}>
              <Popup>
                <strong>Your Current Location</strong>
              </Popup>
            </Marker>

            <Circle
              center={mapPosition}
              radius={radius * 1000}
              pathOptions={{
                color: "#16a34a",
                fillColor: "#16a34a",
                fillOpacity: 0.08,
              }}
            />

            {filteredEquipment.map((item) => (
              <Marker
                key={item.id}
                position={[Number(item.latitude), Number(item.longitude)]}
                icon={equipmentIcon}
              >
                <Popup>
                  <div className="equipment-map-popup">
                    <h3>{item.name || "Agricultural Equipment"}</h3>

                    <p>{item.category || item.type || "Equipment"}</p>

                    <p>📍 {item.village || item.district || "Location"}</p>

                    <p>💰 ₹{item.pricePerHour ?? item.price ?? "--"}/hour</p>

                    <p>
                      {item.available ? "🟢 Available" : "🔴 Currently Booked"}
                    </p>

                    <button type="button" onClick={() => openEquipment(item)}>
                      View Details
                    </button>

                    <button
                      type="button"
                      className="directions-button"
                      onClick={() => openDirections(item)}
                    >
                      Get Directions
                    </button>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        )}
      </section>

      {/* EQUIPMENT RESULTS */}
      <section className="map-equipment-section">
        <div className="map-results-header">
          <div>
            <h3>Nearby Equipment</h3>
            <p>{filteredEquipment.length} equipment found on map</p>
          </div>

          {loading && <span>Loading...</span>}
        </div>

        {error && <div className="map-error">{error}</div>}

        {!loading &&
          !error &&
          hasValidLocation &&
          filteredEquipment.length === 0 && (
            <div className="map-empty">
              No equipment with valid location coordinates found.
            </div>
          )}

        <div className="map-equipment-list">
          {filteredEquipment.map((item) => (
            <article className="map-equipment-card" key={item.id}>
              <div className="map-equipment-icon">🚜</div>

              <div className="map-equipment-info">
                <h4>{item.name}</h4>

                <p>
                  {item.category || item.type || "Equipment"}
                  {" · "}
                  {item.village || item.district || "Location unavailable"}
                </p>

                <strong>₹{item.pricePerHour ?? item.price ?? "--"}/hour</strong>

                <small>
                  {item.available ? "🟢 Available" : "🔴 Currently Booked"}
                </small>
              </div>

              <button type="button" onClick={() => openEquipment(item)}>
                View
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* BOTTOM NAVIGATION */}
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
          className="bottom-nav-item"
          onClick={() => navigate("/farmer/profile")}
        >
          <span>👤</span>
          <small>Profile</small>
        </button>
      </nav>
    </div>
  );
};

export default Location;
