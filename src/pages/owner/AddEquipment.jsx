
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";

import api from "../../services/AuthService";
import MediaUploader from "../../components/media/MediaUploader";
import MediaImage from "../../components/media/MediaImage";

import "./AddEquipment.css";

const initialForm = {
  name: "",
  type: "",
  description: "",
  pricePerHour: "",
  operatorAvailable: false,
  village: "",
  district: "",
  state: "",
  pincode: "",
  latitude: "",
  longitude: "",
  available: true,
};

const AddEquipment = () => {
  const navigate = useNavigate();

  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [uploadedMedia, setUploadedMedia] = useState(null);
  const [locationMessage, setLocationMessage] = useState("");

  // Get logged-in owner ID
  const getOwnerId = () => {
    try {
      const user = JSON.parse(localStorage.getItem("user") || "{}");

      return user.id || user.userId || user.user?.id || null;
    } catch (error) {
      console.error("Unable to read owner information:", error);
      return null;
    }
  };

  // Common form handler
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  // Handle successful MediaFile upload
  const handleMediaUpload = (media) => {
    if (!media?.fileUrl) {
      Swal.fire(
        "Upload Error",
        "The server did not return a valid image URL.",
        "error"
      );
      return;
    }

    setUploadedMedia(media);

    Swal.fire({
      icon: "success",
      title: "Image Uploaded",
      text: "Your equipment image has been uploaded successfully.",
      timer: 1500,
      showConfirmButton: false,
    });
  };

  // Remove uploaded image
  const handleRemoveImage = () => {
    setUploadedMedia(null);
  };

  // Reverse geocoding
  const reverseGeocode = async (latitude, longitude) => {
    const url = new URL(
      "https://nominatim.openstreetmap.org/reverse"
    );

    url.search = new URLSearchParams({
      format: "jsonv2",
      lat: latitude,
      lon: longitude,
      addressdetails: "1",
      zoom: "18",
    }).toString();

    const response = await fetch(url.toString(), {
      headers: {
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(
        "Unable to identify your address. Please try again."
      );
    }

    const data = await response.json();

    if (!data?.address) {
      throw new Error("Address details could not be found.");
    }

    const address = data.address;

    return {
      village:
        address.village ||
        address.town ||
        address.city ||
        address.municipality ||
        address.hamlet ||
        address.suburb ||
        address.neighbourhood ||
        "",
      district:
        address.state_district ||
        address.district ||
        address.county ||
        "",
      state: address.state || "",
      pincode: address.postcode || "",
    };
  };

  // Detect current location
  const handleCurrentLocation = () => {
    if (!navigator.geolocation) {
      Swal.fire(
        "Unavailable",
        "GPS is not supported by this browser.",
        "warning"
      );
      return;
    }

    setLocationLoading(true);
    setLocationMessage("Detecting your location...");

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const latitude = position.coords.latitude;
          const longitude = position.coords.longitude;

          setLocationMessage(
            "Finding village, district and PIN code..."
          );

          const address = await reverseGeocode(
            latitude,
            longitude
          );

          setForm((prev) => ({
            ...prev,
            village: address.village || prev.village,
            district: address.district || prev.district,
            state: address.state || prev.state,
            pincode: address.pincode || prev.pincode,
            latitude: String(latitude),
            longitude: String(longitude),
          }));

          setLocationMessage(
            "Location detected successfully!"
          );

          await Swal.fire({
            icon: "success",
            title: "Location Detected!",
            text:
              "Location details have been filled automatically. Please verify them before submitting.",
            confirmButtonColor: "#198754",
          });
        } catch (error) {
          console.error("Reverse geocoding error:", error);

          setForm((prev) => ({
            ...prev,
            latitude: String(position.coords.latitude),
            longitude: String(position.coords.longitude),
          }));

          setLocationMessage(
            "Coordinates detected, but address lookup failed."
          );

          Swal.fire({
            icon: "warning",
            title: "Address Lookup Failed",
            text:
              error.message ||
              "Please enter your address manually.",
          });
        } finally {
          setLocationLoading(false);
        }
      },
      (error) => {
        setLocationLoading(false);
        setLocationMessage("");

        let message =
          "Unable to get your current location.";

        if (error.code === error.PERMISSION_DENIED) {
          message =
            "Location permission was denied. Please allow location access.";
        } else if (
          error.code === error.POSITION_UNAVAILABLE
        ) {
          message = "Your current location is unavailable.";
        } else if (error.code === error.TIMEOUT) {
          message =
            "Location request timed out. Please try again.";
        }

        Swal.fire("Location Error", message, "error");
      },
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0,
      }
    );
  };

  // Submit equipment
  const handleSubmit = async (e) => {
    e.preventDefault();

    // 1. Validate equipment name
    if (!form.name.trim()) {
      Swal.fire(
        "Required",
        "Please enter equipment name.",
        "warning"
      );
      return;
    }

    // 2. Validate equipment type
    if (!form.type.trim()) {
      Swal.fire(
        "Required",
        "Please select equipment type.",
        "warning"
      );
      return;
    }

    // 3. Validate hourly price
    if (
      !form.pricePerHour ||
      Number(form.pricePerHour) <= 0
    ) {
      Swal.fire(
        "Invalid Price",
        "Enter a valid hourly price.",
        "warning"
      );
      return;
    }

    // 4. Validate location
    if (!form.village.trim()) {
      Swal.fire(
        "Required",
        "Please enter village/location.",
        "warning"
      );
      return;
    }

    // 5. Validate owner
    const ownerId = getOwnerId();

    if (!ownerId) {
      Swal.fire(
        "Login Required",
        "Owner information not found. Please login again.",
        "warning"
      );
      return;
    }

    // 6. Validate uploaded MediaFile
    if (!uploadedMedia?.fileUrl) {
      Swal.fire(
        "Image Required",
        "Please upload an equipment image.",
        "warning"
      );
      return;
    }

    try {
      setLoading(true);

      // 7. Create multipart FormData
      const payload = new FormData();

      payload.append("name", form.name.trim());
      payload.append(
        "type",
        form.type.trim().toUpperCase()
      );
      payload.append(
        "description",
        form.description.trim()
      );
      payload.append(
        "pricePerHour",
        String(Number(form.pricePerHour))
      );
      payload.append(
        "operatorAvailable",
        String(form.operatorAvailable)
      );
      payload.append("village", form.village.trim());
      payload.append("district", form.district.trim());
      payload.append("state", form.state.trim());
      payload.append("pincode", form.pincode.trim());
      payload.append("latitude", form.latitude || "");
      payload.append("longitude", form.longitude || "");
      payload.append("ownerId", String(Number(ownerId)));
      payload.append("available", String(form.available));

      // 8. Send MediaFile URL instead of the original file
      payload.append("imageUrl", uploadedMedia.fileUrl);

      // Debug FormData
      console.log(
        "========== EQUIPMENT FORMDATA =========="
      );

      for (const [key, value] of payload.entries()) {
        console.log(key, value);
      }

      console.log(
        "Uploaded MediaFile:",
        uploadedMedia
      );

      console.log(
        "========================================"
      );

      // 9. Submit equipment
      // Do not manually set Content-Type.
      // Axios must generate the multipart boundary.
      const response = await api.post(
        "/equipment",
        payload
      );

      // 10. Success
      await Swal.fire({
        icon: "success",
        title: "Equipment Added!",
        text:
          response.data?.message ||
          "Your equipment has been successfully listed.",
        confirmButtonColor: "#198754",
      });

      // 11. Reset form
      setForm({ ...initialForm });
      setUploadedMedia(null);
      setLocationMessage("");

      // 12. Navigate
      navigate("/owner/equipment");
    } catch (error) {
      console.error("Add equipment error:", error);
      console.error(
        "Backend response:",
        error.response?.data
      );
      console.error(
        "HTTP status:",
        error.response?.status
      );

      Swal.fire({
        icon: "error",
        title: "Unable to Add Equipment",
        text:
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          "Something went wrong. Please try again.",
        confirmButtonColor: "#d33",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="add-equipment-page">
      {/* Header */}
      <div className="add-equipment-header">
        <div>
          <span className="add-equipment-eyebrow">
            OWNER DASHBOARD
          </span>

          <h1>🚜 Add Equipment</h1>

          <p>
            List your agricultural equipment for nearby
            farmers.
          </p>
        </div>

        <button
          type="button"
          className="back-equipment-btn"
          onClick={() => navigate("/owner/equipment")}
        >
          ← My Equipment
        </button>
      </div>

      <form
        className="add-equipment-form"
        onSubmit={handleSubmit}
      >
        {/* Equipment Details */}
        <div className="equipment-form-section">
          <h2>Equipment Details</h2>

          <p>
            Enter the basic information about your equipment.
          </p>

          <div className="equipment-form-grid">
            <div className="equipment-field">
              <label htmlFor="equipment-name">
                Equipment Name{" "}
                <span className="required-star">*</span>
              </label>

              <input
                id="equipment-name"
                type="text"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="e.g. Mahindra 575 DI Tractor"
                required
              />
            </div>

            <div className="equipment-field">
              <label htmlFor="equipment-type">
                Equipment Type{" "}
                <span className="required-star">*</span>
              </label>

              <select
                id="equipment-type"
                name="type"
                value={form.type}
                onChange={handleChange}
                required
              >
                <option value="">
                  -- Select Equipment Type --
                </option>
                <option value="TRACTOR">Tractor</option>
                <option value="ROTAVATOR">Rotavator</option>
                <option value="CULTIVATOR">Cultivator</option>
                <option value="HARVESTER">Harvester</option>
                <option value="THRESHER">Thresher</option>
                <option value="SEED_DRILL">Seed Drill</option>
                <option value="PLOUGH">Plough</option>
                <option value="SPRAYER">Sprayer</option>
                <option value="WATER_PUMP">Water Pump</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <div className="equipment-field">
              <label htmlFor="pricePerHour">
                Price Per Hour (₹){" "}
                <span className="required-star">*</span>
              </label>

              <input
                id="pricePerHour"
                type="number"
                name="pricePerHour"
                value={form.pricePerHour}
                onChange={handleChange}
                placeholder="e.g. 800"
                min="1"
                step="0.01"
                required
              />
            </div>

            <div className="equipment-field">
              <label>Operator Availability</label>

              <label className="equipment-checkbox">
                <input
                  type="checkbox"
                  name="operatorAvailable"
                  checked={form.operatorAvailable}
                  onChange={handleChange}
                />

                <span>
                  Operator available with equipment
                </span>
              </label>
            </div>
          </div>

          <div className="equipment-field equipment-description-field">
            <label htmlFor="description">
              Description
            </label>

            <textarea
              id="description"
              name="description"
              value={form.description}
              onChange={handleChange}
              placeholder="Enter equipment details, condition, features, etc."
              rows="4"
            />
          </div>
        </div>

        {/* Equipment Image - MediaFile API */}
        <div className="equipment-form-section">
          <h2>Equipment Image</h2>

          <p>
            Upload an equipment photo. The image will be
            stored using the MediaFile service.
          </p>

          {!uploadedMedia ? (
            <div className="equipment-field">
              <label>
                Select Equipment Image{" "}
                <span className="required-star">*</span>
              </label>

              <MediaUploader
                category="EQUIPMENT"
                maxSizeMB={5}
                onUpload={handleMediaUpload}
              />

              <small>
                Select an image file. Maximum file size: 5 MB.
              </small>
            </div>
          ) : (
            <div className="equipment-image-preview">
              <MediaImage
                media={uploadedMedia}
                alt="Uploaded equipment"
              />

              <p>
                <strong>Image uploaded successfully.</strong>
              </p>

              <button
                type="button"
                className="cancel-equipment-btn"
                onClick={handleRemoveImage}
                disabled={loading}
              >
                Remove Image
              </button>
            </div>
          )}
        </div>

        {/* Equipment Location */}
        <div className="equipment-form-section">
          <h2>Equipment Location</h2>

          <p>
            Detect your current location to automatically
            fill your address and GPS coordinates.
          </p>

          <button
            type="button"
            className="current-location-btn"
            onClick={handleCurrentLocation}
            disabled={locationLoading}
          >
            📍
            {locationLoading
              ? " Detecting Location..."
              : " Detect & Fill Location"}
          </button>

          {locationMessage && (
            <p
              className="location-status-message"
              role="status"
            >
              {locationMessage}
            </p>
          )}

          <div className="equipment-form-grid">
            <div className="equipment-field">
              <label htmlFor="village">
                Village / Location{" "}
                <span className="required-star">*</span>
              </label>

              <input
                id="village"
                type="text"
                name="village"
                value={form.village}
                onChange={handleChange}
                placeholder="Village / Town"
                required
              />
            </div>

            <div className="equipment-field">
              <label htmlFor="district">District</label>

              <input
                id="district"
                type="text"
                name="district"
                value={form.district}
                onChange={handleChange}
                placeholder="District"
              />
            </div>

            <div className="equipment-field">
              <label htmlFor="state">State</label>

              <input
                id="state"
                type="text"
                name="state"
                value={form.state}
                onChange={handleChange}
                placeholder="State"
              />
            </div>

            <div className="equipment-field">
              <label htmlFor="pincode">Pincode</label>

              <input
                id="pincode"
                type="text"
                name="pincode"
                value={form.pincode}
                onChange={handleChange}
                placeholder="6-digit pincode"
                maxLength="6"
                pattern="[0-9]{6}"
              />
            </div>
          </div>

          <div className="equipment-form-grid coordinates-grid">
            <div className="equipment-field">
              <label htmlFor="latitude">Latitude</label>

              <input
                id="latitude"
                type="number"
                step="any"
                name="latitude"
                value={form.latitude}
                onChange={handleChange}
                placeholder="Latitude"
              />
            </div>

            <div className="equipment-field">
              <label htmlFor="longitude">Longitude</label>

              <input
                id="longitude"
                type="number"
                step="any"
                name="longitude"
                value={form.longitude}
                onChange={handleChange}
                placeholder="Longitude"
              />
            </div>
          </div>
        </div>

        {/* Listing Status */}
        <div className="equipment-form-section">
          <h2>Listing Status</h2>

          <label className="equipment-checkbox">
            <input
              type="checkbox"
              name="available"
              checked={form.available}
              onChange={handleChange}
            />

            <span>
              Make this equipment available for booking
            </span>
          </label>
        </div>

        {/* Form Actions */}
        <div className="equipment-form-actions">
          <button
            type="button"
            className="cancel-equipment-btn"
            onClick={() => navigate("/owner/equipment")}
            disabled={loading}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="save-equipment-btn"
            disabled={loading || locationLoading}
          >
            {loading
              ? "Adding Equipment..."
              : "➕ Add Equipment"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddEquipment;
