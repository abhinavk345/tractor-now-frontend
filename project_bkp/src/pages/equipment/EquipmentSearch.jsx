
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useLanguage } from "../../context/LanguageContext";
import { getAllEquipment } from "../../services/EquipmentService";

import "./EquipmentSearch.css";

const getEquipmentIcon = (type) => {
  const icons = {
    TRACTOR: "🚜",
    ROTAVATOR: "🌾",
    TROLLEY: "🚚",
    SPRAYER: "💦",
    CULTIVATOR: "⚙️",
    HARVESTER: "🌾",
    PLOUGH: "🚜",
    SEEDER: "🌱",
    THRESHER: "🌾",
    OTHER: "🚜",
  };

  return icons[type] || "🚜";
};

const EquipmentSearch = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [equipmentData, setEquipmentData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");
  const [availability, setAvailability] = useState("ALL");
  const [operator, setOperator] = useState("ALL");
  const [maxDistance, setMaxDistance] = useState(50);
  const [maxPrice, setMaxPrice] = useState(5000);
  const [sortBy, setSortBy] = useState("NEAREST");

  // Load equipment from MySQL through Spring Boot.
  const loadEquipment = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await getAllEquipment();

      if (!Array.isArray(response)) {
        throw new Error("Invalid equipment response from server");
      }

      setEquipmentData(response);
    } catch (err) {
      console.error("Equipment loading error:", err);

      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to load equipment. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEquipment();
  }, []);

  // Filter actual database records.
  const filteredEquipment = useMemo(() => {
    let result = equipmentData.filter((equipment) => {
      const searchValue = search.toLowerCase().trim();

      const name = (equipment.name || "").toLowerCase();
      const type = (equipment.type || "").toLowerCase();
      const village = (equipment.village || "").toLowerCase();
      const district = (equipment.district || "").toLowerCase();
      const ownerName = (equipment.ownerName || "").toLowerCase();

      const matchesSearch =
        !searchValue ||
        name.includes(searchValue) ||
        type.includes(searchValue) ||
        village.includes(searchValue) ||
        district.includes(searchValue) ||
        ownerName.includes(searchValue);

      const matchesCategory =
        category === "ALL" ||
        equipment.type === category;

      const matchesAvailability =
        availability === "ALL" ||
        (availability === "AVAILABLE" &&
          equipment.available === true);

      const matchesOperator =
        operator === "ALL" ||
        (operator === "AVAILABLE" &&
          equipment.operatorAvailable === true);

      const price = Number(equipment.pricePerHour || 0);

      const matchesPrice = price <= Number(maxPrice);

      // Distance is filtered only when the API supplies it.
      // Records without GPS distance remain visible.
      const distance = equipment.distance;

      const matchesDistance =
        distance == null ||
        Number(distance) <= Number(maxDistance);

      return (
        matchesSearch &&
        matchesCategory &&
        matchesAvailability &&
        matchesOperator &&
        matchesPrice &&
        matchesDistance
      );
    });

    result = [...result];

    if (sortBy === "LOWEST_PRICE") {
      result.sort(
        (a, b) =>
          Number(a.pricePerHour || 0) -
          Number(b.pricePerHour || 0)
      );
    }

    if (sortBy === "HIGHEST_PRICE") {
      result.sort(
        (a, b) =>
          Number(b.pricePerHour || 0) -
          Number(a.pricePerHour || 0)
      );
    }

    if (sortBy === "HIGHEST_RATED") {
      result.sort(
        (a, b) =>
          Number(b.rating || 0) -
          Number(a.rating || 0)
      );
    }

    if (sortBy === "NEAREST") {
      result.sort((a, b) => {
        const distanceA =
          a.distance == null ? Number.MAX_VALUE : Number(a.distance);

        const distanceB =
          b.distance == null ? Number.MAX_VALUE : Number(b.distance);

        return distanceA - distanceB;
      });
    }

    return result;
  }, [
    equipmentData,
    search,
    category,
    availability,
    operator,
    maxDistance,
    maxPrice,
    sortBy,
  ]);

  const clearFilters = () => {
    setSearch("");
    setCategory("ALL");
    setAvailability("ALL");
    setOperator("ALL");
    setMaxDistance(50);
    setMaxPrice(5000);
    setSortBy("NEAREST");
  };

  const handleEquipmentClick = (equipment) => {
    navigate(`/equipment/${equipment.id}`, {
      state: {
        equipment,
      },
    });
  };

  const getCategoryTranslation = (type) => {
    const keys = {
      TRACTOR: "equipment.tractor",
      ROTAVATOR: "equipment.rotavator",
      TROLLEY: "equipment.trolley",
      SPRAYER: "equipment.sprayer",
      CULTIVATOR: "equipment.cultivator",
      HARVESTER: "equipment.harvester",
    };

    return keys[type] ? t(keys[type]) : type;
  };

  return (
    <div className="app-layout">

      {/* HEADER */}
      <header className="top-header">
        <div className="header-brand">
          <button
            type="button"
            className="icon-button"
            onClick={() => navigate("/farmer/home")}
            aria-label={t("common.back")}
            title={t("common.back")}
          >
            ←
          </button>

          <div className="header-logo">🚜</div>

          <div>
            <h1>{t("app.name")}</h1>
            <span>{t("search.searchEquipment")}</span>
          </div>
        </div>

        <button
          type="button"
          className="profile-mini"
          onClick={() => navigate("/farmer/profile")}
          aria-label={t("profile.profile")}
          title={t("profile.profile")}
        >
          👨‍🌾
        </button>
      </header>

      {/* MAIN */}
      <main className="main-content">

        <section className="welcome-section">
          <h2>{t("search.searchEquipment")}</h2>
          <p>{t("home.nearbyEquipment")}</p>
        </section>

        {/* SEARCH */}
        <section className="search-section">
          <div className="search-box">
            <span className="search-icon" aria-hidden="true">
              🔍
            </span>

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("home.searchPlaceholder")}
              aria-label={t("search.searchEquipment")}
            />

            {search && (
              <button
                type="button"
                className="search-clear"
                onClick={() => setSearch("")}
                aria-label={t("common.close")}
                title={t("common.close")}
              >
                ×
              </button>
            )}
          </div>
        </section>

        {/* FILTERS */}
        <section className="section">
          <div className="section-header">
            <div>
              <h3>{t("search.filters")}</h3>
            </div>

            <button
              type="button"
              className="text-button"
              onClick={clearFilters}
            >
              {t("search.clearFilters")}
            </button>
          </div>

          <div className="filter-panel">

            <div className="form-group">
              <label>{t("search.category")}</label>

              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="ALL">
                  {t("search.allCategories")}
                </option>
                <option value="TRACTOR">
                  {t("equipment.tractor")}
                </option>
                <option value="ROTAVATOR">
                  {t("equipment.rotavator")}
                </option>
                <option value="TROLLEY">
                  {t("equipment.trolley")}
                </option>
                <option value="SPRAYER">
                  {t("equipment.sprayer")}
                </option>
                <option value="CULTIVATOR">
                  {t("equipment.cultivator")}
                </option>
                <option value="HARVESTER">
                  {t("equipment.harvester")}
                </option>
              </select>
            </div>

            <div className="form-group">
              <label>{t("search.availability")}</label>

              <select
                value={availability}
                onChange={(e) => setAvailability(e.target.value)}
              >
                <option value="ALL">
                  {t("search.allAvailability")}
                </option>
                <option value="AVAILABLE">
                  {t("equipment.availableNow")}
                </option>
              </select>
            </div>

            <div className="form-group">
              <label>{t("search.operator")}</label>

              <select
                value={operator}
                onChange={(e) => setOperator(e.target.value)}
              >
                <option value="ALL">
                  {t("search.allOperators")}
                </option>
                <option value="AVAILABLE">
                  {t("equipment.operatorAvailable")}
                </option>
              </select>
            </div>

            <div className="form-group">
              <label>
                {t("search.radius")}: {maxDistance}{" "}
                {t("location.kilometer")}
              </label>

              <input
                type="range"
                min="1"
                max="50"
                value={maxDistance}
                onChange={(e) => setMaxDistance(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>
                {t("search.maximumPrice")}: ₹{maxPrice}
              </label>

              <input
                type="range"
                min="100"
                max="5000"
                step="100"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>{t("search.sortBy")}</label>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="NEAREST">
                  {t("search.nearest")}
                </option>
                <option value="LOWEST_PRICE">
                  {t("search.lowestPrice")}
                </option>
                <option value="HIGHEST_PRICE">
                  {t("search.highestPrice")}
                </option>
                <option value="HIGHEST_RATED">
                  {t("search.highestRated")}
                </option>
              </select>
            </div>
          </div>
        </section>

        {/* RESULTS */}
        <section className="section">
          <div className="section-header">
            <div>
              <h3>
                {filteredEquipment.length}{" "}
                {t("equipment.equipment")}
              </h3>
              <p>{t("location.nearby")}</p>
            </div>

            <button
              type="button"
              className="secondary-button"
              onClick={() => navigate("/location")}
            >
              🗺️ {t("search.mapView")}
            </button>
          </div>

          {loading ? (
            <div className="empty-state">
              <h3>Loading equipment...</h3>
              <p>Please wait while we fetch equipment.</p>
            </div>
          ) : error ? (
            <div className="empty-state">
              <h3>Unable to load equipment</h3>
              <p>{error}</p>

              <button
                type="button"
                className="primary-button"
                onClick={loadEquipment}
              >
                {t("common.retry")}
              </button>
            </div>
          ) : filteredEquipment.length === 0 ? (
            <div className="empty-state">
              <div>🔍</div>
              <h3>{t("search.noResults")}</h3>
              <p>{t("search.tryDifferentSearch")}</p>

              <button
                type="button"
                className="primary-button"
                onClick={clearFilters}
              >
                {t("common.retry")}
              </button>
            </div>
          ) : (
            <div className="equipment-grid">
              {filteredEquipment.map((equipment) => (
                <article
                  key={equipment.id}
                  className="equipment-card"
                >
                  <div className="equipment-image">
                    {equipment.imageUrl ? (
                      <img
                        src={equipment.imageUrl}
                        alt={equipment.name}
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <span>{getEquipmentIcon(equipment.type)}</span>
                    )}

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

                    {equipment.distance != null && (
                      <div className="distance-badge">
                        📍 {Number(equipment.distance).toFixed(1)}{" "}
                        {t("location.kilometer")}
                      </div>
                    )}
                  </div>

                  <div className="equipment-details">
                    <div className="equipment-type">
                      {getCategoryTranslation(equipment.type)}
                    </div>

                    <h4>{equipment.name}</h4>

                    <div className="equipment-location">
                      📍 {equipment.village || ""}
                      {equipment.district
                        ? `, ${equipment.district}`
                        : ""}
                    </div>

                    <div className="equipment-rating">
                      <span>
                        ⭐ {Number(equipment.rating || 0).toFixed(1)}
                      </span>

                      <span>
                        ({equipment.reviewCount || 0}{" "}
                        {t("equipment.reviews")})
                      </span>
                    </div>

                    <div className="equipment-owner">
                      {t("equipment.owner")}:{" "}
                      {equipment.ownerName || "Equipment Owner"}
                    </div>

                    <div className="equipment-footer">
                      <div className="equipment-price">
                        <strong>
                          ₹{equipment.pricePerHour ?? 0}
                        </strong>

                        <span>
                          {t("equipment.pricePerHour")}
                        </span>
                      </div>

                      {equipment.operatorAvailable && (
                        <span className="operator-badge">
                          👨‍🔧 {t("equipment.operator")}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      className="primary-button full-width"
                      disabled={!equipment.available}
                      onClick={() => handleEquipmentClick(equipment)}
                    >
                      {equipment.available
                        ? t("common.viewBook")
                        : t("equipment.currentlyBooked")}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* BOTTOM NAVIGATION - PRESERVED */}
      <nav className="bottom-navigation">
        <button
          type="button"
          className="bottom-nav-item"
          onClick={() => navigate("/farmer/home")}
          aria-label={t("navigation.home")}
        >
          <span>🏠</span>
          <small>{t("navigation.home")}</small>
        </button>

        <button
          type="button"
          className="bottom-nav-item active"
          aria-label={t("navigation.search")}
        >
          <span>🔍</span>
          <small>{t("navigation.search")}</small>
        </button>

        <button
          type="button"
          className="bottom-nav-item"
          onClick={() => navigate("/bookings")}
          aria-label={t("navigation.bookings")}
        >
          <span>📅</span>
          <small>{t("navigation.bookings")}</small>
        </button>

        <button
          type="button"
          className="bottom-nav-item"
          onClick={() => navigate("/chat")}
          aria-label={t("navigation.chat")}
        >
          <span>💬</span>
          <small>{t("navigation.chat")}</small>
        </button>

        <button
          type="button"
          className="bottom-nav-item"
          onClick={() => navigate("/farmer/profile")}
          aria-label={t("navigation.profile")}
        >
          <span>👤</span>
          <small>{t("navigation.profile")}</small>
        </button>
      </nav>
    </div>
  );
};

export default EquipmentSearch;
