import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { cancelFarmerBooking, getFarmerBookings } from "../../services/bookingService";
import "./FarmerBookings.css";
import Footer from "../pages/Footer.jsx";
import { useLanguage } from "../../context/LanguageContext";

const FILTERS = ["ALL", "PENDING", "CONFIRMED", "ONGOING", "COMPLETED", "CANCELLED"];

const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    return {};
  }
};

const getFarmerId = (user) =>
  user?.id ??
  user?.userId ??
  user?.farmerId ??
  user?.user?.id ??
  user?.user?.userId ??
  null;

const formatDateTime = (value) => {
  if (!value) return "Not provided";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatMoney = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

const statusLabel = (status) =>
  String(status || "PENDING").replaceAll("_", " ");

const FarmerBookings = () => {
  const navigate = useNavigate();
   const { t } = useLanguage();
  const [activeFilter, setActiveFilter] = useState("ALL");
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const user = useMemo(getStoredUser, []);
  const farmerId = getFarmerId(user);

  const loadBookings = useCallback(async (showLoader = true) => {
    if (!farmerId) {
      setError("Your farmer account ID was not found. Please sign in again.");
      setLoading(false);
      return;
    }

    if (showLoader) setLoading(true);
    setRefreshing(!showLoader);
    setError("");

    try {
      const data = await getFarmerBookings(farmerId);
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Unable to load farmer bookings:", err);
      setError(err.message || "Unable to load your bookings.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [farmerId]);

  useEffect(() => {
    loadBookings(true);
  }, [loadBookings]);

  const filteredBookings = useMemo(() => {
    if (activeFilter === "ALL") return bookings;

    return bookings.filter(
      (booking) => String(booking.status || "").toUpperCase() === activeFilter
    );
  }, [bookings, activeFilter]);

  const counts = useMemo(() => {
    const result = { ALL: bookings.length };
    FILTERS.slice(1).forEach((status) => {
      result[status] = bookings.filter(
        (booking) => String(booking.status || "").toUpperCase() === status
      ).length;
    });
    return result;
  }, [bookings]);

  const handleCancel = async (booking) => {
    const result = await Swal.fire({
      title: "Cancel this booking?",
      text: "This will send the cancellation request to TractorNow.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, cancel booking",
      cancelButtonText: "Keep booking",
      confirmButtonColor: "#c62828",
    });

    if (!result.isConfirmed) return;

    try {
      await cancelFarmerBooking(booking.id);
      await Swal.fire({
        icon: "success",
        title: "Booking cancelled",
        text: "Your booking status has been updated.",
        timer: 1600,
        showConfirmButton: false,
      });
      await loadBookings(false);
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Cancellation failed",
        text: err.message || "Unable to cancel this booking.",
      });
    }
  };

  return (
    <div className="farmer-bookings-page">
      <header className="bookings-header">
        <div>
          <p className="bookings-eyebrow">TRACTORNOW</p>
          <h1>My Bookings</h1>
          <p className="bookings-subtitle">
            Track your equipment requests and service bookings.
          </p>
        </div>

        <button
          type="button"
          className="bookings-refresh-button"
          onClick={() => loadBookings(false)}
          disabled={loading || refreshing}
          aria-label="Refresh bookings"
        >
          {refreshing ? "Refreshing..." : "↻ Refresh"}
        </button>
      </header>

      <section className="booking-summary" aria-label="Booking summary">
        <div className="booking-summary-icon">📋</div>
        <div>
          <span>Total bookings</span>
          <strong>{bookings.length}</strong>
        </div>
      </section>

      <div className="booking-filters" role="tablist" aria-label="Filter bookings">
        {FILTERS.map((filter) => (
          <button
            key={filter}
            type="button"
            role="tab"
            aria-selected={activeFilter === filter}
            className={`booking-filter ${activeFilter === filter ? "selected" : ""}`}
            onClick={() => setActiveFilter(filter)}
          >
            {filter === "ALL" ? "All" : statusLabel(filter)}
            <span>{counts[filter] ?? 0}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bookings-state">
          <div className="bookings-spinner" />
          <p>Loading your bookings...</p>
        </div>
      ) : error ? (
        <div className="bookings-state bookings-error">
          <span>⚠️</span>
          <h2>Unable to load bookings</h2>
          <p>{error}</p>
          <button type="button" onClick={() => loadBookings(true)}>
            Try again
          </button>
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="bookings-empty">
          <div className="bookings-empty-icon">🚜</div>
          <h2>{activeFilter === "ALL" ? "No bookings yet" : `No ${statusLabel(activeFilter).toLowerCase()} bookings`}</h2>
          <p>
            {activeFilter === "ALL"
              ? "When you book equipment, your booking details and status will appear here."
              : "There are no bookings in this status right now."}
          </p>
          <button type="button" onClick={() => navigate("/equipment/search")}>
            Find equipment
          </button>
        </div>
      ) : (
        <section className="booking-list" aria-label="Your bookings">
          {filteredBookings.map((booking) => {
            const status = String(booking.status || "PENDING").toUpperCase();
            const canCancel = ["PENDING", "CONFIRMED"].includes(status);

            return (
              <article className="booking-card" key={booking.id}>
                <div className="booking-card-top">
                  <div className="booking-equipment-icon">🚜</div>
                  <div className="booking-equipment-heading">
                    <h2>{booking.equipmentName || "Agricultural equipment"}</h2>
                    <p>
                      {booking.equipmentType || "Equipment"}
                      {booking.id ? ` · Booking #${booking.id}` : ""}
                    </p>
                  </div>
                  <span className={`booking-status status-${status.toLowerCase()}`}>
                    {statusLabel(status)}
                  </span>
                </div>

                <div className="booking-details-grid">
                  <div>
                    <span>Start date & time</span>
                    <strong>{formatDateTime(booking.fromDateTime)}</strong>
                  </div>
                  <div>
                    <span>End date & time</span>
                    <strong>{formatDateTime(booking.toDateTime)}</strong>
                  </div>
                  <div>
                    <span>Duration</span>
                    <strong>
                      {booking.durationHours != null
                        ? `${booking.durationHours} hours`
                        : "Not provided"}
                    </strong>
                  </div>
                  <div>
                    <span>Owner</span>
                    <strong>{booking.ownerName || "Not provided"}</strong>
                  </div>
                  <div className="booking-location-detail">
                    <span>Field location</span>
                    <strong>{booking.fieldLocation || "Not provided"}</strong>
                  </div>
                  <div>
                    <span>Operator</span>
                    <strong>{booking.operatorRequired ? "Required" : "Not required"}</strong>
                  </div>
                </div>

                {booking.reason && (
                  <p className="booking-reason">
                    <span>Purpose:</span> {booking.reason}
                  </p>
                )}

                <div className="booking-card-footer">
                  <div>
                    <span>Total amount</span>
                    <strong>{formatMoney(booking.totalAmount)}</strong>
                  </div>

                  {canCancel && (
                    <button
                      type="button"
                      className="booking-cancel-button"
                      onClick={() => handleCancel(booking)}
                    >
                      Cancel booking
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}

      <Footer
        t={t}
        setSearchText={() => {}}
        focusHomeSearch={ () => {} }
      />
    </div>
  );
};

export default FarmerBookings;
