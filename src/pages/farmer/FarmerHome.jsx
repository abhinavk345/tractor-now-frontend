import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "./FarmerHome.css";
import { useLanguage } from "../../context/LanguageContext";
import { getEquipmentCategories } from "../../services/AuthService";
import { getConversations } from "../../services/ChatService";
import AppIcon from "../../components/common/AppIcon";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api";

const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

const getCategoryImageUrl = (imageUrl) => {
  if (!imageUrl) return "";
  if (/^https?:\/\//i.test(imageUrl)) return imageUrl;
  return `${API_ORIGIN}${imageUrl.startsWith("/") ? "" : "/"}${imageUrl}`;
};



const FarmerHome = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const didLoadChatCountRef = useRef(false);

  useEffect(() => {
    if (didLoadChatCountRef.current) return;
    didLoadChatCountRef.current = true;

    getConversations()
      .then((response) => {
        const list = Array.isArray(response) ? response :
          Array.isArray(response?.data) ? response.data : [];
        const unread = list.reduce(
          (total, item) => total + Number(item.unreadCount || 0), 0
        );
        setUnreadChatCount(unread);
      })
      .catch((error) => {
        console.error("Unable to load chat badge count:", error);
      });
  }, []);

  const savedLocation = JSON.parse(
    localStorage.getItem("farmerLocation") || "null",
  );

  const [location, setLocation] = useState(savedLocation);
  const [locationLoading, setLocationLoading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchInputRef = useRef(null);

  const [equipmentCategories, setEquipmentCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");

const [nearbyEquipment, setNearbyEquipment] = useState([]);
const [equipmentLoading, setEquipmentLoading] = useState(true);
const [equipmentError, setEquipmentError] = useState("");

useEffect(() => {
  let isMounted = true;

  const fetchEquipment = async () => {
    try {
      setEquipmentLoading(true);
      setEquipmentError("");

      const hasLocation =
        location?.latitude != null &&
        location?.longitude != null &&
        Number.isFinite(Number(location.latitude)) &&
        Number.isFinite(Number(location.longitude));

      let response;

      if (hasLocation) {
        // Load equipment near the farmer
        response = await axios.get(`${API_BASE_URL}/equipment/nearby`, {
          params: {
            latitude: location.latitude,
            longitude: location.longitude,
            radius: 50,
          },
        });
      } else {
        // No saved GPS location: load all equipment
        response = await axios.get(`${API_BASE_URL}/equipment`);
      }

      const responseData = response.data;

      const equipmentList = Array.isArray(responseData)
        ? responseData
        : Array.isArray(responseData?.data)
        ? responseData.data
        : Array.isArray(responseData?.content)
        ? responseData.content
        : [];

      const icons = {
        TRACTOR: "🚜",
        ROTAVATOR: "🌾",
        TROLLEY: "🚚",
        SPRAYER: "💦",
        CULTIVATOR: "⚙️",
        HARVESTER: "🌾",
        THRESHER: "🌾",
        PLOUGH: "🚜",
        SEEDER: "🌱",
        OTHER: "🚜",
      };

      const formattedEquipment = equipmentList.map((item) => {
        const type = String(item.type || "OTHER").toUpperCase();

        return {
          ...item,
          type,
          translationKey: `equipment.${type.toLowerCase()}`,
          icon: icons[type] || "🚜",
          price: item.pricePerHour ?? 0,
          reviews: item.reviewCount ?? 0,
          owner: item.ownerName || "Equipment Owner",
          imageUrl: item.imageUrl || "",
          available: item.available ?? false,
          operatorAvailable: item.operatorAvailable ?? false,
        };
      });

      if (isMounted) {
        setNearbyEquipment(formattedEquipment);
      }
    } catch (error) {
      console.error("Error loading equipment:", error);

      if (isMounted) {
        setEquipmentError(
          error.response?.data?.message ||
            "Unable to load equipment. Please try again."
        );
        setNearbyEquipment([]);
      }
    } finally {
      if (isMounted) {
        setEquipmentLoading(false);
      }
    }
  };

  fetchEquipment();

  return () => {
    isMounted = false;
  };
}, [location?.latitude, location?.longitude]);


  const focusHomeSearch = () => {
    setShowSuggestions(true);
    requestAnimationFrame(() => {
      searchInputRef.current?.focus();
      searchInputRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    });
  };

  const handleCategoryClick = (categoryName) => {
    setSearchText(categoryName || "");
    focusHomeSearch();
  };

const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
};

const [user, setUser] = useState(getStoredUser);

useEffect(() => {
  const refreshUser = () => {
    setUser(getStoredUser());
  };

  window.addEventListener("storage", refreshUser);
  window.addEventListener("tractor-user-updated", refreshUser);

  refreshUser();

  return () => {
    window.removeEventListener("storage", refreshUser);
    window.removeEventListener("tractor-user-updated", refreshUser);
  };
}, []);


  const searchSuggestions = nearbyEquipment.filter((item) => {
    const query = searchText.trim().toLowerCase();

    if (!query) return false;

    return (
      item.name?.toLowerCase().includes(query) ||
      item.type?.toLowerCase().includes(query) ||
      item.type
        ?.toLowerCase()
        .replace(/s$/, "")
        .includes(query.replace(/s$/, "")) ||
      item.village?.toLowerCase().includes(query) ||
      item.district?.toLowerCase().includes(query)
    );
  });

  useEffect(() => {
    let isMounted = true;

    const fetchCategories = async () => {
      try {
        setCategoriesLoading(true);
        setCategoriesError("");

        // Category images come from the database-backed Spring Boot endpoint.
        const imageRequest = axios.get(
          `${API_BASE_URL}/equipment-category-images`,
          { withCredentials: true },
        );

        // Keep the existing equipment category-count endpoint.
        const countRequest = getEquipmentCategories();

        const [imageResult, countResult] = await Promise.allSettled([
          imageRequest,
          countRequest,
        ]);

        if (imageResult.status !== "fulfilled") {
          throw imageResult.reason;
        }

        const imageData = imageResult.value?.data;
        const imageCategories = Array.isArray(imageData) ? imageData : [];

        const countCategories =
          countResult.status === "fulfilled" && Array.isArray(countResult.value)
            ? countResult.value
            : [];

        const mergedCategories = imageCategories.map((category) => {
          const matchingCount = countCategories.find(
            (item) =>
              String(item.name).toUpperCase() ===
              String(category.name).toUpperCase(),
          );

          return {
            ...category,
            count: matchingCount?.count ?? category.count ?? 0,
          };
        });

        if (isMounted) {
          setEquipmentCategories(mergedCategories);
        }

        if (countResult.status === "rejected") {
          console.warn(
            "Category images loaded, but equipment counts could not be loaded:",
            countResult.reason,
          );
        }
      } catch (error) {
        console.error("Category loading error:", error);

        if (isMounted) {
          setCategoriesError(
            error.response?.data?.message ||
              error.message ||
              "Unable to load categories.",
          );
        }
      } finally {
        if (isMounted) {
          setCategoriesLoading(false);
        }
      }
    };

    fetchCategories();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleUpdateLocation = () => {
    if (!navigator.geolocation) {
      alert("Your browser does not support GPS location.");
      return;
    }

    setLocationLoading(true);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const latitude = position.coords.latitude;
          const longitude = position.coords.longitude;

          const url = new URL("https://nominatim.openstreetmap.org/reverse");

          url.search = new URLSearchParams({
            lat: String(latitude),
            lon: String(longitude),
            format: "jsonv2",
            addressdetails: "1",
            "accept-language": "en",
          }).toString();

          const response = await fetch(url.toString());

          if (!response.ok) {
            throw new Error("Address lookup failed");
          }

          const data = await response.json();
          const address = data.address || {};

          const village =
            address.village ||
            address.town ||
            address.hamlet ||
            address.suburb ||
            address.city ||
            address.neighbourhood ||
            "";

          const district =
            address.state_district || address.county || address.district || "";

          const state = address.state || "";

          const updatedLocation = {
            latitude,
            longitude,
            village,
            district,
            state,
          };

          setLocation(updatedLocation);

          localStorage.setItem(
            "farmerLocation",
            JSON.stringify(updatedLocation),
          );
        } catch (error) {
          console.error("Location update failed:", error);
          alert("Unable to find your address. Please try again.");
        } finally {
          setLocationLoading(false);
        }
      },

      (error) => {
        console.error("GPS error:", error);
        setLocationLoading(false);

        if (error.code === 1) {
          alert("Please allow location permission in your browser.");
        } else {
          alert("Unable to fetch GPS location. Please try again.");
        }
      },

      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0,
      },
    );
  };

  return (
    <div className="app-layout">
      {/* ================= HEADER ================= */}

      <header className="top-header">
        <div className="header-brand">
          <div className="header-logo">🚜</div>

          <div>
            <h1>{t("app.name")}</h1>

            <span>{t("app.tagline")}</span>
          </div>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="notification-button"
            onClick={() => navigate("/notifications")}
            aria-label="Notifications"
            title="Notifications"
          >
            🔔
          </button>

          <button
            type="button"
            className="profile-mini"
            onClick={() => navigate("/farmer/profile")}
            aria-label={t("profile.profile")}
            title={t("profile.profile")}
          >
            {user?.profileImage ? (
              <img
                src={user.profileImage}
                alt="Profile"
                className="home-profile-image"
              />
            ) : (
              <span className="profile-fallback-icon">👨‍🌾</span>
            )}
          </button>
        </div>
      </header>

      {/* ================= MAIN ================= */}

      <main className="main-content">
        {/* ================= LOCATION ================= */}

        {/* ================= LOCATION ================= */}

        <section className="location-banner">
          <div className="location-icon">📍</div>

          <div className="location-info">
            <span>{t("location.currentLocation")}</span>

            <strong>
              {locationLoading
                ? "Fetching your location..."
                : location
                  ? [location.village, location.district, location.state]
                      .filter(Boolean)
                      .join(", ") || "Location unavailable"
                  : "Location not detected"}
            </strong>
          </div>

          <button
            type="button"
            className="text-button location-action-button"
            onClick={handleUpdateLocation}
            disabled={locationLoading}
          >
            {locationLoading ? (
              <>
                <span className="location-spinner"></span>
                Updating...
              </>
            ) : (
              "Update Location"
            )}
          </button>
        </section>

        {/* ================= WELCOME ================= */}

        <section className="welcome-section">
          <h2>{t("home.findEquipment")}</h2>

          <p>{t("home.welcome")}</p>
        </section>

        {/* ================= LIVE EQUIPMENT SEARCH ================= */}

        <section className="search-section">
          <div className="live-search-container">
            <div className="search-box">
              <span className="search-icon">🔍</span>

              <input
                ref={searchInputRef}
                type="text"
                className="equipment-search-input"
                value={searchText}
                placeholder={t("home.searchPlaceholder")}
                onChange={(e) => {
                  setSearchText(e.target.value);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => {
                  // Allow suggestion click before closing
                  setTimeout(() => setShowSuggestions(false), 150);
                }}
                autoComplete="off"
              />

              {searchText && (
                <button
                  type="button"
                  className="search-clear"
                  onClick={() => {
                    setSearchText("");
                    setShowSuggestions(false);
                  }}
                >
                  ×
                </button>
              )}
            </div>

            {showSuggestions && searchText.trim() && (
              <div className="search-suggestions">
                {searchSuggestions.length > 0 ? (
                  searchSuggestions.slice(0, 8).map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      className="search-suggestion-item"
                      onMouseDown={() => {
                        setShowSuggestions(false);
                        setSearchText(item.name || "");
                        navigate(`/equipment/${item.id}`, {
                          state: { equipment: item },
                        });
                      }}
                    >
                      <span className="suggestion-icon">🚜</span>

                      <span className="suggestion-details">
                        <strong>{item.name}</strong>

                        <small>
                          {item.type || "Equipment"} ·{" "}
                          {item.village ||
                            item.district ||
                            "Location unavailable"}
                        </small>
                      </span>

                      <span className="suggestion-price">
                        {item.pricePerHour != null
                          ? `₹${item.pricePerHour}/hr`
                          : ""}
                      </span>
                    </button>
                  ))
                ) : (
                  <div className="no-search-results">No equipment found.</div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* ================= CATEGORIES ================= */}

        <section className="section">
          <div className="section-header">
            <div>
              <h3>{t("home.categories")}</h3>
            </div>

            <button
              type="button"
              className="text-button"
              onClick={() => {
                setSearchText("");
                focusHomeSearch();
              }}
            >
              View
            </button>
          </div>

          <div className="category-grid">
            {categoriesLoading ? (
              <div className="category-loading">
                <span className="category-spinner"></span>
                <p>Loading equipment categories...</p>
              </div>
            ) : categoriesError ? (
              <div className="category-error">
                <p>{categoriesError}</p>

                <button
                  type="button"
                  className="text-button"
                  onClick={() => window.location.reload()}
                >
                  Retry
                </button>
              </div>
            ) : equipmentCategories.length === 0 ? (
              <p>No equipment categories available.</p>
            ) : (
              equipmentCategories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  className="category-card"
                  onClick={() => handleCategoryClick(category.name)}
                >
                  {category.imageUrl ? (
                    <img
                      className="category-image"
                      src={getCategoryImageUrl(category.imageUrl)}
                      alt={`${category.name} equipment`}
                      loading="lazy"
                      onError={(event) => {
                        event.currentTarget.style.visibility = "hidden";
                      }}
                    />
                  ) : (
                    <div className="category-image category-image-missing">
                      Image unavailable
                    </div>
                  )}

                  <strong>
                    {t(`equipment.${category.name.toLowerCase()}`) ||
                      category.name}
                  </strong>

                  <small>
                    {category.count} {t("equipment.equipment")}
                  </small>
                </button>
              ))
            )}
          </div>
        </section>

        {/* ================= NEARBY EQUIPMENT ================= */}

        <section className="section">
          <div className="section-header">
            <div>
              <h3>{t("home.nearbyEquipment")}</h3>

              <p>{t("location.nearby")}</p>
            </div>

            <button
              type="button"
              className="text-button nearby-view-button"
              onClick={focusHomeSearch}
            >
              {t("common.view")}
            </button>
          </div>

          <div className="equipment-grid">
            {nearbyEquipment.map((equipment) => (
              <article key={equipment.id} className="equipment-card">
                {/* Image */}

                <div className="equipment-image">
                  <span className="equipment-main-icon">{equipment.icon}</span>

                  <div className="availability-badge">
                    <span
                      className={
                        equipment.available
                          ? "status-dot online"
                          : "status-dot offline"
                      }
                    />
                    {equipment.available
                      ? t("equipment.availableNow")
                      : t("equipment.currentlyBooked")}
                  </div>

                  <div className="distance-badge">
                    📍 {equipment.distance} {t("location.kilometer")}
                  </div>
                </div>

                {/* Details */}

                <div className="equipment-details">
                  <div className="equipment-type">
                    {t(equipment.translationKey)}
                  </div>

                  <h4>{equipment.name}</h4>

                  <div className="equipment-location">
                    📍 {equipment.village}, {equipment.district}
                  </div>

                  <div className="equipment-rating">
                    <span>⭐ {equipment.rating}</span>

                    <span>
                      ({equipment.reviews} {t("equipment.reviews")})
                    </span>
                  </div>

                  <div className="equipment-owner">
                    {t("equipment.owner")}: {equipment.owner}
                  </div>

                  <div className="equipment-footer">
                    <div className="equipment-price">
                      <strong>₹{equipment.price}</strong>

                      <span>{t("equipment.pricePerHour")}</span>
                    </div>

                    {equipment.operatorAvailable && (
                      <span className="operator-badge">
                        👨‍🔧 {t("equipment.operatorAvailable")}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    className="primary-button full-width equipment-book-button"
                    disabled={!equipment.available}
                    onClick={() =>
                      navigate(`/equipment/${equipment.id}`, {
                        state: {
                          equipment,
                        },
                      })
                    }
                  >
                    {equipment.available
                      ? t("common.viewBook")
                      : t("equipment.currentlyBooked")}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ================= MAP ================= */}

        <section className="section">
          <div className="section-header">
            <div>
              <h3>{t("location.nearby")}</h3>

              <p>{t("equipment.availability")}</p>
            </div>

            <button
              type="button"
              className="secondary-button"
              onClick={() => navigate("/location")}
            >
              🗺️ {t("search.mapView")}
            </button>
          </div>

          <div className="map-preview">
            <div className="map-placeholder">
              <span>🗺️</span>

              <strong>{t("location.location")}</strong>

              <p>{t("location.nearby")}</p>

              <button
                type="button"
                className="primary-button"
                onClick={() => navigate("/location")}
              >
                {t("location.currentLocation")}
              </button>
            </div>

            
          </div>
        </section>
      </main>

      {/* ================= BOTTOM NAVIGATION ================= */}

      <nav className="bottom-navigation">

  <button
    type="button"
    className="bottom-nav-item active"
    onClick={() => navigate("/farmer/home")}
  >
    <AppIcon name="home" size={22} />
    <small>{t("navigation.home")}</small>
  </button>

  <button
    type="button"
    className="bottom-nav-item"
    onClick={() => navigate("/equipment/search")}
  >
    <AppIcon name="search" size={22} />
    <small>{t("navigation.search")}</small>
  </button>

  <button
    type="button"
    className="bottom-nav-item"
    onClick={() => navigate("/bookings")}
  >
    <AppIcon name="bookings" size={22} />
    <small>{t("navigation.bookings")}</small>
  </button>

  <button
    type="button"
    className="bottom-nav-item chat-nav-item"
    onClick={() => navigate("/chat")}
    aria-label={`${t("navigation.chat")}${unreadChatCount > 0 ? `, ${unreadChatCount} unread` : ""}`}
  >
    <span className="chat-nav-icon-wrap" style={{ position: "relative", display: "inline-flex" }}>
      <AppIcon name="chat" size={22} />
      {unreadChatCount > 0 && (
        <span style={{ position: "absolute", top: -8, right: -11, minWidth: 17, height: 17, padding: "0 4px", borderRadius: 999, background: "#e53935", color: "#fff", fontSize: 10, fontWeight: 700, lineHeight: "17px", textAlign: "center", boxShadow: "0 1px 4px rgba(0,0,0,.2)" }}>
          {unreadChatCount > 99 ? "99+" : unreadChatCount}
        </span>
      )}
    </span>
    <small>{t("navigation.chat")}</small>
  </button>

  <button
    type="button"
    className="bottom-nav-item"
    onClick={() => navigate("/farmer/profile")}
  >
    <AppIcon name="profile" size={22} />
    <small>{t("navigation.profile")}</small>
  </button>

</nav>
    </div>
  );
};

export default FarmerHome;
