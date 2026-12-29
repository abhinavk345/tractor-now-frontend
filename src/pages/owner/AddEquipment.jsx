import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";

import api from "../../services/AuthService";
import { uploadMediaFile } from "../../services/MediaService";
import { createEquipmentCategory } from "../../services/EquipmentCategoryService";
import "./AddEquipment.css";

const EMPTY_FORM = {
  name: "",
  type: "",
  categoryId: "",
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
  imageFile: null,
  imagePreview: "",
  available: true,
};

const createEquipmentForm = () => ({
  ...EMPTY_FORM,
  id: `${Date.now()}-${Math.random()}`,
});

const extractList = (response) => {
  const body = response?.data ?? response;

  if (Array.isArray(body)) return body;
  if (Array.isArray(body?.data)) return body.data;
  if (Array.isArray(body?.content)) return body.content;
  if (Array.isArray(body?.categories)) return body.categories;

  return [];
};

const AddEquipment = () => {
  const navigate = useNavigate();

  const [forms, setForms] = useState([createEquipmentForm()]);
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [categoriesError, setCategoriesError] = useState("");
  const [loading, setLoading] = useState(false);
  const [locationLoadingId, setLocationLoadingId] = useState(null);
  const [categorySaving, setCategorySaving] = useState(false);

  const previewUrlsRef = useRef(new Set());

  // -----------------------------------------
  // CLEANUP IMAGE PREVIEWS
  // -----------------------------------------
  useEffect(() => {
    return () => {
      previewUrlsRef.current.forEach((url) => {
        URL.revokeObjectURL(url);
      });

      previewUrlsRef.current.clear();
    };
  }, []);

  const handleAddNewCategory = async () => {
    const result = await Swal.fire({
      title: "Add Equipment Category",

      html: `
            <div class="category-modal-form">

                <div class="category-modal-field">
                    <label for="category-name">
                        Category Name *
                    </label>

                    <input
                        id="category-name"
                        class="swal2-input"
                        placeholder="Enter category name"
                        maxlength="100"
                    />
                </div>

                <div class="category-modal-field">
                    <label for="category-image">
                        Category Image *
                    </label>

                    <input
                        id="category-image"
                        type="file"
                        class="category-image-input"
                        accept="image/jpeg,image/png,image/webp"
                    />

                    <div id="category-image-preview"></div>
                </div>

                <div class="category-modal-field">
                    <label for="category-display-order">
                        Display Order
                    </label>

                    <input
                        id="category-display-order"
                        type="number"
                        class="swal2-input"
                        min="0"
                        placeholder="Optional"
                    />
                </div>

            </div>
        `,

      showCancelButton: true,
      confirmButtonText: "Save Category",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#198754",

      focusConfirm: false,

      didOpen: () => {
        const fileInput = document.getElementById("category-image");

        const preview = document.getElementById("category-image-preview");

        fileInput.addEventListener("change", () => {
          const file = fileInput.files?.[0];

          preview.innerHTML = "";

          if (!file) return;

          if (!file.type.startsWith("image/")) {
            fileInput.value = "";

            Swal.showValidationMessage("Please select an image file.");

            return;
          }

          if (file.size > 5 * 1024 * 1024) {
            fileInput.value = "";

            Swal.showValidationMessage("Image must not exceed 5 MB.");

            return;
          }

          const image = document.createElement("img");

          image.src = URL.createObjectURL(file);
          image.style.width = "110px";
          image.style.height = "90px";
          image.style.objectFit = "cover";
          image.style.borderRadius = "8px";
          image.style.marginTop = "10px";

          preview.appendChild(image);
        });
      },

      preConfirm: () => {
        const name = document.getElementById("category-name")?.value.trim();

        const image = document.getElementById("category-image")?.files?.[0];

        const displayOrder = document.getElementById(
          "category-display-order",
        )?.value;

        if (!name) {
          Swal.showValidationMessage("Category name is required.");
          return false;
        }

        if (!image) {
          Swal.showValidationMessage("Category image is required.");
          return false;
        }

        if (!image.type.startsWith("image/")) {
          Swal.showValidationMessage("Please select a valid image.");
          return false;
        }

        if (image.size > 5 * 1024 * 1024) {
          Swal.showValidationMessage("Image must not exceed 5 MB.");
          return false;
        }

        return {
          name,
          image,
          displayOrder,
        };
      },
    });

    if (!result.isConfirmed || !result.value) {
      return;
    }

    try {
      setCategorySaving(true);

      Swal.fire({
        title: "Saving category...",
        text: "Please wait.",
        allowOutsideClick: false,
        allowEscapeKey: false,
        didOpen: () => Swal.showLoading(),
      });

      const response = await createEquipmentCategory(result.value);

      const newCategory = response?.category;

      if (!newCategory?.id) {
        throw new Error(
          "Category was saved but its details were not returned.",
        );
      }

      setCategories((previous) => {
        const updated = [
          ...previous.filter((item) => item.id !== newCategory.id),
          newCategory,
        ];

        return updated.sort(
          (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0),
        );
      });

      // Select the newly created category in all current forms.
      setForms((previous) =>
        previous.map((form) => ({
          ...form,
          categoryId: String(newCategory.id),
        })),
      );

      await Swal.fire({
        icon: "success",
        title: "Category Added",
        text: `${newCategory.name} is now available.`,
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (error) {
      console.error("Category creation failed:", error);

      Swal.fire({
        icon: "error",
        title: "Category Creation Failed",
        text:
          error.response?.data?.message ||
          error.message ||
          "Unable to create category.",
      });
    } finally {
      setCategorySaving(false);
    }
  };

  // -----------------------------------------
  // LOAD CATEGORIES
  // -----------------------------------------
  useEffect(() => {
    let active = true;

    const loadCategories = async () => {
      try {
        setCategoriesLoading(true);
        setCategoriesError("");

        const response = await api.get("/equipment-category-images");

        const rows = extractList(response).filter(
          (category) => category?.active !== false && category?.name,
        );

        if (active) {
          setCategories(rows);
        }
      } catch (error) {
        console.error("Equipment category error:", error);

        if (active) {
          setCategoriesError(
            error.response?.data?.message ||
              "Unable to load equipment categories.",
          );
        }
      } finally {
        if (active) {
          setCategoriesLoading(false);
        }
      }
    };

    loadCategories();

    return () => {
      active = false;
    };
  }, []);

  // -----------------------------------------
  // UPDATE FORM FIELD
  // -----------------------------------------
  const updateField = (id, name, value) => {
    setForms((previous) =>
      previous.map((form) =>
        form.id === id ? { ...form, [name]: value } : form,
      ),
    );
  };

  const handleChange = (id, event) => {
    const { name, value, type, checked } = event.target;

    updateField(id, name, type === "checkbox" ? checked : value);
  };

  // -----------------------------------------
  // IMAGE SELECTION
  // -----------------------------------------
  const handleImageSelect = (id, event) => {
    const file = event.target.files?.[0];

    event.target.value = "";

    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      Swal.fire("Invalid Image", "Select a JPG, PNG or WEBP image.", "warning");
      return;
    }

    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      Swal.fire(
        "Invalid Image Size",
        "Image must be greater than 0 and no larger than 5 MB.",
        "warning",
      );
      return;
    }

    const oldForm = forms.find((item) => item.id === id);

    if (oldForm?.imagePreview?.startsWith("blob:")) {
      URL.revokeObjectURL(oldForm.imagePreview);
      previewUrlsRef.current.delete(oldForm.imagePreview);
    }

    const previewUrl = URL.createObjectURL(file);
    previewUrlsRef.current.add(previewUrl);

    setForms((previous) =>
      previous.map((form) =>
        form.id === id
          ? {
              ...form,
              imageFile: file,
              imagePreview: previewUrl,
              imageUrl: "",
            }
          : form,
      ),
    );
  };

  // -----------------------------------------
  // REMOVE IMAGE
  // -----------------------------------------
  const handleRemoveImage = (id) => {
    const selected = forms.find((item) => item.id === id);

    if (selected?.imagePreview?.startsWith("blob:")) {
      URL.revokeObjectURL(selected.imagePreview);
      previewUrlsRef.current.delete(selected.imagePreview);
    }

    setForms((previous) =>
      previous.map((form) =>
        form.id === id
          ? {
              ...form,
              imageFile: null,
              imagePreview: "",
              imageUrl: "",
            }
          : form,
      ),
    );
  };

  // -----------------------------------------
  // ADD ANOTHER FORM
  // -----------------------------------------
  const handleAddMore = () => {
    setForms((previous) => [...previous, createEquipmentForm()]);
  };

  // -----------------------------------------
  // REMOVE FORM
  // -----------------------------------------
  const handleRemove = async (id) => {
    if (forms.length === 1) {
      Swal.fire("Required", "At least one equipment form must remain.", "info");
      return;
    }

    const result = await Swal.fire({
      title: "Remove this equipment?",
      text: "Its entered details will be lost.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, Remove",
      cancelButtonText: "Keep It",
      confirmButtonColor: "#dc3545",
      reverseButtons: true,
    });

    if (!result.isConfirmed) return;

    const selected = forms.find((item) => item.id === id);

    if (selected?.imagePreview?.startsWith("blob:")) {
      URL.revokeObjectURL(selected.imagePreview);
      previewUrlsRef.current.delete(selected.imagePreview);
    }

    setForms((previous) => previous.filter((form) => form.id !== id));
  };

  // -----------------------------------------
  // CURRENT LOCATION
  // -----------------------------------------
  const handleCurrentLocation = (id) => {
    if (!navigator.geolocation) {
      Swal.fire(
        "Unavailable",
        "Your browser does not support location services.",
        "warning",
      );
      return;
    }

    setLocationLoadingId(id);

    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const latitude = String(coords.latitude);
        const longitude = String(coords.longitude);

        const applyLocation = (address = {}) => {
          const village =
            address.village ||
            address.town ||
            address.city ||
            address.municipality ||
            address.hamlet ||
            address.suburb ||
            "";

          const district =
            address.state_district || address.district || address.county || "";

          const state = address.state || "";

          const digits = (address.postcode || "").replace(/\D/g, "");

          setForms((previous) =>
            previous.map((form) =>
              form.id === id
                ? {
                    ...form,
                    latitude,
                    longitude,
                    village: village || form.village,
                    district: district || form.district,
                    state: state || form.state,
                    pincode:
                      digits.length >= 6 ? digits.slice(0, 6) : form.pincode,
                  }
                : form,
            ),
          );
        };

        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&addressdetails=1`,
            {
              headers: {
                "Accept-Language": "en",
              },
            },
          );

          if (!response.ok) {
            throw new Error("Address lookup failed.");
          }

          const data = await response.json();

          applyLocation(data.address || {});

          Swal.fire(
            "Location Detected",
            "Please verify the detected address.",
            "success",
          );
        } catch (error) {
          console.error("Location lookup error:", error);

          applyLocation();

          Swal.fire(
            "Coordinates Retrieved",
            "GPS coordinates were filled. Enter the address manually.",
            "info",
          );
        } finally {
          setLocationLoadingId(null);
        }
      },
      (error) => {
        console.error("Geolocation error:", error);
        setLocationLoadingId(null);

        Swal.fire(
          "Location Error",
          "Please check your browser location permission.",
          "error",
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      },
    );
  };

  // -----------------------------------------
  // CANCEL
  // -----------------------------------------
  const handleCancel = async () => {
    if (loading) return;

    const result = await Swal.fire({
      title: "Cancel adding equipment?",
      text: "All entered details will be lost.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, Cancel",
      cancelButtonText: "Continue Editing",
      confirmButtonColor: "#dc3545",
      reverseButtons: true,
    });

    if (result.isConfirmed) {
      navigate("/owner/equipment");
    }
  };

  // -----------------------------------------
  // VALIDATE AND PREPARE PAYLOAD
  // -----------------------------------------
//   const preparePayload = (form) => {
//     if (!form.name.trim()) {
//       return { error: "Enter equipment name." };
//     }

//     if (!form.type) {
//       return { error: "Select equipment category." };
//     }

//     if (
//       !form.pricePerHour ||
//       !Number.isFinite(Number(form.pricePerHour)) ||
//       Number(form.pricePerHour) <= 0
//     ) {
//       return { error: "Enter a valid hourly price." };
//     }

//     if (!form.village.trim()) {
//       return { error: "Enter village or town." };
//     }

//     const category = categories.find(
//       (item) => String(item.name).toUpperCase() === form.type,
//     );

//     if (!category) {
//       return { error: "Select a valid equipment category." };
//     }

//     return {
//       payload: {
//         name: form.name.trim(),
//         type: String(category.name).trim().toUpperCase(),
//         description: form.description.trim(),
//         pricePerHour: Number(form.pricePerHour),
//         operatorAvailable: form.operatorAvailable,
//         village: form.village.trim(),
//         district: form.district.trim() || null,
//         state: form.state.trim() || null,
//         pincode: form.pincode.trim() || null,
//         latitude: form.latitude === "" ? null : Number(form.latitude),
//         longitude: form.longitude === "" ? null : Number(form.longitude),
//         imageUrl: form.imageUrl.trim() || null,
//         available: form.available,
//       },
//     };
//   };


const preparePayload = (form) => {
    const category = categories.find(
        (item) => String(item.id) === String(form.categoryId)
    );

    if (!category) {
        return { error: "Please select a valid equipment category." };
    }

    if (!form.name?.trim()) {
        return { error: "Equipment name is required." };
    }

    const hourlyPrice = Number(form.pricePerHour);

    if (
        form.pricePerHour === "" ||
        form.pricePerHour === null ||
        form.pricePerHour === undefined ||
        !Number.isFinite(hourlyPrice) ||
        hourlyPrice <= 0
    ) {
        return { error: "Enter a valid hourly price." };
    }

    if (!form.village?.trim()) {
        return { error: "Village is required." };
    }

    // Legacy enum compatibility until backend migration is completed.
    const supportedLegacyTypes = [
        "TRACTOR",
        "ROTAVATOR",
        "TROLLEY",
        "SPRAYER"
    ];

    const categoryType = String(
        category.type || category.name || ""
    )
        .trim()
        .toUpperCase()
        .replace(/[\s-]+/g, "_");

    const legacyType = supportedLegacyTypes.includes(categoryType)
        ? categoryType
        : "TRACTOR";

    const latitude =
        form.latitude === "" || form.latitude == null
            ? null
            : Number(form.latitude);

    const longitude =
        form.longitude === "" || form.longitude == null
            ? null
            : Number(form.longitude);

    if (
        latitude !== null &&
        (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)
    ) {
        return { error: "Enter a valid latitude." };
    }

    if (
        longitude !== null &&
        (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)
    ) {
        return { error: "Enter a valid longitude." };
    }

    return {
        payload: {
            name: form.name.trim(),

            // Dynamic equipment category relationship
            categoryId: Number(category.id),

            // Required by the current legacy backend column
            type: legacyType,

            description: form.description?.trim() || "",

            pricePerHour: hourlyPrice,

            operatorAvailable: Boolean(form.operatorAvailable),

            village: form.village.trim(),

            district: form.district?.trim() || null,

            state: form.state?.trim() || null,

            pincode: form.pincode?.trim() || null,

            latitude,
            longitude,

            imageUrl: form.imageUrl?.trim() || null,

            available: Boolean(form.available)
        }
    };
};

  // -----------------------------------------
  // UPLOAD ONE IMAGE
  // -----------------------------------------
  const uploadEquipmentImage = async (file) => {
    const result = await uploadMediaFile(file, "EQUIPMENT");

    const imageUrl =
      result?.fileUrl || result?.data?.fileUrl || result?.url || null;

    if (!imageUrl) {
      throw new Error("Image upload did not return a file URL.");
    }

    return imageUrl;
  };

  // -----------------------------------------
  // UPLOAD IMAGES AND BUILD JSON ARRAY
  // -----------------------------------------
  const prepareBulkEquipmentList = async (prepared) => {
    return Promise.all(
      prepared.map(async (item) => {
        const payload = { ...item.result.payload };

        let uploadedImageUrl = null;

        if (item.form.imageFile) {
          uploadedImageUrl = await uploadEquipmentImage(item.form.imageFile);

          payload.imageUrl = uploadedImageUrl;
        }

        return {
          id: item.form.id,
          payload,
          uploadedImageUrl,
        };
      }),
    );
  };

  // -----------------------------------------
  // SAVE ALL EQUIPMENT
  // -----------------------------------------
  const handleSubmit = async (event) => {
    event.preventDefault();

    if (loading) return;

    const prepared = forms.map((form, index) => ({
      index,
      form,
      result: preparePayload(form),
    }));

    const invalidItems = prepared.filter((item) => item.result.error);

    if (invalidItems.length > 0) {
      const messages = invalidItems
        .map((item) => `Equipment ${item.index + 1}: ${item.result.error}`)
        .join("\n");

      Swal.fire({
        icon: "warning",
        title: "Complete All Equipment Forms",
        text: messages,
      });

      return;
    }

    const confirmation = await Swal.fire({
      title: "Save Equipment?",
      text: `You are about to save ${forms.length} equipment item(s).`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Yes, Save",
      cancelButtonText: "Review Details",
      confirmButtonColor: "#198754",
      reverseButtons: true,
    });

    if (!confirmation.isConfirmed) return;

    setLoading(true);

    try {
      // STEP 1: Upload images separately as multipart.
      let equipmentList;

      try {
        equipmentList = await prepareBulkEquipmentList(prepared);
      } catch (uploadError) {
        console.error("Equipment image upload error:", uploadError);

        await Swal.fire({
          icon: "error",
          title: "Image Upload Failed",
          text:
            uploadError.response?.data?.message ||
            uploadError.message ||
            "Unable to upload equipment images.",
        });

        return;
      }

      // STEP 2: Preserve uploaded image URLs for retry.
      setForms((previous) =>
        previous.map((form) => {
          const uploaded = equipmentList.find((item) => item.id === form.id);

          if (!uploaded?.uploadedImageUrl) {
            return form;
          }

          if (form.imagePreview?.startsWith("blob:")) {
            URL.revokeObjectURL(form.imagePreview);
            previewUrlsRef.current.delete(form.imagePreview);
          }

          return {
            ...form,
            imageUrl: uploaded.uploadedImageUrl,
            imageFile: null,
            imagePreview: uploaded.uploadedImageUrl,
          };
        }),
      );

      // STEP 3: Build a plain JSON array.
      const requestPayload = equipmentList.map((item) => item.payload);

      console.log("Bulk equipment JSON payload:", requestPayload);

      // STEP 4: Send JSON, NOT FormData.
      const response = await api.post("/equipment/bulk", requestPayload, {
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
      });

      console.log("Bulk equipment saved:", response.data);

      await Swal.fire({
        icon: "success",
        title: "Equipment Added Successfully!",
        text: `${equipmentList.length} equipment item(s) saved.`,
        confirmButtonColor: "#198754",
      });

      navigate("/owner/equipment");
    } catch (error) {
      console.error("Bulk equipment save error:", error);

      const status = error.response?.status;

      let message =
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        "Unable to save equipment.";

      if (status === 403) {
        message =
          "Access denied. Check the JWT token, authenticated owner and Spring Security permissions.";
      } else if (status === 415) {
        message =
          "Unsupported Media Type. The bulk API must receive application/json.";
      } else if (status === 400) {
        message =
          error.response?.data?.message ||
          "Invalid equipment data. Check the request fields and validation rules.";
      }

      Swal.fire({
        icon: "error",
        title: "Unable to Save Equipment",
        text: message,
        confirmButtonColor: "#d33",
      });
    } finally {
      setLoading(false);
    }
  };

  // -----------------------------------------
  // RENDER
  // -----------------------------------------
  return (
    <div className="add-equipment-page">
      <div className="add-equipment-header">
        <div>
          <span className="add-equipment-eyebrow">OWNER DASHBOARD</span>

          <h1>Add Equipment</h1>

          <p>
            Add one or multiple agricultural equipment items to your listings.
          </p>
        </div>

        <button
          type="button"
          className="back-equipment-btn"
          onClick={handleCancel}
          disabled={loading}
        >
          My Equipment
        </button>
      </div>

      <form className="add-equipment-form" onSubmit={handleSubmit}>
        {forms.map((form, index) => {
          const prefix = `equipment-${form.id}`;

          const imageSource = form.imagePreview || form.imageUrl;

          return (
            <div className="equipment-item-card" key={form.id}>
              <div className="equipment-item-header">
                <div>
                  <span className="equipment-item-number">
                    EQUIPMENT {index + 1}
                  </span>

                  <h2>Equipment Information</h2>
                </div>

                {forms.length > 1 && (
                  <button
                    type="button"
                    className="remove-equipment-btn"
                    onClick={() => handleRemove(form.id)}
                    disabled={loading}
                  >
                    Remove
                  </button>
                )}
              </div>

              <div className="equipment-form-section">
                <div className="equipment-form-grid">
                  <div className="equipment-field">
                    <label htmlFor={`${prefix}-name`}>Equipment Name *</label>

                    <input
                      id={`${prefix}-name`}
                      name="name"
                      value={form.name}
                      onChange={(e) => handleChange(form.id, e)}
                      required
                      disabled={loading}
                      placeholder="Enter equipment name"
                    />
                  </div>

                  <div className="equipment-field category-select-field">
                    <label>Equipment Category *</label>

                    <div className="category-select-row">
                      <select
                        name="categoryId"
                        value={form.categoryId || ""}
                        onChange={(e) => handleChange(form.id, e)}
                        disabled={
                          loading || categoriesLoading || categorySaving
                        }
                        required
                      >
                        <option value="">
                          {categoriesLoading
                            ? "Loading categories..."
                            : "Select Equipment Category"}
                        </option>

                        {categories.map((category) => (
                          <option key={category.id} value={String(category.id)}>
                            {category.name}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        className="add-category-button"
                        onClick={handleAddNewCategory}
                        disabled={loading || categorySaving}
                      >
                        {categorySaving ? "Saving..." : "+ Add New"}
                      </button>
                    </div>
                  </div>

                  <div className="equipment-field full-width">
                    <label htmlFor={`${prefix}-description`}>Description</label>

                    <textarea
                      id={`${prefix}-description`}
                      name="description"
                      value={form.description}
                      onChange={(e) => handleChange(form.id, e)}
                      rows={4}
                      disabled={loading}
                      placeholder="Enter equipment details..."
                    />
                  </div>

                  <div className="equipment-field">
                    <label htmlFor={`${prefix}-price`}>Price Per Hour *</label>

                    <input
                      id={`${prefix}-price`}
                      type="number"
                      name="pricePerHour"
                      value={form.pricePerHour}
                      onChange={(e) => handleChange(form.id, e)}
                      min="0.01"
                      step="0.01"
                      required
                      disabled={loading}
                      placeholder="Enter hourly price"
                    />
                  </div>

                  <div className="equipment-field">
                    <label htmlFor={`${prefix}-operator`}>
                      Operator Available?
                    </label>

                    <select
                      id={`${prefix}-operator`}
                      value={String(form.operatorAvailable)}
                      onChange={(e) =>
                        updateField(
                          form.id,
                          "operatorAvailable",
                          e.target.value === "true",
                        )
                      }
                      disabled={loading}
                    >
                      <option value="false">No</option>
                      <option value="true">Yes</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="equipment-form-section">
                <h2>Equipment Location</h2>

                <p>
                  Detect your current location or enter the address manually.
                </p>

                <div className="equipment-form-grid">
                  {[
                    ["village", "Village / Town *"],
                    ["district", "District"],
                    ["state", "State"],
                    ["pincode", "Pincode"],
                  ].map(([field, label]) => (
                    <div className="equipment-field" key={field}>
                      <label htmlFor={`${prefix}-${field}`}>{label}</label>

                      <input
                        id={`${prefix}-${field}`}
                        name={field}
                        value={form[field]}
                        onChange={(e) => {
                          let value = e.target.value;

                          if (field === "pincode") {
                            value = value.replace(/\D/g, "").slice(0, 6);
                          }

                          updateField(form.id, field, value);
                        }}
                        required={field === "village"}
                        maxLength={field === "pincode" ? 6 : undefined}
                        disabled={loading}
                        placeholder={`Enter ${field}`}
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  className="current-location-btn"
                  onClick={() => handleCurrentLocation(form.id)}
                  disabled={loading || locationLoadingId === form.id}
                >
                  {locationLoadingId === form.id
                    ? "Detecting Location..."
                    : "📍 Detect & Fill Location"}
                </button>

                <div className="equipment-form-grid coordinates-grid">
                  <div className="equipment-field">
                    <label htmlFor={`${prefix}-latitude`}>Latitude</label>

                    <input
                      id={`${prefix}-latitude`}
                      type="number"
                      step="any"
                      name="latitude"
                      value={form.latitude}
                      onChange={(e) => handleChange(form.id, e)}
                      disabled={loading}
                    />
                  </div>

                  <div className="equipment-field">
                    <label htmlFor={`${prefix}-longitude`}>Longitude</label>

                    <input
                      id={`${prefix}-longitude`}
                      type="number"
                      step="any"
                      name="longitude"
                      value={form.longitude}
                      onChange={(e) => handleChange(form.id, e)}
                      disabled={loading}
                    />
                  </div>
                </div>
              </div>

              <div className="equipment-form-section">
                <h2>Equipment Image</h2>

                <p>Upload an image for this equipment.</p>

                <div className="equipment-field">
                  <label htmlFor={`${prefix}-image-upload`}>
                    Attach Equipment Image
                  </label>

                  <div className="custom-file-upload">
                    <input
                      id={`${prefix}-image-upload`}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => handleImageSelect(form.id, e)}
                      disabled={loading}
                      hidden
                    />

                    <label
                      htmlFor={`${prefix}-image-upload`}
                      className="choose-image-btn"
                    >
                      📷 {form.imageFile ? "Change Image" : "Choose Image"}
                    </label>

                    <span className="selected-file-name">
                      {form.imageFile
                        ? form.imageFile.name
                        : form.imageUrl
                          ? "Image URL selected"
                          : "No image selected"}
                    </span>
                  </div>

                  <small>JPG, PNG or WEBP. Maximum 5 MB.</small>
                </div>

                <div className="equipment-field">
                  <label htmlFor={`${prefix}-image-url`}>
                    Or Enter Image URL
                  </label>

                  <input
                    id={`${prefix}-image-url`}
                    type="url"
                    value={form.imageUrl}
                    onChange={(e) => {
                      const value = e.target.value;

                      if (form.imagePreview?.startsWith("blob:")) {
                        URL.revokeObjectURL(form.imagePreview);

                        previewUrlsRef.current.delete(form.imagePreview);
                      }

                      setForms((previous) =>
                        previous.map((item) =>
                          item.id === form.id
                            ? {
                                ...item,
                                imageUrl: value,
                                imageFile: null,
                                imagePreview: value,
                              }
                            : item,
                        ),
                      );
                    }}
                    placeholder="https://example.com/equipment.jpg"
                    disabled={loading}
                  />
                </div>

                {imageSource && (
                  <div className="equipment-image-preview">
                    <img
                      src={imageSource}
                      alt={form.name || "Equipment preview"}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />

                    <button
                      type="button"
                      className="remove-equipment-btn"
                      onClick={() => handleRemoveImage(form.id)}
                      disabled={loading}
                    >
                      Remove Image
                    </button>
                  </div>
                )}
              </div>

              <div className="equipment-form-section">
                <h2>Listing Status</h2>

                <label className="equipment-checkbox">
                  <input
                    type="checkbox"
                    name="available"
                    checked={form.available}
                    onChange={(e) => handleChange(form.id, e)}
                    disabled={loading}
                  />

                  <span>Make this equipment available for booking</span>
                </label>
              </div>
            </div>
          );
        })}

        <div className="equipment-form-actions">
          <button
            type="button"
            className="cancel-equipment-btn"
            onClick={handleCancel}
            disabled={loading}
          >
            Cancel
          </button>

          <button
            type="button"
            className="add-more-equipment-btn"
            onClick={handleAddMore}
            disabled={loading || categoriesLoading || categories.length === 0}
          >
            + Add More Equipment
          </button>

          <button
            type="submit"
            className="save-equipment-btn"
            disabled={loading || categoriesLoading || categories.length === 0}
          >
            {loading
              ? "Saving Equipment..."
              : forms.length > 1
                ? `Save All (${forms.length})`
                : "Save Equipment"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddEquipment;
