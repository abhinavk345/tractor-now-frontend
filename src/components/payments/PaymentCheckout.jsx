
import React, { useEffect, useRef, useState } from "react";
import api from "../../services/AuthService";
import "./PaymentCheckout.css";

const PaymentCheckout = ({ bookingId, amount }) => {
  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const pollingRef = useRef(null);

  const token = localStorage.getItem("token");

  const getPaymentStatus = async () => {
    if (!bookingId || !token) return;

    try {
      const response = await api.get(
        `/payments/mock/booking/${bookingId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = response.data?.data ?? response.data;
      setPayment(data);
    } catch (err) {
      // A payment may not exist before the farmer creates it.
      if (err.response?.status !== 404) {
        console.error("Payment status error:", err);
      }
    }
  };

  const createPayment = async () => {
    if (creating || !bookingId) return;

    if (!token) {
      setError("Your session has expired. Please log in again.");
      return;
    }

    try {
      setCreating(true);
      setError("");
      setSuccess("");

      const response = await api.post(
        `/payments/booking/${bookingId}`,
        {
          paymentMethod: "UPI",
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = response.data?.data ?? response.data;
      setPayment(data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        "Unable to create test payment."
      );
    } finally {
      setCreating(false);
    }
  };

  const simulatePayment = async () => {
    if (!payment?.id || loading) return;

    const confirmed = window.confirm(
      "This is a LOCAL TEST SIMULATION. No money will be transferred. " +
      "Do you want to mark this test payment as successful?"
    );

    if (!confirmed) return;

    try {
      setLoading(true);
      setError("");
      setSuccess("");

      //const response = await api.post( `/payments/${payment.id}/simulate-success`, {},
        const response = await api.post( `/payments/mock/${payment.id}/simulate-success`, {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = response.data?.data ?? response.data;
      setPayment(data);

      if (data.status === "SUCCESS") {
        setSuccess(
          "Test payment completed. No real payment was made."
        );
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        "Unable to complete test payment."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getPaymentStatus();

    pollingRef.current = window.setInterval(() => {
      getPaymentStatus();
    }, 5000);

    return () => {
      if (pollingRef.current) {
        window.clearInterval(pollingRef.current);
      }
    };
    // The booking ID identifies the payment being monitored.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId]);

  const isSuccess = payment?.status === "SUCCESS";

  return (
    <section className="payment-checkout">
      <div className="mock-payment-header">
        <div>
          <h2>Payment Test</h2>
          <p>Local development simulation only</p>
        </div>

        <span className="mock-test-badge">
          TEST MODE
        </span>
      </div>

      <div className="payment-amount">
        <span>Booking amount</span>

        <strong>
          ₹
          {Number(amount || payment?.amount || 0).toLocaleString(
            "en-IN",
            {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }
          )}
        </strong>
      </div>

      {!payment && (
        <button
          type="button"
          className="payment-create-button"
          onClick={createPayment}
          disabled={creating || !bookingId}
        >
          {creating ? "Creating..." : "Create Test Payment"}
        </button>
      )}

      {payment && (
        <div className="mock-payment-details">
          <div className="mock-payment-row">
            <span>Payment ID</span>
            <strong>{payment.id}</strong>
          </div>

          <div className="mock-payment-row">
            <span>Booking ID</span>
            <strong>{payment.bookingId || bookingId}</strong>
          </div>

          <div className="mock-payment-row">
            <span>Method</span>
            <strong>{payment.paymentMethod}</strong>
          </div>

          <div className="mock-payment-row">
            <span>Status</span>

            <strong
              className={
                isSuccess
                  ? "mock-status-success"
                  : "mock-status-pending"
              }
            >
              {payment.status || "PENDING"}
            </strong>
          </div>

          {payment.transactionId && (
            <div className="mock-payment-row">
              <span>Test reference</span>
              <strong>{payment.transactionId}</strong>
            </div>
          )}

          {!isSuccess && (
            <button
              type="button"
              className="payment-create-button"
              onClick={simulatePayment}
              disabled={loading}
            >
              {loading
                ? "Processing test..."
                : "Simulate Test Payment"}
            </button>
          )}

          {isSuccess && (
            <div className="mock-success-message">
              <strong>Test payment successful</strong>
              <p>
                This status was generated by the local simulator.
                No money was transferred.
              </p>
            </div>
          )}
        </div>
      )}

      {error && (
        <p className="payment-error" role="alert">
          {error}
        </p>
      )}

      {success && (
        <p className="payment-success" role="status">
          {success}
        </p>
      )}

      <p className="mock-payment-warning">
        Development only: this screen does not accept or verify
        real payments.
      </p>
    </section>
  );
};

export default PaymentCheckout;
