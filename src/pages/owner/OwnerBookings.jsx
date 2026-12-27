import React, { useCallback, useEffect, useMemo, useState } from "react";

import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { getPaymentByBooking } from "../../services/paymentService";

import {
  getOwnerBookings,
  confirmOwnerBooking,
  rejectOwnerBooking,
  startOwnerBooking,
  completeOwnerBooking,
} from "../../services/bookingService";

import "./OwnerBookings.css";

const FILTERS = [
  "ALL",
  "PENDING",
  "CONFIRMED",
  "ONGOING",
  "COMPLETED",
  "CANCELLED",
];

const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    return {};
  }
};

const getOwnerId = (user) =>
  user?.id ??
  user?.userId ??
  user?.ownerId ??
  user?.user?.id ??
  user?.user?.userId ??
  null;

const formatDate = (value) => {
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

const OwnerBookings = () => {
  const navigate = useNavigate();

  const user = useMemo(getStoredUser, []);
  const ownerId = getOwnerId(user);

  const [bookings, setBookings] = useState([]);
  const [activeFilter, setActiveFilter] = useState("ALL");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [actionId, setActionId] = useState(null);

  // Load owner bookings
  const loadBookings = useCallback(
    async (showLoader = true) => {
      if (!ownerId) {
        setError("Owner account ID not found. Please sign in again.");
        setLoading(false);
        return;
      }

      if (showLoader) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }

      setError("");

      try {
        const data = await getOwnerBookings();

        const bookingList = Array.isArray(data) ? data : [];

        const bookingsWithPayment = await Promise.all(
          bookingList.map(async (booking) => {
            try {
              const payment = await getPaymentByBooking(booking.id);

              return {
                ...booking,
                paymentStatus: payment.status,
                paymentMethod: payment.paymentMethod,
                paymentAmount: payment.amount,
                paymentTransactionId: payment.transactionId,
              };
            } catch (error) {
              if (error.response?.status !== 404) {
                console.error(
                  `Payment status unavailable for booking ${booking.id}:`,
                  error,
                );
              }

              return {
                ...booking,
                paymentStatus: "NOT_CREATED",
                paymentMethod: null,
                paymentAmount: null,
                paymentTransactionId: null,
              };
            }
          }),
        );

        setBookings(bookingsWithPayment);
      } catch (err) {
        console.error("Owner bookings error:", err);

        setError(
          err.response?.data?.message ||
            err.message ||
            "Unable to load bookings.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [ownerId],
  );

  useEffect(() => {
    loadBookings(true);
  }, [loadBookings]);

  // Refresh booking and payment statuses every 8 seconds.
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      loadBookings(false);
    }, 8000);

    return () => window.clearInterval(intervalId);
  }, [loadBookings]);

  // Filter bookings
  const filteredBookings = useMemo(() => {
    if (activeFilter === "ALL") return bookings;

    return bookings.filter(
      (booking) => String(booking.status || "").toUpperCase() === activeFilter,
    );
  }, [bookings, activeFilter]);

  // Dashboard counts
  const counts = useMemo(() => {
    const result = {
      ALL: bookings.length,
    };

    FILTERS.slice(1).forEach((status) => {
      result[status] = bookings.filter(
        (booking) => String(booking.status || "").toUpperCase() === status,
      ).length;
    });

    return result;
  }, [bookings]);

  // Update booking status
  const handleStatusUpdate = async (
    booking,
    action,
    actionFunction,
    title,
    confirmText,
  ) => {
    const result = await Swal.fire({
      title,
      text: `Booking #${booking.id}`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: confirmText,
      cancelButtonText: "Go back",
      confirmButtonColor: action === "reject" ? "#dc3545" : "#198754",
    });

    if (!result.isConfirmed) return;

    setActionId(booking.id);

    try {
      await actionFunction(booking.id);

      await Swal.fire({
        icon: "success",
        title: "Booking updated",
        text: "The booking status has been updated successfully.",
        timer: 1500,
        showConfirmButton: false,
      });

      await loadBookings(false);
    } catch (err) {
      console.error("Booking status update failed:", err);

      Swal.fire({
        icon: "error",
        title: "Update failed",
        text:
          err.response?.data?.message ||
          err.message ||
          "Unable to update booking.",
      });
    } finally {
      setActionId(null);
    }
  };

  const handleConfirm = (booking) =>
    handleStatusUpdate(
      booking,
      "confirm",
      confirmOwnerBooking,
      "Accept this booking?",
      "Accept booking",
    );

  const handleReject = (booking) =>
    handleStatusUpdate(
      booking,
      "reject",
      rejectOwnerBooking,
      "Reject this booking?",
      "Reject booking",
    );

  const handleStart = (booking) =>
    handleStatusUpdate(
      booking,
      "start",
      startOwnerBooking,
      "Start this booking?",
      "Start service",
    );

  const handleComplete = (booking) =>
    handleStatusUpdate(
      booking,
      "complete",
      completeOwnerBooking,
      "Complete this booking?",
      "Complete booking",
    );

  const renderActions = (booking) => {
    const status = String(booking.status || "").toUpperCase();
    const busy = actionId === booking.id;

    if (busy) {
      return <span className="owner-booking-processing">Updating...</span>;
    }

    if (status === "PENDING") {
      return (
        <>
          <button
            className="owner-booking-btn accept"
            onClick={() => handleConfirm(booking)}
          >
            ✓ Accept
          </button>

          <button
            className="owner-booking-btn reject"
            onClick={() => handleReject(booking)}
          >
            ✕ Reject
          </button>
        </>
      );
    }

    if (status === "CONFIRMED") {
      return (
        <>
          <button
            className="owner-booking-btn start"
            onClick={() => handleStart(booking)}
          >
            ▶ Start Service
          </button>

          <button
            className="owner-booking-btn reject"
            onClick={() => handleReject(booking)}
          >
            Cancel
          </button>
        </>
      );
    }

    if (status === "ONGOING") {
      return (
        <button
          className="owner-booking-btn complete"
          onClick={() => handleComplete(booking)}
        >
          ✓ Mark Completed
        </button>
      );
    }

    return <span className="owner-booking-no-action">No action available</span>;
  };

  return (
    <main className="owner-bookings-page">
      {/* Header */}
      <header className="owner-bookings-header">
        <div>
          <p className="owner-bookings-eyebrow">TRACTORNOW OWNER PANEL</p>

          <h1>Booking Management</h1>

          <p>Manage equipment booking requests from farmers.</p>
        </div>

        <div className="owner-bookings-header-actions">
          <button
            type="button"
            className="owner-bookings-refresh"
            onClick={() => loadBookings(false)}
            disabled={loading || refreshing}
          >
            ↻ {refreshing ? "Refreshing..." : "Refresh"}
          </button>

          <button
            type="button"
            className="owner-bookings-back"
            onClick={() => navigate("/owner/dashboard")}
          >
            ← Dashboard
          </button>
        </div>
      </header>

      {/* Summary Cards */}
      <section className="owner-booking-stats">
        <div className="owner-booking-stat total">
          <span>📋</span>
          <div>
            <small>Total Bookings</small>
            <strong>{counts.ALL}</strong>
          </div>
        </div>

        <div className="owner-booking-stat pending">
          <span>⏳</span>
          <div>
            <small>Pending</small>
            <strong>{counts.PENDING}</strong>
          </div>
        </div>

        <div className="owner-booking-stat confirmed">
          <span>✓</span>
          <div>
            <small>Confirmed</small>
            <strong>{counts.CONFIRMED}</strong>
          </div>
        </div>

        <div className="owner-booking-stat ongoing">
          <span>🚜</span>
          <div>
            <small>Ongoing</small>
            <strong>{counts.ONGOING}</strong>
          </div>
        </div>

        <div className="owner-booking-stat completed">
          <span>🏆</span>
          <div>
            <small>Completed</small>
            <strong>{counts.COMPLETED}</strong>
          </div>
        </div>

        <div className="owner-booking-stat cancelled">
          <span>✕</span>
          <div>
            <small>Cancelled</small>
            <strong>{counts.CANCELLED}</strong>
          </div>
        </div>
      </section>

      {/* Filters */}
      <section className="owner-booking-filters">
        <h2>All Booking Requests</h2>

        <div className="owner-booking-filter-list">
          {FILTERS.map((filter) => (
            <button
              key={filter}
              type="button"
              className={activeFilter === filter ? "active" : ""}
              onClick={() => setActiveFilter(filter)}
            >
              {filter === "ALL" ? "All" : statusLabel(filter)}
              <span>{counts[filter] || 0}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Loading */}
      {loading && (
        <div className="owner-bookings-state">
          <div className="owner-bookings-spinner" />
          <p>Loading booking requests...</p>
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div className="owner-bookings-state error">
          <h3>Unable to load bookings</h3>
          <p>{error}</p>

          <button onClick={() => loadBookings(true)}>Try Again</button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && filteredBookings.length === 0 && (
        <div className="owner-bookings-empty">
          <div>📭</div>

          <h2>
            {activeFilter === "ALL"
              ? "No booking requests yet"
              : `No ${statusLabel(activeFilter).toLowerCase()} bookings`}
          </h2>

          <p>New equipment booking requests will appear here.</p>
        </div>
      )}

      {/* Booking Cards */}
      {!loading && !error && filteredBookings.length > 0 && (
        <section className="owner-booking-list">
          {filteredBookings.map((booking) => {
            const status = String(booking.status || "PENDING").toUpperCase();

            return (
              <article className="owner-booking-card" key={booking.id}>
                <div className="owner-booking-card-header">
                  <div className="owner-booking-equipment">
                    <div className="owner-booking-equipment-icon">🚜</div>

                    <div>
                      <h3>
                        {booking.equipmentName || "Agricultural Equipment"}
                      </h3>

                      <p>
                        {booking.equipmentType || "Equipment"}
                        {" · "}
                        Booking #{booking.id}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`owner-booking-status ${status.toLowerCase()}`}
                  >
                    {statusLabel(status)}
                  </span>
                </div>

                <div className="owner-booking-details">
                  <div>
                    <span>Farmer</span>
                    <strong>{booking.farmerName || "Not provided"}</strong>
                  </div>

                  <div>
                    <span>Booking starts</span>
                    <strong>{formatDate(booking.fromDateTime)}</strong>
                  </div>

                  <div>
                    <span>Booking ends</span>
                    <strong>{formatDate(booking.toDateTime)}</strong>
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
                    <span>Field location</span>
                    <strong>{booking.fieldLocation || "Not provided"}</strong>
                  </div>

                  <div>
                    <span>Operator required</span>
                    <strong>{booking.operatorRequired ? "Yes" : "No"}</strong>
                  </div>
                </div>

                {booking.reason && (
                  <div className="owner-booking-reason">
                    <strong>Purpose:</strong> {booking.reason}
                  </div>
                )}

                {/* Payment status */}
                <div className="booking-payment-info">
                  <div className="booking-payment-heading">
                    <span>Payment</span>
                    <strong
                      className={`booking-payment-status ${String(
                        booking.paymentStatus || "NOT_CREATED",
                      ).toLowerCase()}`}
                    >
                      {booking.paymentStatus === "SUCCESS"
                        ? "Paid"
                        : booking.paymentStatus === "PENDING"
                          ? "Pending"
                          : booking.paymentStatus === "FAILED"
                            ? "Failed"
                            : booking.paymentStatus === "REFUNDED"
                              ? "Refunded"
                              : "Not created"}
                    </strong>
                  </div>

                  <div className="booking-payment-details">
                    {booking.paymentAmount != null && (
                      <span>
                        Amount: <strong>{formatMoney(booking.paymentAmount)}</strong>
                      </span>
                    )}

                    {booking.paymentMethod && (
                      <span>
                        Method: <strong>{statusLabel(booking.paymentMethod)}</strong>
                      </span>
                    )}

                    {booking.paymentTransactionId && (
                      <span>
                        Transaction ID: <strong>{booking.paymentTransactionId}</strong>
                      </span>
                    )}
                  </div>
                </div>

                <div className="owner-booking-card-footer">
                  <div className="owner-booking-amount">
                    <span>Total booking amount</span>
                    <strong>{formatMoney(booking.totalAmount)}</strong>
                  </div>

                  <div className="owner-booking-actions">
                    {renderActions(booking)}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
};

export default OwnerBookings;
