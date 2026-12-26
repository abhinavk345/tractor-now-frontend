import React, { useState } from "react";
import { uploadMediaFile } from "../../services/MediaService";
import MediaImage from "./MediaImage";
import AppIcon from "../common/AppIcon";
import "./MediaUploader.css";

const MediaUploader = ({
  category = "EQUIPMENT",
  onUpload,
  maxSizeMB = 5,
}) => {
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");

    if (!file.type.startsWith("image/")) {
      setError("Please select an image file.");
      return;
    }

    if (file.size > maxSizeMB * 1024 * 1024) {
      setError(`Image must be smaller than ${maxSizeMB} MB.`);
      return;
    }

    const localPreview = URL.createObjectURL(file);
    setPreview(localPreview);

    try {
      setLoading(true);

      const uploadedMedia = await uploadMediaFile(file, category);

      onUpload?.(uploadedMedia);
    } catch (err) {
      console.error("Media upload failed:", err);
      setError(
        err.response?.data?.message ||
        err.message ||
        "Image upload failed."
      );
      setPreview("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="media-uploader">

      <label className="media-upload-label">
        <input
          type="file"
          accept="image/*"
          hidden
          disabled={loading}
          onChange={handleFileChange}
        />

        {preview ? (
          <img
            src={preview}
            alt="Selected preview"
            className="media-upload-preview"
          />
        ) : (
          <div className="media-upload-placeholder">
            <AppIcon name="upload" size={30} />
            <span>Select Image</span>
          </div>
        )}
      </label>

      {loading && <p>Uploading image...</p>}

      {error && (
        <p className="media-upload-error">{error}</p>
      )}

    </div>
  );
};

export default MediaUploader;