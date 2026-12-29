
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import AppIcon from "../../components/common/AppIcon";
import { getMediaUrl } from "../../utils/mediaUrl";
import "./OwnerEquipment.css";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api";

const EquipmentImage = ({ imageUrl, name }) => {
  const [imageError, setImageError] = useState(false);

  const imagePath =
    typeof imageUrl === "string"
      ? imageUrl
      : imageUrl?.fileUrl || imageUrl?.imageUrl || "";

  const finalImageUrl = getMediaUrl(imagePath);

  if (!finalImageUrl || imageError) {
    return (
      <div className="owner-equipment-image-fallback">
        <AppIcon name="tractor" size={48} />
        <span>Image unavailable</span>
      </div>
    );
  }

  return (
    <img
      src={finalImageUrl}
      alt={name || "Equipment"}
      loading="lazy"
      onError={() => setImageError(true)}
    />
  );
};

const getCategoryName = (item) => {
  if (
    typeof item.categoryName === "string" &&
    item.categoryName.trim()
  ) {
    return item.categoryName.trim();
  }

  if (
    typeof item.category === "string" &&
    item.category.trim()
  ) {
    return item.category.trim();
  }

  if (
    typeof item.category?.name === "string" &&
    item.category.name.trim()
  ) {
    return item.category.name.trim();
  }

  return "Uncategorized";
};

const OwnerEquipment = () => {
  const navigate = useNavigate();

  const [equipment, setEquipment] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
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

      const items = Array.isArray(data)
        ? data
        : Array.isArray(data.content)
          ? data.content
          : Array.isArray(data.data)
            ? data.data
            : [];

      // Normalize equipment response without losing backend fields.
      const formattedItems = items.map((item) => ({
        ...item,
        categoryName: getCategoryName(item),
        categoryId: item.categoryId ?? item.category?.id ?? null,
      }));

      console.table(
        formattedItems.map((item) => ({
          id: item.id,
          name: item.name,
          type: item.type,
          categoryId: item.categoryId,
          categoryName: item.categoryName,
        }))
      );

      setEquipment(formattedItems);
      setSelectedIds([]);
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

  // Select or deselect one equipment item.
  const toggleSelection = (id) => {
    setSelectedIds((previous) =>
      previous.includes(id)
        ? previous.filter((selectedId) => selectedId !== id)
        : [...previous, id]
    );
  };

  // Select or deselect all equipment.
  const toggleSelectAll = () => {
    if (selectedIds.length === equipment.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(equipment.map((item) => item.id));
    }
  };

  const allSelected =
    equipment.length > 0 && selectedIds.length === equipment.length;

  // Delete one equipment item.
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
      const response = await fetch(`${API_BASE_URL}/equipment/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Failed to delete equipment.");
      }

      setEquipment((previous) =>
        previous.filter((item) => item.id !== id)
      );

      setSelectedIds((previous) =>
        previous.filter((selectedId) => selectedId !== id)
      );

      Swal.fire("Deleted!", "Equipment deleted successfully.", "success");
    } catch (err) {
      Swal.fire("Error", err.message, "error");
    }
  };

  // Delete all selected equipment.
  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0 || deleting) return;

    const result = await Swal.fire({
      title: "Delete Selected Equipment?",
      text: `You are about to delete ${selectedIds.length} equipment item(s). This action cannot be undone.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      confirmButtonText: `Delete ${selectedIds.length} Selected`,
      cancelButtonText: "Cancel",
    });

    if (!result.isConfirmed) return;

    try {
      setDeleting(true);

      const results = await Promise.allSettled(
        selectedIds.map(async (id) => {
          const response = await fetch(`${API_BASE_URL}/equipment/${id}`, {
            method: "DELETE",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });

          if (!response.ok) {
            throw new Error(`Failed to delete equipment ID ${id}`);
          }

          return id;
        })
      );

      const deletedIds = results
        .filter((result) => result.status === "fulfilled")
        .map((result) => result.value);

      const failedCount = results.length - deletedIds.length;

      setEquipment((previous) =>
        previous.filter((item) => !deletedIds.includes(item.id))
      );

      setSelectedIds((previous) =>
        previous.filter((id) => !deletedIds.includes(id))
      );

      if (failedCount === 0) {
        Swal.fire(
          "Deleted!",
          `${deletedIds.length} equipment item(s) deleted successfully.`,
          "success"
        );
      } else {
        Swal.fire(
          "Partially Completed",
          `${deletedIds.length} item(s) deleted successfully. ${failedCount} item(s) could not be deleted.`,
          "warning"
        );
      }
    } catch (err) {
      console.error("Bulk delete error:", err);
      Swal.fire("Error", "Unable to delete selected equipment.", "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="owner-equipment-page">
      {/* Header */}
      <header className="owner-equipment-header">
        <div>
          <h1>
            <AppIcon name="tractor" size={26} />
            My Equipment
          </h1>

          <p>Manage all your agricultural equipment listings.</p>
        </div>

        <button
          type="button"
          className="owner-add-equipment-btn"
          onClick={() => navigate("/owner/equipment/add")}
        >
          <AppIcon name="plus" size={18} />
          Add Equipment
        </button>
      </header>

      {/* Summary */}
      <div className="owner-equipment-summary">
        <div className="owner-equipment-summary-card">
          <AppIcon name="tractor" size={30} />

          <div>
            <h3>{equipment.length}</h3>
            <p>Total Equipment</p>
          </div>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="owner-equipment-message">
          <AppIcon name="loader-circle" size={22} />
          Loading your equipment...
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div className="owner-equipment-error">
          <AppIcon name="alert-circle" size={22} />
          <span>{error}</span>

          <button type="button" onClick={fetchEquipment}>
            <AppIcon name="refresh-cw" size={16} />
            Retry
          </button>
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && equipment.length === 0 && (
        <div className="owner-equipment-empty">
          <AppIcon name="tractor" size={54} />

          <h2>No Equipment Added Yet</h2>

          <p>Start listing your agricultural equipment.</p>

          <button
            type="button"
            onClick={() => navigate("/owner/equipment/add")}
          >
            <AppIcon name="plus" size={18} />
            Add Your First Equipment
          </button>
        </div>
      )}

      {/* Equipment list */}
      {!loading && !error && equipment.length > 0 && (
        <>
          {/* Selection toolbar */}
          <div className="owner-equipment-selection-toolbar">
            <label className="owner-equipment-select-all">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleSelectAll}
                aria-label="Select all equipment"
              />

              <span className="custom-checkbox-circle">
                {allSelected && <AppIcon name="check" size={14} />}
              </span>

              <span>Select All ({equipment.length})</span>
            </label>

            <div className="owner-equipment-selection-actions">
              <span className="owner-equipment-selected-count">
                {selectedIds.length} selected
              </span>

              <button
                type="button"
                className="owner-equipment-bulk-delete"
                disabled={selectedIds.length === 0 || deleting}
                onClick={handleDeleteSelected}
              >
                {deleting ? (
                  <>
                    <AppIcon name="loader-circle" size={17} />
                    Deleting...
                  </>
                ) : (
                  <>
                    <AppIcon name="trash-2" size={17} />
                    Delete Selected
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Equipment cards */}
          <div className="owner-equipment-grid">
            {equipment.map((item) => {
              const isSelected = selectedIds.includes(item.id);

              return (
                <div
                  className={`owner-equipment-card ${
                    isSelected ? "selected" : ""
                  }`}
                  key={item.id}
                >
                  {/* Circular selection checkbox */}
                  <label className="owner-equipment-card-select">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelection(item.id)}
                      aria-label={`Select ${item.name || "equipment"}`}
                    />

                    <span className="custom-checkbox-circle">
                      {isSelected && <AppIcon name="check" size={14} />}
                    </span>
                  </label>

                  {/* Image */}
                  <div className="owner-equipment-image">
                    <EquipmentImage
                      imageUrl={item.imageUrl || item.image}
                      name={item.name || item.equipmentName}
                    />
                  </div>

                  {/* Details */}
                  <div className="owner-equipment-details">
                    <h3>
                      {item.name || item.equipmentName || "Unnamed Equipment"}
                    </h3>

                    <p>
                      <AppIcon name="tag" size={16} />
                      <strong>Category:</strong>{" "}
                      {item.categoryName}
                    </p>

                    <p>
                      <AppIcon name="indian-rupee" size={16} />
                      <strong>Price:</strong> ₹
                      {item.pricePerHour ?? item.price ?? "N/A"}
                      {item.pricePerHour != null ? "/hour" : ""}
                    </p>

                    <p>
                      <AppIcon name="map-pin" size={16} />
                      <strong>Location:</strong>{" "}
                      {item.location || item.village || "N/A"}
                    </p>

                    <span className="owner-equipment-status">
                      {item.status || "Listed"}
                    </span>

                    {/* Individual actions */}
                    <div className="owner-equipment-card-actions">
                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/owner/equipment/edit/${item.id}`)
                        }
                      >
                        <AppIcon name="pencil" size={16} />
                        Edit
                      </button>

                      <button
                        type="button"
                        className="delete"
                        onClick={() => handleDelete(item.id)}
                      >
                        <AppIcon name="trash-2" size={16} />
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Back button */}
      <button
        type="button"
        className="owner-equipment-back-btn"
        onClick={() => navigate("/owner/dashboard")}
      >
        <AppIcon name="arrow-left" size={18} />
        Back to Dashboard
      </button>
    </div>
  );
};

export default OwnerEquipment;
