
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
    if (loading) return;

    try {
      setLoading(true);
      setError("");
      setPayment(null);

      // Validate booking ID
      if (!bookingId || !Number.isInteger(Number(bookingId))) {
        setError("Invalid booking ID. Please refresh and try again.");
        return;
      }

      // Get access token
      const token = localStorage.getItem("token");

      if (!token) {
        setError("Your session has expired. Please login again.");
        return;
      }

      // Decode JWT payload for debugging only.
      // Never log or share the actual token.
      let tokenPayload = null;

      try {
        const payload = token.split(".")[1];
        tokenPayload = JSON.parse(
          atob(payload.replace(/-/g, "+").replace(/_/g, "/"))
        );
      } catch {
        setError("Invalid login session. Please login again.");
        return;
      }

      // Check token expiration
      if (
        tokenPayload.exp &&
        tokenPayload.exp * 1000 <= Date.now()
      ) {
        setError("Your session has expired. Please login again.");
        return;
      }

      console.log("Creating payment:", {
        bookingId,
        paymentMethod: method,
        userId: tokenPayload.sub,
        role: tokenPayload.role,
        tokenType: tokenPayload.tokenType,
      });

      const response = await api.post(
        `/payments/booking/${bookingId}`,
        {
          paymentMethod: method,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const responseData = response.data;

      // Supports both wrapped and unwrapped API responses.
      const paymentData =
        responseData?.data ??
        responseData?.payment ??
        responseData;

      if (!paymentData || !paymentData.paymentMethod) {
        console.error("Unexpected payment response:", responseData);
        setError("Payment was created, but the server returned an unexpected response.");
        return;
      }

      setPayment(paymentData);

      console.log("Payment created successfully:", {
        paymentId: paymentData.id,
        paymentMethod: paymentData.paymentMethod,
        status: paymentData.status,
      });

    } catch (err) {
      const status = err.response?.status;
      const serverMessage =
        err.response?.data?.message ||
        err.response?.data?.error;

      console.error("Payment creation error:", {
        status,
        message: serverMessage,
        response: err.response?.data,
        bookingId,
        paymentMethod: method,
      });

      if (status === 401) {
        setError("Your session is invalid or expired. Please login again.");
      } else if (status === 403) {
        setError(
          serverMessage ||
          "Access denied. Check your account role and booking ownership."
        );
      } else if (status === 404) {
        setError("Booking or payment endpoint not found.");
      } else if (status === 400) {
        setError(serverMessage || "Invalid payment request.");
      } else if (!err.response) {
        setError("Unable to connect to the server. Check your connection.");
      } else {
        setError(serverMessage || "Unable to create payment. Please try again.");
      }

    } finally {
      setLoading(false);
    }
  };

  const selectMethod = (selectedMethod) => {
    if (loading) return;

    setMethod(selectedMethod);
    setPayment(null);
    setError("");
  };

  return (
    <section className="payment-checkout">
      <h2>Select Payment Method</h2>

      <div className="payment-options">
        <button
          type="button"
          className={method === "UPI" ? "selected" : ""}
          onClick={() => selectMethod("UPI")}
          disabled={loading}
        >
          <span>📱</span>
          <strong>UPI QR</strong>
          <small>Pay using any UPI app</small>
        </button>

        <button
          type="button"
          className={
            method === "PAY_AT_SERVICE" ? "selected" : ""
          }
          onClick={() => selectMethod("PAY_AT_SERVICE")}
          disabled={loading}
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
          ₹
          {Number(amount || 0).toLocaleString("en-IN", {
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
          disabled={loading || !bookingId}
        >
          {loading
            ? "Please wait..."
            : method === "UPI"
              ? "Generate UPI QR"
              : "Confirm Cash Payment"}
        </button>
      )}

      {error && (
        <div className="payment-error" role="alert">
          {error}
        </div>
      )}

      {payment && (
        <div className="payment-result">
          <h3>
            {payment.paymentMethod === "UPI"
              ? "Scan to Pay"
              : "Cash Payment Selected"}
          </h3>

          {payment.paymentMethod === "UPI" && (
            <>
              {payment.upiUri ? (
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
              ) : (
                <p className="payment-error">
                  Payment was created, but the UPI QR information
                  was not returned by the server.
                </p>
              )}
            </>
          )}

          <div className="payment-pending">
            <strong>
              Payment status: {payment.status || "PENDING"}
            </strong>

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
