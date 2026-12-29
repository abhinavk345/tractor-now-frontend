
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "./FarmerHome.css";
import { useLanguage } from "../../context/LanguageContext";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api";

const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

// =========================================
// IMAGE URL HELPERS
// =========================================

const resolveImageUrl = (value) => {
  if (!value) return "";

  if (typeof value === "object") {
    value =
      value.imageUrl ||
      value.image_url ||
      value.url ||
      value.path ||
      value.fileUrl ||
      value.file_url ||
      value.downloadUrl ||
      value.download_url ||
      value.imagePath ||
      value.image_path ||
      "";
  }

  if (typeof value !== "string") return "";

  const imageUrl = value.trim();

  if (!imageUrl) return "";

  // Already a complete URL or browser-supported data URL.
  if (/^(https?:\/\/|data:|blob:)/i.test(imageUrl)) {
    return imageUrl;
  }

  // Relative URL from the backend.
  return `${API_ORIGIN}${imageUrl.startsWith("/") ? "" : "/"}${imageUrl}`;
};

const getCategoryImageUrl = (imageUrl) => resolveImageUrl(imageUrl);

// Find the actual equipment image from common backend response fields.
const getEquipmentImageUrl = (equipment) => {
  if (!equipment) return "";

  const possibleImages = [
    equipment.imageUrl,
    equipment.image_url,
    equipment.equipmentImageUrl,
    equipment.equipment_image_url,
    equipment.image,
    equipment.photoUrl,
    equipment.photo_url,
    equipment.imagePath,
    equipment.image_path,
    equipment.primaryImage,
    equipment.primary_image,
    equipment.thumbnailUrl,
    equipment.thumbnail_url,
    equipment.profileImage,
    equipment.mediaUrl,
    equipment.media_url,
  ];

  // Check individual image fields first.
  for (const image of possibleImages) {
    const url = resolveImageUrl(image);
    if (url) return url;
  }

  // Check image arrays.
  const imageArrays = [
    equipment.images,
    equipment.photos,
    equipment.equipmentImages,
    equipment.equipment_images,
    equipment.mediaFiles,
    equipment.media_files,
  ];

  for (const images of imageArrays) {
    if (Array.isArray(images)) {
      for (const image of images) {
        const url = resolveImageUrl(image);
        if (url) return url;
      }
    }
  }

  return "";
};

// =========================================
// EQUIPMENT IMAGE COMPONENT
// =========================================

const EquipmentImage = ({ equipment, icon }) => {
  const [imageFailed, setImageFailed] = useState(false);

  const imageUrl = getEquipmentImageUrl(equipment);

  useEffect(() => {
    setImageFailed(false);
  }, [imageUrl]);

  return (
    <>
      {!imageUrl || imageFailed ? (
        <span className="equipment-main-icon">{icon || "🚜"}</span>
      ) : (
        <img
          className="equipment-photo"
          src={imageUrl}
          alt={equipment.name || "Equipment"}
          loading="lazy"
          onError={() => {
            console.error(
              "Equipment image could not be loaded:",
              imageUrl,
              "Equipment ID:",
              equipment.id,
            );
            setImageFailed(true);
          }}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            borderRadius: "inherit",
            zIndex: 0,
          }}
        />
      )}
    </>
  );
};

// =========================================
// CATEGORY HELPERS
// =========================================

const normalizeCategoryKey = (value) => {
  return String(value || "other")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
};

const getEquipmentIcon = (categoryName, legacyType) => {
  const category = normalizeCategoryKey(categoryName);
  const legacy = normalizeCategoryKey(legacyType);

  const icons = {
    tractor: "🚜",
    rotavator: "🌾",
    trolley: "🚚",
    sprayer: "💦",
    cultivator: "⚙️",
    harvester: "🌾",
    thresher: "🌾",
    paddy_thresher: "🌾",
    plough: "🚜",
    plow: "🚜",
    seeder: "🌱",
    seed_drill: "🌱",
    other: "🚜",
  };

  if (icons[category]) return icons[category];
  if (icons[legacy]) return icons[legacy];

  if (category.includes("thresher")) return "🌾";
  if (category.includes("harvester")) return "🌾";
  if (category.includes("spray")) return "💦";
  if (category.includes("tractor")) return "🚜";
  if (category.includes("trolley")) return "🚚";
  if (category.includes("seed")) return "🌱";
  if (category.includes("plough") || category.includes("plow")) return "🚜";

  return "🚜";
};

const getEquipmentCategoryName = (item, categories = []) => {
  const directCategory =
    item.category?.name ||
    item.category?.categoryName ||
    (typeof item.category === "string" ? item.category : "") ||
    item.categoryName ||
    item.category_name ||
    item.equipmentCategory?.name ||
    item.equipmentCategory?.categoryName;

  if (directCategory) {
    return String(directCategory).trim();
  }

  const categoryId =
    item.categoryId ??
    item.equipmentCategoryId ??
    item.category?.id ??
    item.equipmentCategory?.id;

  if (categoryId != null) {
    const matchedCategory = categories.find(
      (category) => String(category.id) === String(categoryId),
    );

    if (matchedCategory?.name) {
      return String(matchedCategory.name).trim();
    }
  }

  return item.type || "OTHER";
};

// =========================================
// MAIN COMPONENT
// =========================================

const FarmerHome = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const getSavedLocation = () => {
    try {
      return JSON.parse(localStorage.getItem("farmerLocation") || "null");
    } catch {
      return null;
    }
  };

  const [location, setLocation] = useState(getSavedLocation);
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

  // =========================================
  // FETCH EQUIPMENT CATEGORIES
  // =========================================

  useEffect(() => {
    let isMounted = true;

    const fetchCategories = async () => {
      try {
        setCategoriesLoading(true);
        setCategoriesError("");

        const response = await axios.get(
          `${API_BASE_URL}/equipment-category-images`,
          { withCredentials: true },
        );

        const responseData = response.data;

        const categories = Array.isArray(responseData)
          ? responseData
          : Array.isArray(responseData?.data)
            ? responseData.data
            : Array.isArray(responseData?.content)
              ? responseData.content
              : [];

        const normalizedCategories = categories
          .filter((category) => category && category.name)
          .map((category) => ({
            ...category,
            id: category.id ?? category.name,
            name: String(category.name).trim(),
            count: Number(category.count ?? 0),
            imageUrl: category.imageUrl || category.image_url || "",
          }))
          .filter((category) => category.name.length > 0);

        if (isMounted) {
          setEquipmentCategories(normalizedCategories);
        }
      } catch (error) {
        console.error("Category loading error:", error);

        if (isMounted) {
          setCategoriesError(
            error.response?.data?.message ||
              error.message ||
              "Unable to load categories.",
          );

          setEquipmentCategories([]);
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

  // =========================================
  // FETCH NEARBY EQUIPMENT
  // =========================================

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
          response = await axios.get(`${API_BASE_URL}/equipment/nearby`, {
            params: {
              latitude: location.latitude,
              longitude: location.longitude,
              radius: 50,
            },
          });
        } else {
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

        const formattedEquipment = equipmentList.map((item) => {
          const categoryName =
            typeof item.categoryName === "string" && item.categoryName.trim()
              ? item.categoryName.trim()
              : typeof item.category === "string" && item.category.trim()
                ? item.category.trim()
                : item.category?.name?.trim() || item.type || "Uncategorized";

          const categoryKey = normalizeCategoryKey(categoryName);

          const legacyType = String(
            item.type || categoryName || "OTHER",
          ).toUpperCase();

          return {
            ...item,

            type: legacyType,
            categoryId: item.categoryId ?? item.category?.id ?? null,
            categoryName,

            translationKey: `equipment.${categoryKey}`,
            icon: getEquipmentIcon(categoryName, legacyType),

            price: item.pricePerHour ?? 0,
            reviews: item.reviewCount ?? 0,
            owner: item.ownerName || "Equipment Owner",
            available: item.available ?? false,
            operatorAvailable: item.operatorAvailable ?? false,
          };
        });

        console.table(
          formattedEquipment.map((item) => ({
            id: item.id,
            name: item.name,
            category: item.categoryName,
            imageUrl: getEquipmentImageUrl(item),
          })),
        );

        if (isMounted) {
          setNearbyEquipment(formattedEquipment);
        }
      } catch (error) {
        console.error("Error loading equipment:", error);

        if (isMounted) {
          setEquipmentError(
            error.response?.data?.message ||
              "Unable to load equipment. Please try again.",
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

  // =========================================
  // RESOLVE CATEGORY NAME AFTER CATEGORY LOAD
  // =========================================

  useEffect(() => {
    if (!equipmentCategories.length) return;

    setNearbyEquipment((previousEquipment) =>
      previousEquipment.map((item) => {
        const categoryName = getEquipmentCategoryName(
          item,
          equipmentCategories,
        );

        const categoryKey = normalizeCategoryKey(categoryName);

        return {
          ...item,
          categoryName,
          translationKey: `equipment.${categoryKey}`,
          icon: getEquipmentIcon(categoryName, item.type),
        };
      }),
    );
  }, [equipmentCategories]);

  // =========================================
  // SEARCH
  // =========================================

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

  const searchSuggestions = nearbyEquipment.filter((item) => {
    const query = searchText.trim().toLowerCase();

    if (!query) return false;

    const name = String(item.name || "").toLowerCase();
    const type = String(item.type || "").toLowerCase();
    const category = String(item.categoryName || "").toLowerCase();
    const village = String(item.village || "").toLowerCase();
    const district = String(item.district || "").toLowerCase();

    const normalizedQuery = query.replace(/s$/, "");

    return (
      name.includes(query) ||
      type.includes(query) ||
      category.includes(query) ||
      type.replace(/s$/, "").includes(normalizedQuery) ||
      category.replace(/s$/, "").includes(normalizedQuery) ||
      village.includes(query) ||
      district.includes(query)
    );
  });

  // =========================================
  // LOCATION UPDATE
  // =========================================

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

  // =========================================
  // RENDER
  // =========================================

  return (
    <div className="app-layout">
      <main className="main-content">
        {/* LOCATION */}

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

        {/* WELCOME */}

        <section className="welcome-section">
          <h2>{t("home.findEquipment")}</h2>
          <p>{t("home.welcome")}</p>
        </section>

        {/* LIVE EQUIPMENT SEARCH */}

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
                      <span className="suggestion-icon">
                        {item.icon || "🚜"}
                      </span>

                      <span className="suggestion-details">
                        <strong>{item.name}</strong>

                        <small>
                          {item.categoryName || item.type || "Equipment"} ·{" "}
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

        {/* CATEGORIES */}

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
                    {(() => {
                      const key = `equipment.${normalizeCategoryKey(
                        category.name,
                      )}`;

                      const translated = t(key);

                      return translated && translated !== key
                        ? translated
                        : category.name;
                    })()}
                  </strong>

                  <small>
                    {category.count} {t("equipment.equipment")}
                  </small>
                </button>
              ))
            )}
          </div>
        </section>

        {/* NEARBY EQUIPMENT */}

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
            {equipmentLoading ? (
              <p className="category-loading">Loading equipment...</p>
            ) : equipmentError ? (
              <p className="category-error">{equipmentError}</p>
            ) : nearbyEquipment.length === 0 ? (
              <p>No equipment found nearby.</p>
            ) : (
              nearbyEquipment.map((equipment) => (
                <article key={equipment.id} className="equipment-card">
                  {/* ACTUAL EQUIPMENT IMAGE */}

                  <div
                    className="equipment-image"
                    style={{ position: "relative", overflow: "hidden" }}
                  >
                    <EquipmentImage
                      equipment={equipment}
                      icon={equipment.icon}
                    />

                    <div
                      className="availability-badge"
                      style={{ zIndex: 2 }}
                    >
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

                    {equipment.distance != null && (
                      <div
                        className="distance-badge"
                        style={{ zIndex: 2 }}
                      >
                        📍 {equipment.distance} {t("location.kilometer")}
                      </div>
                    )}
                  </div>

                  {/* DETAILS */}

                  <div className="equipment-details">
                    <div className="equipment-type">
                      {equipment.categoryName ||
                        equipment.type ||
                        "Uncategorized"}
                    </div>

                    <h4>{equipment.name}</h4>

                    <div className="equipment-location">
                      📍{" "}
                      {[equipment.village, equipment.district]
                        .filter(Boolean)
                        .join(", ") || "Location unavailable"}
                    </div>

                    <div className="equipment-rating">
                      <span>⭐ {equipment.rating ?? 0}</span>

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
              ))
            )}
          </div>
        </section>

        {/* MAP */}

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
                className="primary-button current-location-button"
                onClick={() => navigate("/location")}
              >
                {t("location.currentLocation")}
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

export default FarmerHome;
