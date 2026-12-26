import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Swal from "sweetalert2";

import api from "../../services/AuthService";
import { createBooking } from "../../services/bookingService";
import PaymentCheckout from "../../components/payments/PaymentCheckout.jsx";

import "./BookingPage.css";

const BookingPage = () => {
  const { equipmentId } = useParams();
  const navigate = useNavigate();

  const [equipment, setEquipment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    bookingDate: "",
    startTime: "",
    durationHours: "2",
    fieldLocation: "",
    operatorRequired: false,
    additionalNote: "",
  });

  const [booking, setBooking] = useState(null);

  useEffect(() => {
    let active = true;

    const loadEquipment = async () => {
      try {
        const response = await api.get(
          `/equipment/${encodeURIComponent(equipmentId)}`
        );

        const data = response.data?.data ?? response.data;

        if (active) {
          setEquipment(data);
        }
      } catch (error) {
        console.error("Equipment loading error:", error);

        if (active) {
          Swal.fire(
            "Error",
            error.response?.data?.message ||
              "Unable to load equipment details.",
            "error"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadEquipment();

    return () => {
      active = false;
    };
  }, [equipmentId]);

  const handleChange = (event) => {
    const { name, value, checked, type } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.fieldLocation.trim()) {
      Swal.fire("Required", "Enter your field location.", "warning");
      return;
    }

    if (
      (form.bookingDate && !form.startTime) ||
      (!form.bookingDate && form.startTime)
    ) {
      Swal.fire(
        "Incomplete schedule",
        "Select both date and time, or leave both empty.",
        "warning"
      );
      return;
    }

    try {
      setSubmitting(true);

      const payload = {
        equipmentId: Number(equipmentId),
        durationHours: Number(form.durationHours),
        fieldLocation: form.fieldLocation.trim(),
        operatorRequired: form.operatorRequired,
        additionalNote: form.additionalNote.trim(),
      };

      // Date and time are sent only when both are selected.
      if (form.bookingDate && form.startTime) {
        payload.bookingDate = form.bookingDate;
        payload.startTime = form.startTime;
      }

      const result = await createBooking(payload);

      const savedBooking = result?.booking ?? result;

      if (!savedBooking?.id) {
        throw new Error(
          "Booking was created but the server did not return its ID."
        );
      }

      setBooking(savedBooking);

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } catch (error) {
      console.error("Booking creation error:", error);

      Swal.fire(
        "Booking failed",
        error.response?.data?.message ||
          error.message ||
          "Unable to create booking.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="booking-loading">Loading equipment...</div>;
  }

  if (!equipment) {
    return (
      <div className="booking-error">
        <h2>Equipment not found</h2>
        <button onClick={() => navigate(-1)}>Go Back</button>
      </div>
    );
  }

  if (booking) {
    return (
      <main className="booking-page">
        <section className="booking-success">
          <div className="booking-success-icon">✓</div>
          <h1>Booking request created</h1>
          <p>
            Your booking is pending confirmation. Choose a payment
            method below.
          </p>

          <div className="booking-summary">
            <p>
              Booking ID: <strong>#{booking.id}</strong>
            </p>
            <p>
              Equipment: <strong>{equipment.name}</strong>
            </p>
            <p>
              Amount:{" "}
              <strong>
                ₹{Number(
                  booking.totalAmount ?? booking.amount ?? 0
                ).toLocaleString("en-IN")}
              </strong>
            </p>
          </div>

          <PaymentCheckout
            bookingId={booking.id}
            amount={booking.totalAmount ?? booking.amount}
          />

          <button
            className="booking-secondary-button"
            onClick={() => navigate("/bookings")}
          >
            View My Bookings
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="booking-page">
      <section className="booking-card">
        <button
          className="booking-back"
          onClick={() => navigate(-1)}
          type="button"
        >
          ← Back
        </button>

        <h1>Book Equipment</h1>

        <div className="booking-equipment">
          <div>
            <h2>{equipment.name}</h2>
            <p>{equipment.type?.replaceAll("_", " ")}</p>
          </div>

          <strong>
            ₹{equipment.pricePerHour ?? 0}/hour
          </strong>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="booking-form-grid">
            <label>
              Booking date <span>(Optional)</span>
              <input
                type="date"
                name="bookingDate"
                value={form.bookingDate}
                min={new Date().toISOString().slice(0, 10)}
                onChange={handleChange}
              />
            </label>

            <label>
              Start time <span>(Optional)</span>
              <input
                type="time"
                name="startTime"
                value={form.startTime}
                onChange={handleChange}
              />
            </label>

            <label>
              Duration
              <select
                name="durationHours"
                value={form.durationHours}
                onChange={handleChange}
                required
              >
                {[1, 2, 3, 4, 5, 6, 8, 10, 12, 24].map((hours) => (
                  <option key={hours} value={hours}>
                    {hours} {hours === 1 ? "hour" : "hours"}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Field location
              <input
                type="text"
                name="fieldLocation"
                value={form.fieldLocation}
                onChange={handleChange}
                placeholder="Village, area or field address"
                maxLength={255}
                required
              />
            </label>
          </div>

          <label className="booking-checkbox">
            <input
              type="checkbox"
              name="operatorRequired"
              checked={form.operatorRequired}
              onChange={handleChange}
            />
            I require an equipment operator
          </label>

          <label>
            Additional instructions
            <textarea
              name="additionalNote"
              value={form.additionalNote}
              onChange={handleChange}
              rows={4}
              maxLength={1000}
              placeholder="Any additional information..."
            />
          </label>

          <p className="booking-schedule-note">
            If you leave date and time empty, the server will assign
            a default start time.
          </p>

          <button
            className="booking-submit"
            type="submit"
            disabled={submitting}
          >
            {submitting ? "Creating booking..." : "Continue to Payment"}
          </button>
        </form>
      </section>
    </main>
  );
};

export default BookingPage;