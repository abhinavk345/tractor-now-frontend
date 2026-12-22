
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { registerEquipmentOwner } from "../services/AuthService";

import "./Register.css";
import { useLanguage } from "../context/LanguageContext";

const OwnerRegister = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    ownerName: "",
    mobile: "",
    email: "",
    password: "",
    confirmPassword: "",
    village: "",
    district: "",
    state: "",
    pincode: "",
    latitude: "",
    longitude: "",
    ownerType: "INDIVIDUAL",
  });

  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);

  // HANDLE INPUT CHANGES
  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // GET CURRENT LOCATION AND ADDRESS
  const handleCurrentLocation = () => {
    if (!navigator.geolocation) {
      Swal.fire({
        icon: "error",
        title: "Location Not Supported",
        text: "Your browser does not support location services.",
      });
      return;
    }

    if (!window.isSecureContext) {
      Swal.fire({
        icon: "warning",
        title: "Secure Connection Required",
        text: "Location access requires HTTPS or localhost.",
      });
      return;
    }

    setLocationLoading(true);

    Swal.fire({
      title: "Fetching Location...",
      text: "Please allow location access in your browser.",
      allowOutsideClick: false,
      allowEscapeKey: false,
      didOpen: () => {
        Swal.showLoading();
      },
    });

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;

        // Save GPS coordinates
        setForm((previous) => ({
          ...previous,
          latitude: String(lat),
          longitude: String(lon),
        }));

        try {
          const url = new URL(
            "https://nominatim.openstreetmap.org/reverse"
          );

          url.search = new URLSearchParams({
            lat: String(lat),
            lon: String(lon),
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
            address.city ||
            address.suburb ||
            address.neighbourhood ||
            "";

          const district =
            address.state_district ||
            address.county ||
            address.district ||
            "";

          const state = address.state || "";

          const pincode = address.postcode
            ? address.postcode.replace(/\D/g, "").slice(0, 6)
            : "";

          // Automatically fill address fields
          setForm((previous) => ({
            ...previous,
            latitude: String(lat),
            longitude: String(lon),
            village: village || previous.village,
            district: district || previous.district,
            state: state || previous.state,
            pincode: pincode || previous.pincode,
          }));

          await Swal.fire({
            icon: "success",
            title: "Location Detected!",
            text: "Your current location and address have been updated.",
            confirmButtonColor: "#2e7d32",
          });
        } catch (error) {
          console.error("Reverse geocoding error:", error);

          await Swal.fire({
            icon: "warning",
            title: "Coordinates Captured",
            text: "Your GPS coordinates were captured, but the address could not be fetched. Please enter your address manually.",
          });
        } finally {
          setLocationLoading(false);
        }
      },

      async (error) => {
        console.error("Geolocation error:", error);

        let message = "Unable to fetch your current location.";

        switch (error.code) {
          case 1:
            message =
              "Please allow location permission in your browser settings.";
            break;

          case 2:
            message = "Your current location is unavailable.";
            break;

          case 3:
            message =
              "Location request timed out. Please try again.";
            break;

          default:
            message = "Unable to fetch your current location.";
        }

        setLocationLoading(false);

        await Swal.fire({
          icon: "error",
          title: "Location Error",
          text: message,
          confirmButtonColor: "#d33",
        });
      },

      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  };

  // HANDLE OWNER REGISTRATION
  const handleSubmit = async (e) => {
  e.preventDefault();

  // Validate mobile
  if (!/^[6-9][0-9]{9}$/.test(form.mobile)) {
    Swal.fire({
      icon: "warning",
      title: "Invalid Mobile Number",
      text: "Please enter a valid 10-digit mobile number.",
    });
    return;
  }

  // Validate pincode
  if (!/^[0-9]{6}$/.test(form.pincode)) {
    Swal.fire({
      icon: "warning",
      title: "Invalid Pincode",
      text: "Please enter a valid 6-digit pincode.",
    });
    return;
  }

  // Validate password
  if (form.password !== form.confirmPassword) {
    Swal.fire({
      icon: "warning",
      title: "Password Mismatch",
      text: t("validation.passwordMismatch"),
    });
    return;
  }

  if (form.password.length < 8) {
    Swal.fire({
      icon: "warning",
      title: "Weak Password",
      text: "Password must contain at least 8 characters.",
    });
    return;
  }

  if (!termsAccepted) {
    Swal.fire({
      icon: "warning",
      title: "Terms Required",
      text: t("validation.acceptTerms"),
    });
    return;
  }

  try {
    setLoading(true);

    // Match the backend RegisterRequest fields.
    const ownerData = {
      fullName: form.ownerName,
      mobile: form.mobile,
      email: form.email,
      password: form.password,
      confirmPassword: form.confirmPassword,
      village: form.village,
      district: form.district,
      state: form.state,
      pincode: form.pincode,
      latitude: form.latitude
        ? Number(form.latitude)
        : null,
      longitude: form.longitude
        ? Number(form.longitude)
        : null,
      termsAccepted: true,
    };

    console.log("Sending owner registration request...");

    // Actual backend API call
    const response = await registerEquipmentOwner(ownerData);

    console.log("Owner registration API response:", response);

    // Show success ONLY after successful API response
    await Swal.fire({
      icon: "success",
      title: "Registration Successful!",
      text:
        response.message ||
        "Equipment owner registration successful.",
      confirmButtonText: "Go to Login",
      confirmButtonColor: "#2e7d32",
      allowOutsideClick: false,
    });

    navigate("/login");

  } catch (error) {
    console.error("Owner registration failed:", error);

    Swal.fire({
      icon: "error",
      title: "Registration Failed!",
      text:
        error.message ||
        "Unable to register equipment owner. Please try again.",
      confirmButtonColor: "#d33",
    });

  } finally {
    setLoading(false);
  }
};


  return (
    <div className="register-page">
      <div className="register-container">

        {/* HEADER */}
        <div className="register-brand">
          <div className="register-logo owner-logo">
            🚜
          </div>

          <h1>{t("app.name")}</h1>

          <p>{t("auth.registerAsOwner")}</p>
        </div>

        {/* REGISTRATION CARD */}
        <div className="register-card">

          <div className="register-heading">
            <h2>{t("register.ownerTitle")}</h2>

            <p>{t("register.ownerDescription")}</p>
          </div>

          <form onSubmit={handleSubmit}>

            {/* OWNER INFORMATION */}
            <div className="section-title">
              {t("register.ownerInformation")}
            </div>

            <div className="form-group">
              <label htmlFor="ownerName">
                {t("auth.ownerName")} *
              </label>

              <input
                id="ownerName"
                type="text"
                name="ownerName"
                value={form.ownerName}
                onChange={handleChange}
                placeholder={t("auth.ownerName")}
                autoComplete="name"
                required
              />
            </div>

            {/* OWNER TYPE */}
            <div className="form-group">
              <label>{t("register.ownerType")} *</label>

              <div className="owner-type-container">

                <label
                  className={`owner-type ${
                    form.ownerType === "INDIVIDUAL"
                      ? "selected"
                      : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="ownerType"
                    value="INDIVIDUAL"
                    checked={form.ownerType === "INDIVIDUAL"}
                    onChange={handleChange}
                  />

                  <span>
                    👤 {t("register.individualOwner")}
                  </span>
                </label>

                <label
                  className={`owner-type ${
                    form.ownerType === "BUSINESS"
                      ? "selected"
                      : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="ownerType"
                    value="BUSINESS"
                    checked={form.ownerType === "BUSINESS"}
                    onChange={handleChange}
                  />

                  <span>
                    🏢 {t("register.equipmentBusiness")}
                  </span>
                </label>

              </div>
            </div>

            {/* CONTACT DETAILS */}
            <div className="form-row">

              <div className="form-group">
                <label htmlFor="mobile">
                  {t("auth.mobile")} *
                </label>

                <input
                  id="mobile"
                  type="tel"
                  name="mobile"
                  value={form.mobile}
                  onChange={(e) => {
                    const value = e.target.value
                      .replace(/\D/g, "")
                      .slice(0, 10);

                    setForm((previous) => ({
                      ...previous,
                      mobile: value,
                    }));
                  }}
                  placeholder="9876543210"
                  maxLength={10}
                  pattern="[0-9]{10}"
                  inputMode="numeric"
                  autoComplete="tel"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="email">
                  {t("auth.email")}
                </label>

                <input
                  id="email"
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="example@email.com"
                  autoComplete="email"
                />
              </div>

            </div>

            {/* PASSWORD */}
            <div className="form-row">

              <div className="form-group">
                <label htmlFor="password">
                  {t("auth.password")} *
                </label>

                <input
                  id="password"
                  type="password"
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Enter password"
                  minLength={6}
                  autoComplete="new-password"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="confirmPassword">
                  {t("auth.confirmPassword")} *
                </label>

                <input
                  id="confirmPassword"
                  type="password"
                  name="confirmPassword"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  placeholder="Confirm password"
                  minLength={6}
                  autoComplete="new-password"
                  required
                />
              </div>

            </div>

            {/* EQUIPMENT LOCATION */}
            <div className="section-title location-title">
              📍 {t("register.equipmentLocation")}
            </div>

            <div className="form-row">

              <div className="form-group">
                <label htmlFor="village">
                  {t("location.village")} *
                </label>

                <input
                  id="village"
                  type="text"
                  name="village"
                  value={form.village}
                  onChange={handleChange}
                  placeholder={t("location.village")}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="district">
                  {t("location.district")} *
                </label>

                <input
                  id="district"
                  type="text"
                  name="district"
                  value={form.district}
                  onChange={handleChange}
                  placeholder={t("location.district")}
                  required
                />
              </div>

            </div>

            <div className="form-row">

              <div className="form-group">
                <label htmlFor="state">
                  {t("location.state")} *
                </label>

                <input
                  id="state"
                  type="text"
                  name="state"
                  value={form.state}
                  onChange={handleChange}
                  placeholder={t("location.state")}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="pincode">
                  {t("location.pincode")} *
                </label>

                <input
                  id="pincode"
                  type="text"
                  name="pincode"
                  value={form.pincode}
                  onChange={(e) => {
                    const value = e.target.value
                      .replace(/\D/g, "")
                      .slice(0, 6);

                    setForm((previous) => ({
                      ...previous,
                      pincode: value,
                    }));
                  }}
                  placeholder="000000"
                  maxLength={6}
                  pattern="[0-9]{6}"
                  inputMode="numeric"
                  required
                />
              </div>

            </div>

            {/* CURRENT LOCATION BUTTON */}
            <button
              type="button"
              onClick={handleCurrentLocation}
              disabled={locationLoading || loading}
              className="current-location-button"
            >
              {locationLoading
                ? "Detecting Location..."
                : `📍 ${t("register.useCurrentLocation")}`}
            </button>

            {/* COORDINATES STATUS */}
            {form.latitude && form.longitude && (
              <p className="location-success">
                <span>✓</span> GPS coordinates captured successfully.
              </p>
            )}

            {/* TERMS AND CONDITIONS */}
            <div className="terms-container">
              <input
                type="checkbox"
                id="ownerTerms"
                checked={termsAccepted}
                onChange={(e) =>
                  setTermsAccepted(e.target.checked)
                }
                required
              />

              <label htmlFor="ownerTerms">
                {t("auth.acceptTerms")}
              </label>
            </div>

            {/* SUBMIT */}
            <button
              type="submit"
              className="register-button"
              disabled={loading || locationLoading}
            >
              {loading
                ? t("register.creatingAccount")
                : t("register.createOwnerAccount")}
            </button>

          </form>

          {/* LOGIN LINK */}
          <div className="already-account">
            <span>{t("auth.alreadyHaveAccount")}</span>

            <Link to="/login">
              {t("auth.login")}
            </Link>
          </div>

        </div>

        {/* FOOTER */}
        <div className="register-footer">
          © {new Date().getFullYear()} {t("app.name")}
          <span> • </span>
          {t("register.ownerFooter")}
        </div>

      </div>
    </div>
  );
};

export default OwnerRegister;
