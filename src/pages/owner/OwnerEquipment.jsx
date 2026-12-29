
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import AppIcon from "../../components/common/AppIcon";
import { getMediaUrl } from "../../utils/mediaUrl";
import "./OwnerEquipment.css";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api";

const CATEGORY_API = `${API_BASE_URL}/equipment-category-images`;

const getResponseItems = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.content)) return data.content;
  if (Array.isArray(data?.data)) return data.data;
  return [];
};

const getCategoryName = (item) => {
  if (typeof item.categoryName === "string" && item.categoryName.trim()) {
    return item.categoryName.trim();
  }

  if (typeof item.category === "string" && item.category.trim()) {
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

// GLOBAL COUNT: Comes from the backend category API.
// Includes active and inactive equipment across all owners.
const getGlobalEquipmentCount = (category) => {
  const value = category?.count;

  if (value === null || value === undefined || value === "") {
    return null;
  }

  const count = Number(value);

  return Number.isFinite(count) ? count : null;
};

const EquipmentImage = ({ imageUrl, name }) => {
  const [imageError, setImageError] = useState(false);

  const imagePath =
    typeof imageUrl === "string"
      ? imageUrl
      : imageUrl?.fileUrl || imageUrl?.imageUrl || "";

  const finalImageUrl = imagePath ? getMediaUrl(imagePath) : "";

  if (!finalImageUrl || imageError) {
    return (
      <div className="owner-equipment-image-fallback">
        <AppIcon name="tractor" size={42} />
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

const CategoryImage = ({ imageUrl, name }) => {
  const [imageError, setImageError] = useState(false);

  const finalImageUrl = imageUrl ? getMediaUrl(imageUrl) : "";

  if (!finalImageUrl || imageError) {
    return (
      <div className="owner-category-image-fallback">
        <AppIcon name="tags" size={28} />
      </div>
    );
  }

  return (
    <img
      src={finalImageUrl}
      alt={name || "Category"}
      loading="lazy"
      onError={() => setImageError(true)}
    />
  );
};

const OwnerEquipment = () => {
  const navigate = useNavigate();
  const token = localStorage.getItem("token");

  const [equipment, setEquipment] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);

  const [loading, setLoading] = useState(true);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [deletingCategoryId, setDeletingCategoryId] = useState(null);

  const [error, setError] = useState("");
  const [categoryError, setCategoryError] = useState("");

  const authHeaders = useMemo(
    () => ({
      Authorization: `Bearer ${token}`,
    }),
    [token]
  );

  // =========================================
  // LOAD OWNER EQUIPMENT
  // =========================================

  const fetchEquipment = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_BASE_URL}/equipment/owner/my-equipment`,
        { headers: authHeaders }
      );

      if (!response.ok) {
        throw new Error(`Unable to load equipment (${response.status})`);
      }

      const data = await response.json();

      const formattedItems = getResponseItems(data).map((item) => ({
        ...item,
        categoryName: getCategoryName(item),
        categoryId: item.categoryId ?? item.category?.id ?? null,
      }));

      setEquipment(formattedItems);
      setSelectedIds([]);
    } catch (err) {
      console.error("Equipment loading error:", err);
      setError(err.message || "Unable to load equipment.");
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

  // =========================================
  // LOAD CATEGORY IMAGES AND GLOBAL COUNTS
  // =========================================

  const fetchCategories = useCallback(async () => {
    try {
      setCategoriesLoading(true);
      setCategoryError("");

      const response = await fetch(CATEGORY_API, {
        headers: authHeaders,
      });

      if (!response.ok) {
        throw new Error(`Unable to load categories (${response.status})`);
      }

      const data = await response.json();

      setCategories(
        getResponseItems(data).map((category) => ({
          ...category,
          count: getGlobalEquipmentCount(category),
        }))
      );
    } catch (err) {
      console.error("Category loading error:", err);
      setCategoryError(err.message || "Unable to load categories.");
    } finally {
      setCategoriesLoading(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    fetchEquipment();
    fetchCategories();
  }, [fetchEquipment, fetchCategories]);

  // =========================================
  // CATEGORY COUNTS
  // =========================================

  // Equipment belonging to the currently logged-in owner.
  const getOwnerEquipmentCount = (category) => {
    return equipment.filter((item) => {
      const itemCategoryId =
        item.categoryId ?? item.category?.id ?? null;

      if (
        itemCategoryId !== null &&
        itemCategoryId !== undefined &&
        category.id !== null &&
        category.id !== undefined
      ) {
        return String(itemCategoryId) === String(category.id);
      }

      return (
        getCategoryName(item).toLowerCase() ===
        String(category.name || "").trim().toLowerCase()
      );
    }).length;
  };

  // =========================================
  // EQUIPMENT SELECTION
  // =========================================

  const toggleSelection = (id) => {
    setSelectedIds((previous) =>
      previous.includes(id)
        ? previous.filter((selectedId) => selectedId !== id)
        : [...previous, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === equipment.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(equipment.map((item) => item.id));
    }
  };

  const allSelected =
    equipment.length > 0 && selectedIds.length === equipment.length;

  // =========================================
  // DELETE SINGLE EQUIPMENT
  // =========================================

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: "Delete Equipment?",
      text: "Are you sure you want to delete this equipment?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      confirmButtonText: "Yes, Delete",
      cancelButtonText: "Cancel",
      reverseButtons: true,
    });

    if (!result.isConfirmed) return;

    try {
      const response = await fetch(`${API_BASE_URL}/equipment/${id}`, {
        method: "DELETE",
        headers: authHeaders,
      });

      const responseData = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          responseData.message || "Failed to delete equipment."
        );
      }

      setEquipment((previous) =>
        previous.filter((item) => String(item.id) !== String(id))
      );

      setSelectedIds((previous) =>
        previous.filter((selectedId) => String(selectedId) !== String(id))
      );

      await Swal.fire({
        title: "Deleted!",
        text: "Equipment deleted successfully.",
        icon: "success",
        timer: 1800,
        showConfirmButton: false,
      });

      await Promise.all([fetchCategories(), fetchEquipment()]);
    } catch (err) {
      Swal.fire({
        title: "Error",
        text: err.message || "Unable to delete equipment.",
        icon: "error",
      });
    }
  };

  // =========================================
  // DELETE SELECTED EQUIPMENT
  // =========================================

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
      reverseButtons: true,
    });

    if (!result.isConfirmed) return;

    try {
      setDeleting(true);

      const results = await Promise.allSettled(
        selectedIds.map(async (id) => {
          const response = await fetch(`${API_BASE_URL}/equipment/${id}`, {
            method: "DELETE",
            headers: authHeaders,
          });

          const responseData = await response.json().catch(() => ({}));

          if (!response.ok) {
            throw new Error(
              responseData.message || `Failed to delete equipment ID ${id}`
            );
          }

          return id;
        })
      );

      const deletedIds = results
        .filter((result) => result.status === "fulfilled")
        .map((result) => result.value);

      const failedCount = results.length - deletedIds.length;

      setEquipment((previous) =>
        previous.filter(
          (item) =>
            !deletedIds.some(
              (deletedId) => String(deletedId) === String(item.id)
            )
        )
      );

      setSelectedIds((previous) =>
        previous.filter(
          (id) =>
            !deletedIds.some(
              (deletedId) => String(deletedId) === String(id)
            )
        )
      );

      await Promise.all([fetchCategories(), fetchEquipment()]);

      if (failedCount === 0) {
        await Swal.fire({
          title: "Deleted!",
          text: `${deletedIds.length} equipment item(s) deleted successfully.`,
          icon: "success",
        });
      } else {
        await Swal.fire({
          title: "Partially Completed",
          text: `${deletedIds.length} item(s) deleted successfully. ${failedCount} item(s) could not be deleted.`,
          icon: "warning",
        });
      }
    } catch (err) {
      console.error("Bulk delete error:", err);

      Swal.fire({
        title: "Error",
        text: err.message || "Unable to delete selected equipment.",
        icon: "error",
      });
    } finally {
      setDeleting(false);
    }
  };

  // =========================================
  // DELETE CATEGORY
  // =========================================

  const handleDeleteCategory = async (category) => {
    if (!category?.id || deletingCategoryId !== null) return;

    const categoryName = category.name || "this category";
    const globalCount = getGlobalEquipmentCount(category);

    // Safety check before showing confirmation.
    // Backend also validates this independently.
    if (globalCount !== null && globalCount > 0) {
      await Swal.fire({
        title: "Cannot Delete Category",
        html: `
          <p><strong>${categoryName}</strong> is currently assigned to
          <strong>${globalCount}</strong> equipment item(s) globally.</p>
          <p>Please reassign or remove all equipment using this category first.</p>
        `,
        icon: "warning",
        confirmButtonText: "OK",
      });

      return;
    }

    const result = await Swal.fire({
      title: "Delete Category?",
      text: `Are you sure you want to permanently delete ${categoryName}? This affects the category globally for all owners.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      confirmButtonText: "Yes, Delete Category",
      cancelButtonText: "Cancel",
      reverseButtons: true,
    });

    if (!result.isConfirmed) return;

    try {
      setDeletingCategoryId(category.id);

      const response = await fetch(`${CATEGORY_API}/${category.id}`, {
        method: "DELETE",
        headers: authHeaders,
      });

      const responseData = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          responseData.message || "Unable to delete category."
        );
      }

      setCategories((previous) =>
        previous.filter(
          (item) => String(item.id) !== String(category.id)
        )
      );

      await Swal.fire({
        title: "Deleted!",
        text: responseData.message || `${categoryName} deleted successfully.`,
        icon: "success",
      });

      await fetchCategories();
    } catch (err) {
      await Swal.fire({
        title: "Cannot Delete Category",
        text: err.message || "Unable to delete this category.",
        icon: "warning",
        confirmButtonText: "OK",
      });

      await fetchCategories();
    } finally {
      setDeletingCategoryId(null);
    }
  };

  // =========================================
  // RENDER
  // =========================================

  return (
    <div className="owner-equipment-page">
      {/* Header */}
      <header className="owner-equipment-header">
        <div>
          <h1>
            <AppIcon name="tractor" size={26} />
            My Equipment
          </h1>
          <p>Manage your agricultural equipment and categories.</p>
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

        <div className="owner-equipment-summary-card">
          <AppIcon name="tags" size={30} />
          <div>
            <h3>{categories.length}</h3>
            <p>Available Categories</p>
          </div>
        </div>
      </div>

      {/* Category management */}
      <section className="owner-category-section">
        <div className="owner-category-header">
          <div>
            <h2>
              <AppIcon name="tags" size={21} />
              Manage Categories
            </h2>
            <p>
              Categories are shared globally. A category can only be deleted
              when no equipment is assigned to it across all owners.
            </p>
          </div>

          <button
            type="button"
            className="owner-category-refresh"
            onClick={() => {
              fetchCategories();
              fetchEquipment();
            }}
            disabled={categoriesLoading || loading}
            aria-label="Refresh categories"
          >
            <AppIcon name="refresh-cw" size={17} />
            Refresh
          </button>
        </div>

        {categoriesLoading && (
          <div className="owner-equipment-message">
            <AppIcon name="loader-circle" size={20} />
            Loading categories...
          </div>
        )}

        {!categoriesLoading && categoryError && (
          <div className="owner-equipment-error">
            <AppIcon name="alert-circle" size={20} />
            <span>{categoryError}</span>
            <button type="button" onClick={fetchCategories}>
              Retry
            </button>
          </div>
        )}

        {!categoriesLoading && !categoryError && categories.length === 0 && (
          <div className="owner-category-empty">
            No active categories found.
          </div>
        )}

        {!categoriesLoading && !categoryError && categories.length > 0 && (
          <div className="owner-category-grid">
            {categories.map((category) => {
              const ownerCount = getOwnerEquipmentCount(category);
              const globalCount = getGlobalEquipmentCount(category);
              const isDeleting = deletingCategoryId === category.id;

              return (
                <div className="owner-category-card" key={category.id}>
                  <CategoryImage
                    imageUrl={category.imageUrl}
                    name={category.name}
                  />

                  <div className="owner-category-details">
                    <h3>{category.name}</h3>

                    <p>
                      <AppIcon name="package" size={15} />
                      {ownerCount} equipment item(s) in your account
                    </p>

                    <p className="owner-category-global-count">
                      <AppIcon name="users" size={15} />
                      {globalCount !== null
                        ? `${globalCount} equipment item(s) assigned globally`
                        : "Global assignment count not provided by API"}
                    </p>

                    <button
                      type="button"
                      className="owner-category-delete"
                      disabled={deletingCategoryId !== null}
                      onClick={() => handleDeleteCategory(category)}
                    >
                      {isDeleting ? (
                        <>
                          <AppIcon name="loader-circle" size={16} />
                          Deleting...
                        </>
                      ) : (
                        <>
                          <AppIcon name="trash-2" size={16} />
                          Delete Category
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Equipment loading */}
      {loading && (
        <div className="owner-equipment-message">
          <AppIcon name="loader-circle" size={22} />
          Loading your equipment...
        </div>
      )}

      {/* Equipment error */}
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

      {/* Empty equipment */}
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
          <div className="owner-equipment-list-header">
            <h2>My Equipment Listings</h2>
            <span>{equipment.length} item(s)</span>
          </div>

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

                  <div className="owner-equipment-image">
                    <EquipmentImage
                      imageUrl={item.imageUrl || item.image}
                      name={item.name || item.equipmentName}
                    />
                  </div>

                  <div className="owner-equipment-details">
                    <h3>
                      {item.name || item.equipmentName || "Unnamed Equipment"}
                    </h3>

                    <p>
                      <AppIcon name="tag" size={16} />
                      <strong>Category:</strong> {item.categoryName}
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
