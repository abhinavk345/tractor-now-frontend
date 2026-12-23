
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import "./OwnerEquipment.css";

const API_BASE_URL = "http://localhost:8080/api";

const OwnerEquipment = () => {
  const navigate = useNavigate();

  const [equipment, setEquipment] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const token = localStorage.getItem("token");

  const fetchEquipment = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_BASE_URL}/equipment/owner/my-equipment`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Unable to load equipment (${response.status})`);
      }

      const data = await response.json();

      setEquipment(
        Array.isArray(data)
          ? data
          : data.content || data.data || []
      );
    } catch (err) {
      console.error("Equipment loading error:", err);
      setError(err.message || "Unable to load equipment.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEquipment();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: "Delete Equipment?",
      text: "Are you sure you want to delete this equipment?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      confirmButtonText: "Yes, Delete",
      cancelButtonText: "Cancel",
    });

    if (!result.isConfirmed) return;

    try {
      const response = await fetch(
        `${API_BASE_URL}/equipment/${id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error("Failed to delete equipment.");
      }

      setEquipment((previous) =>
        previous.filter((item) => item.id !== id)
      );

      Swal.fire("Deleted!", "Equipment deleted successfully.", "success");
    } catch (err) {
      Swal.fire("Error", err.message, "error");
    }
  };

  return (
    <div className="owner-equipment-page">
      <header className="owner-equipment-header">
        <div>
          <h1>My Equipment 🚜</h1>
          <p>Manage all your agricultural equipment listings.</p>
        </div>

        <button
          className="owner-add-equipment-btn"
          onClick={() => navigate("/owner/equipment/add")}
        >
          + Add Equipment
        </button>
      </header>

      <div className="owner-equipment-summary">
        <div className="owner-equipment-summary-card">
          <span>🚜</span>
          <div>
            <h3>{equipment.length}</h3>
            <p>Total Equipment</p>
          </div>
        </div>
      </div>

      {loading && (
        <div className="owner-equipment-message">
          Loading your equipment...
        </div>
      )}

      {!loading && error && (
        <div className="owner-equipment-error">
          {error}
          <button onClick={fetchEquipment}>Retry</button>
        </div>
      )}

      {!loading && !error && equipment.length === 0 && (
        <div className="owner-equipment-empty">
          <div>🚜</div>
          <h2>No Equipment Added Yet</h2>
          <p>Start listing your agricultural equipment.</p>

          <button
            onClick={() => navigate("/owner/equipment/add")}
          >
            Add Your First Equipment
          </button>
        </div>
      )}

      {!loading && !error && equipment.length > 0 && (
        <div className="owner-equipment-grid">
          {equipment.map((item) => (
            <div className="owner-equipment-card" key={item.id}>
              <div className="owner-equipment-image">
                {item.imageUrl || item.image ? (
                  <img
                    src={item.imageUrl || item.image}
                    alt={item.name || "Equipment"}
                  />
                ) : (
                  <span>🚜</span>
                )}
              </div>

              <div className="owner-equipment-details">
                <h3>{item.name || item.equipmentName}</h3>

                <p>
                  <strong>Type:</strong>{" "}
                  {item.type || item.equipmentType || "N/A"}
                </p>

                <p>
                  <strong>Price:</strong> ₹
                  {item.pricePerHour ?? item.price ?? "N/A"}
                  {item.pricePerHour != null ? "/hour" : ""}
                </p>

                <p>
                  <strong>Location:</strong>{" "}
                  {item.location || item.village || "N/A"}
                </p>

                <span className="owner-equipment-status">
                  {item.status || "Listed"}
                </span>

                <div className="owner-equipment-card-actions">
                  <button
                    onClick={() =>
                      navigate(`/owner/equipment/edit/${item.id}`)
                    }
                  >
                    Edit
                  </button>

                  <button
                    className="delete"
                    onClick={() => handleDelete(item.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <button
        className="owner-equipment-back-btn"
        onClick={() => navigate("/owner/dashboard")}
      >
        ← Back to Dashboard
      </button>
    </div>
  );
};

export default OwnerEquipment;
