import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import api from "../../services/AuthService";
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
  imageUrl: "",
  available: true,
};

const AddEquipment = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const previewUrlRef = useRef("");

  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [imagePreview, setImagePreview] = useState("");
  const [selectedImage, setSelectedImage] = useState(null);
  const [imageMode, setImageMode] = useState("upload");
  const [locationMessage, setLocationMessage] = useState("");

  // Clean up temporary image preview URL.
  const clearUploadedImage = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = "";
    }

    setSelectedImage(null);
  };

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  // Image selection

  const handleImageSelect = (e) => {
  const file = e.target.files?.[0];

  if (!file) {
    console.log("No file selected");
    return;
  }

  console.log("Selected image:", {
    name: file.name,
    size: file.size,
    type: file.type,
    isFile: file instanceof File
  });

  if (!file.type.startsWith("image/")) {
    Swal.fire("Invalid Image", "Please select an image file.", "warning");
    e.target.value = "";
    return;
  }

  if (file.size === 0) {
    Swal.fire("Empty File", "The selected image is empty.", "warning");
    e.target.value = "";
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    Swal.fire("Image Too Large", "Maximum image size is 5 MB.", "warning");
    e.target.value = "";
    return;
  }

  setSelectedImage(file);
  setImagePreview(URL.createObjectURL(file));

  setForm((prev) => ({
    ...prev,
    imageUrl: ""
  }));
};
  // Common form handler
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));

    if (name === "imageUrl") {
      setImagePreview(value);
    }
  };

  const handleImageModeChange = (mode) => {
    clearUploadedImage();
    setImagePreview("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    if (mode === "upload") {
      setForm((prev) => ({ ...prev, imageUrl: "" }));
    }

    setImageMode(mode);
  };

  const getOwnerId = () => {
    try {
      const user = JSON.parse(localStorage.getItem("user") || "{}");
      return user.id || user.userId || user.user?.id || null;
    } catch {
      return null;
    }
  };

  // Reverse geocoding
  const reverseGeocode = async (latitude, longitude) => {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");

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
      throw new Error("Unable to identify your address. Please try again.");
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
        address.state_district || address.district || address.county || "",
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
        "warning",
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

          setLocationMessage("Finding village, district and PIN code...");

          const address = await reverseGeocode(latitude, longitude);

          setForm((prev) => ({
            ...prev,
            village: address.village || prev.village,
            district: address.district || prev.district,
            state: address.state || prev.state,
            pincode: address.pincode || prev.pincode,
            latitude: String(latitude),
            longitude: String(longitude),
          }));

          setLocationMessage("Location detected successfully!");

          await Swal.fire({
            icon: "success",
            title: "Location Detected!",
            text: "Location details have been filled automatically. Please verify them before submitting.",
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
            "Coordinates detected, but address lookup failed.",
          );

          Swal.fire({
            icon: "warning",
            title: "Address Lookup Failed",
            text: error.message || "Please enter your address manually.",
          });
        } finally {
          setLocationLoading(false);
        }
      },
      (error) => {
        setLocationLoading(false);
        setLocationMessage("");

        let message = "Unable to get your current location.";

        if (error.code === error.PERMISSION_DENIED) {
          message =
            "Location permission was denied. Please allow location access.";
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          message = "Your current location is unavailable.";
        } else if (error.code === error.TIMEOUT) {
          message = "Location request timed out. Please try again.";
        }

        Swal.fire("Location Error", message, "error");
      },
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0,
      },
    );
  };

  // Submit equipment
 
const handleSubmit = async (e) => {
  e.preventDefault();

  // 1. Validate equipment name
  if (!form.name.trim()) {
    Swal.fire("Required", "Please enter equipment name.", "warning");
    return;
  }

  // 2. Validate equipment type
  if (!form.type.trim()) {
    Swal.fire("Required", "Please select equipment type.", "warning");
    return;
  }

  // 3. Validate hourly price
  if (!form.pricePerHour || Number(form.pricePerHour) <= 0) {
    Swal.fire("Invalid Price", "Enter a valid hourly price.", "warning");
    return;
  }

  // 4. Validate location
  if (!form.village.trim()) {
    Swal.fire("Required", "Please enter village/location.", "warning");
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

  // 6. Validate image when upload mode is selected
  if (imageMode === "upload") {
    if (!selectedImage) {
      Swal.fire(
        "Image Required",
        "Please choose an equipment image.",
        "warning"
      );
      return;
    }

    if (!(selectedImage instanceof File)) {
      Swal.fire(
        "Invalid Image",
        "Selected image is not a valid File object.",
        "warning"
      );
      return;
    }

    if (selectedImage.size === 0) {
      Swal.fire(
        "Empty Image",
        "Selected image has zero bytes. Please choose another image.",
        "warning"
      );
      return;
    }

    if (selectedImage.size > 5 * 1024 * 1024) {
      Swal.fire(
        "Image Too Large",
        "Image size must not exceed 5 MB.",
        "warning"
      );
      return;
    }

    if (!selectedImage.type.startsWith("image/")) {
      Swal.fire(
        "Invalid Image",
        "Please select a valid image format.",
        "warning"
      );
      return;
    }
  }

  // 7. Validate image URL mode
  if (imageMode === "url" && !form.imageUrl.trim()) {
    Swal.fire(
      "Image Required",
      "Please enter an equipment image URL.",
      "warning"
    );
    return;
  }

  try {
    setLoading(true);

    // 8. Create multipart FormData
    const payload = new FormData();

    payload.append("name", form.name.trim());
    payload.append("type", form.type.trim().toUpperCase());
    payload.append("description", form.description.trim());
    payload.append("pricePerHour", String(Number(form.pricePerHour)));
    payload.append("operatorAvailable", String(form.operatorAvailable));
    payload.append("village", form.village.trim());
    payload.append("district", form.district.trim());
    payload.append("state", form.state.trim());
    payload.append("pincode", form.pincode.trim());
    payload.append("latitude", form.latitude || "");
    payload.append("longitude", form.longitude || "");
    payload.append("ownerId", String(Number(ownerId)));
    payload.append("available", String(form.available));

    // 9. Append actual image file
    if (imageMode === "upload") {
      payload.append("image", selectedImage, selectedImage.name);

      console.log("Selected image before upload:", {
        name: selectedImage.name,
        size: selectedImage.size,
        type: selectedImage.type,
        isFile: selectedImage instanceof File
      });
    } else {
      payload.append("imageUrl", form.imageUrl.trim());
    }

    // 10. Inspect actual FormData
    console.log("========== EQUIPMENT FORMDATA ==========");

    for (const [key, value] of payload.entries()) {
      if (value instanceof File) {
        console.log(key, {
          name: value.name,
          size: value.size,
          type: value.type,
          isFile: true
        });
      } else {
        console.log(key, value);
      }
    }

    console.log("========================================");

    // 11. Send request
    // Do not manually set Content-Type.
    const response = await api.post("/equipment", payload);

    // 12. Success
    await Swal.fire({
      icon: "success",
      title: "Equipment Added!",
      text:
        response.data?.message ||
        "Your equipment has been successfully listed.",
      confirmButtonColor: "#198754"
    });

    // 13. Reset form
    clearUploadedImage();

    setSelectedImage(null);
    setForm(initialForm);
    setImagePreview("");
    setLocationMessage("");

    // 14. Navigate
    navigate("/owner/equipment");

  } catch (error) {
    console.error("Add equipment error:", error);

    console.error("Backend response:", error.response?.data);
    console.error("HTTP status:", error.response?.status);

    Swal.fire({
      icon: "error",
      title: "Unable to Add Equipment",
      text:
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        "Something went wrong. Please try again.",
      confirmButtonColor: "#d33"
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
          <span className="add-equipment-eyebrow">OWNER DASHBOARD</span>
          <h1>🚜 Add Equipment</h1>
          <p>List your agricultural equipment for nearby farmers.</p>
        </div>

        <button
          type="button"
          className="back-equipment-btn"
          onClick={() => navigate("/owner/equipment")}
        >
          ← My Equipment
        </button>
      </div>

      <form className="add-equipment-form" onSubmit={handleSubmit}>
        {/* Equipment Details */}
        <div className="equipment-form-section">
          <h2>Equipment Details</h2>
          <p>Enter the basic information about your equipment.</p>

          <div className="equipment-form-grid">
            <div className="equipment-field">
              <label htmlFor="equipment-name">
                Equipment Name <span className="required-star">*</span>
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
                Equipment Type <span className="required-star">*</span>
              </label>

              <select
                id="equipment-type"
                name="type"
                value={form.type}
                onChange={handleChange}
                required
              >
                <option value="">-- Select Equipment Type --</option>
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
                Price Per Hour (₹) <span className="required-star">*</span>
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
                <span>Operator available with equipment</span>
              </label>
            </div>
          </div>

          <div className="equipment-field equipment-description-field">
            <label htmlFor="description">Description</label>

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

        {/* Equipment Image */}
        <div className="equipment-form-section">
          <h2>Equipment Image</h2>
          <p>Upload an equipment image or provide an image URL.</p>

          <div className="image-mode-selector">
            <button
              type="button"
              className={imageMode === "upload" ? "active" : ""}
              onClick={() => handleImageModeChange("upload")}
            >
              📁 Upload from System
            </button>

            <button
              type="button"
              className={imageMode === "url" ? "active" : ""}
              onClick={() => handleImageModeChange("url")}
            >
              🔗 Image URL
            </button>
          </div>

          {imageMode === "upload" && (
            <div className="equipment-field">
              <label>Select Equipment Image</label>

              <div className="custom-file-upload">
                <input
                  ref={fileInputRef}
                  id="equipment-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageSelect}
                  hidden
                />

                <button
                  type="button"
                  className="choose-image-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <span className="upload-icon">📷</span>
                  <span>Choose Image</span>
                </button>

                <span className="selected-file-name">
                  {selectedImage ? selectedImage.name : "No image selected"}
                </span>
              </div>

              <small>JPG, PNG or WEBP. Maximum file size: 5 MB.</small>
            </div>
          )}

          {imageMode === "url" && (
            <div className="equipment-field">
              <label htmlFor="imageUrl">Image URL</label>

              <input
                id="imageUrl"
                type="url"
                name="imageUrl"
                value={form.imageUrl}
                onChange={(e) => {
                  clearUploadedImage();
                  handleChange(e);
                }}
                placeholder="https://example.com/tractor.jpg"
              />
            </div>
          )}

          {imagePreview && (
            <div className="equipment-image-preview">
              <img
                src={imagePreview}
                alt="Equipment preview"
                onError={() => setImagePreview("")}
              />
            </div>
          )}
        </div>

        {/* Equipment Location */}
        <div className="equipment-form-section">
          <h2>Equipment Location</h2>
          <p>
            Detect your current location to automatically fill your address and
            GPS coordinates.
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
            <p className="location-status-message" role="status">
              {locationMessage}
            </p>
          )}

          <div className="equipment-form-grid">
            <div className="equipment-field">
              <label htmlFor="village">
                Village / Location <span className="required-star">*</span>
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
            <span>Make this equipment available for booking</span>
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
            {loading ? "Adding Equipment..." : "➕ Add Equipment"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddEquipment;
