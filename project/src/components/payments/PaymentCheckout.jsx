import React, { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import api from "../../services/AuthService";
import "./PaymentCheckout.css";

const PaymentCheckout = ({ bookingId, amount }) => {
  const [method, setMethod] = useState("UPI");
  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const createPayment = async () => {
    try {
      setLoading(true);
      setError("");
      setPayment(null);

      const token = localStorage.getItem("token");

      const response = await api.post(
        `/payments/booking/${bookingId}`,
        { paymentMethod: method },
        {
          headers: token
            ? { Authorization: `Bearer ${token}` }
            : {},
        }
      );

      setPayment(response.data?.data ?? response.data);
    } catch (err) {
      console.error("Payment creation error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to create payment. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="payment-checkout">
      <h2>Select Payment Method</h2>

      <div className="payment-options">
        <button
          type="button"
          className={method === "UPI" ? "selected" : ""}
          onClick={() => {
            setMethod("UPI");
            setPayment(null);
          }}
        >
          <span>📱</span>
          <strong>UPI QR</strong>
          <small>Pay using any UPI app</small>
        </button>

        <button
          type="button"
          className={method === "PAY_AT_SERVICE" ? "selected" : ""}
          onClick={() => {
            setMethod("PAY_AT_SERVICE");
            setPayment(null);
          }}
        >
          <span>💵</span>
          <strong>Cash</strong>
          <small>Pay at service time</small>
        </button>

        <button
          type="button"
          className="payment-disabled"
          disabled
          title="Card payment provider is not configured"
        >
          <span>💳</span>
          <strong>Card</strong>
          <small>Not available yet</small>
        </button>
      </div>

      <div className="payment-amount">
        Amount to pay:{" "}
        <strong>
          ₹{Number(amount || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
        </strong>
      </div>

      {!payment && (
        <button
          type="button"
          className="payment-create-button"
          onClick={createPayment}
          disabled={loading}
        >
          {loading
            ? "Please wait..."
            : method === "UPI"
              ? "Generate UPI QR"
              : "Confirm Cash Payment"}
        </button>
      )}

      {error && <p className="payment-error">{error}</p>}

      {payment && (
        <div className="payment-result">
          <h3>
            {payment.paymentMethod === "UPI"
              ? "Scan to Pay"
              : "Cash Payment Selected"}
          </h3>

          {payment.paymentMethod === "UPI" && payment.upiUri && (
            <>
              <div className="payment-qr">
                <QRCodeSVG
                  value={payment.upiUri}
                  size={220}
                  level="H"
                  includeMargin
                />
              </div>

              <p>
                Scan this QR using your UPI application.
              </p>

              <a
                className="upi-open-link"
                href={payment.upiUri}
              >
                Open UPI App
              </a>
            </>
          )}

          <div className="payment-pending">
            <strong>Payment status: {payment.status || "PENDING"}</strong>
            <p>
              {payment.paymentMethod === "UPI"
                ? "Payment will remain pending until it is verified."
                : "Pay the amount when the equipment service is provided."}
            </p>
          </div>
        </div>
      )}
    </section>
  );
};

export default PaymentCheckout;