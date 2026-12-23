
import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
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
  latitude: "",
  longitude: "",
  imageUrl: "",
  available: true,
};

const equipmentTypes = [
  "TRACTOR",
  "ROTAVATOR",
  "TROLLEY",
  "SPRAYER",
  "CULTIVATOR",
  "HARVESTER",
  "THRESHER",
  "PLOUGH",
  "SEEDER",
  "OTHER",
];

const EditEquipment = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [imagePreview, setImagePreview] = useState("");

  // Get owner ID from logged-in user
  const getOwnerId = () => {
    try {
      const user = JSON.parse(localStorage.getItem("user") || "{}");

      return user.id || user.userId || user.user?.id || null;
    } catch {
      return null;
    }
  };

  // Load equipment details
  useEffect(() => {
    const fetchEquipment = async () => {
      try {
        setLoading(true);

        const response = await api.get(`/equipment/${id}`);

        const item = response.data?.data || response.data;

        setForm({
          name: item.name || "",
          type: item.type || "",
          description: item.description || "",
          pricePerHour: item.pricePerHour ?? "",
          operatorAvailable: item.operatorAvailable ?? false,
          village: item.village || "",
          district: item.district || "",
          state: item.state || "",
          latitude: item.latitude ?? "",
          longitude: item.longitude ?? "",
          imageUrl: item.imageUrl || "",
          available: item.available ?? true,
        });

        setImagePreview(item.imageUrl || "");
      } catch (error) {
        console.error("Fetch equipment error:", error);

        Swal.fire(
          "Error",
          error.response?.data?.message ||
            "Unable to load equipment details.",
          "error"
        );

        navigate("/owner/equipment");
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchEquipment();
    }
  }, [id, navigate]);

  // Handle input changes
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

  // Update equipment
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.name.trim()) {
      Swal.fire("Required", "Please enter equipment name.", "warning");
      return;
    }

    if (!form.type) {
      Swal.fire("Required", "Please select equipment type.", "warning");
      return;
    }

    if (!form.pricePerHour || Number(form.pricePerHour) <= 0) {
      Swal.fire("Invalid Price", "Enter a valid hourly price.", "warning");
      return;
    }

    if (!form.village.trim()) {
      Swal.fire("Required", "Please enter village/location.", "warning");
      return;
    }

    const ownerId = getOwnerId();

    if (!ownerId) {
      Swal.fire(
        "Login Required",
        "Please login again.",
        "warning"
      );
      return;
    }

    const payload = {
      name: form.name.trim(),
      type: form.type,
      description: form.description.trim(),
      pricePerHour: Number(form.pricePerHour),
      operatorAvailable: form.operatorAvailable,
      village: form.village.trim(),
      district: form.district.trim(),
      state: form.state.trim(),
      latitude: form.latitude === "" ? null : Number(form.latitude),
      longitude: form.longitude === "" ? null : Number(form.longitude),
      imageUrl: form.imageUrl.trim(),
      ownerId: Number(ownerId),
      available: form.available,
    };

    try {
      setSaving(true);

      const response = await api.put(
        `/equipment/${id}`,
        payload
      );

      await Swal.fire({
        icon: "success",
        title: "Equipment Updated!",
        text:
          response.data?.message ||
          "Equipment details updated successfully.",
        confirmButtonColor: "#198754",
      });

      navigate("/owner/equipment");
    } catch (error) {
      console.error("Update equipment error:", error);
      console.error("Backend response:", error.response?.data);

      Swal.fire({
        icon: "error",
        title: "Update Failed",
        text:
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          "Unable to update equipment.",
        confirmButtonColor: "#d33",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="equipment-form-page">
        <div className="equipment-form-container">
          <p>Loading equipment details...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="equipment-form-page">
      <div className="equipment-form-container">

        <div className="equipment-form-header">
          <h1>Edit Equipment ✏️</h1>
          <p>Update your equipment listing details.</p>
        </div>

        <form onSubmit={handleSubmit}>

          {/* Equipment Details */}
          <div className="equipment-form-section">
            <h2>Equipment Details</h2>

            <div className="equipment-form-grid">

              <div className="equipment-field">
                <label>Equipment Name *</label>
                <input
                  type="text"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="equipment-field">
                <label>Equipment Type *</label>
                <select
                  name="type"
                  value={form.type}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select Equipment Type</option>

                  {equipmentTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              <div className="equipment-field">
                <label>Price Per Hour (₹) *</label>
                <input
                  type="number"
                  name="pricePerHour"
                  min="1"
                  value={form.pricePerHour}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="equipment-field">
                <label>Operator Available?</label>
                <select
                  name="operatorAvailable"
                  value={String(form.operatorAvailable)}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      operatorAvailable: e.target.value === "true",
                    }))
                  }
                >
                  <option value="false">No</option>
                  <option value="true">Yes</option>
                </select>
              </div>

              <div className="equipment-field full-width">
                <label>Description</label>
                <textarea
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  rows="4"
                />
              </div>

            </div>
          </div>

          {/* Location */}
          <div className="equipment-form-section">
            <h2>Equipment Location</h2>

            <div className="equipment-form-grid">

              <div className="equipment-field">
                <label>Village *</label>
                <input
                  type="text"
                  name="village"
                  value={form.village}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="equipment-field">
                <label>District</label>
                <input
                  type="text"
                  name="district"
                  value={form.district}
                  onChange={handleChange}
                />
              </div>

              <div className="equipment-field">
                <label>State</label>
                <input
                  type="text"
                  name="state"
                  value={form.state}
                  onChange={handleChange}
                />
              </div>

              <div className="equipment-field">
                <label>Latitude</label>
                <input
                  type="number"
                  step="any"
                  name="latitude"
                  value={form.latitude}
                  onChange={handleChange}
                />
              </div>

              <div className="equipment-field">
                <label>Longitude</label>
                <input
                  type="number"
                  step="any"
                  name="longitude"
                  value={form.longitude}
                  onChange={handleChange}
                />
              </div>

            </div>
          </div>

          {/* Image */}
          <div className="equipment-form-section">
            <h2>Equipment Image</h2>

            <div className="equipment-field">
              <label>Image URL</label>
              <input
                type="url"
                name="imageUrl"
                value={form.imageUrl}
                onChange={handleChange}
                placeholder="https://example.com/tractor.jpg"
              />
            </div>

            {imagePreview && (
              <div className="equipment-image-preview">
                <img
                  src={
                    imagePreview.startsWith("http")
                      ? imagePreview
                      : `http://localhost:8080${imagePreview}`
                  }
                  alt="Equipment preview"
                  onError={() => setImagePreview("")}
                />
              </div>
            )}
          </div>

          {/* Availability */}
          <div className="equipment-form-section">
            <h2>Listing Status</h2>

            <label className="equipment-checkbox">
              <input
                type="checkbox"
                name="available"
                checked={form.available}
                onChange={handleChange}
              />
              Equipment is available for booking
            </label>
          </div>

          {/* Buttons */}
          <div className="equipment-form-actions">
            <button
              type="button"
              onClick={() => navigate("/owner/equipment")}
              disabled={saving}
            >
              Cancel
            </button>

            <button type="submit" disabled={saving}>
              {saving ? "Updating..." : "Update Equipment"}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
};

export default EditEquipment;
