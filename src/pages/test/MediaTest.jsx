import React, { useState } from "react";
import MediaUploader from "../../components/media/MediaUploader";
import MediaImage from "../../components/media/MediaImage";

const MediaTest = () => {
  const [uploadedMedia, setUploadedMedia] = useState(null);

  return (
    <div style={{ padding: "30px" }}>
      <h2>TractorNow Media Upload Test</h2>

      <MediaUploader
        category="EQUIPMENT"
        onUpload={(media) => {
          console.log("Uploaded Media:", media);
          setUploadedMedia(media);
        }}
      />

      {uploadedMedia && (
        <div style={{ marginTop: "25px" }}>
          <h3>Upload Successful</h3>

          <p>Media ID: {uploadedMedia.id}</p>
          <p>File Name: {uploadedMedia.originalName}</p>
          <p>Category: {uploadedMedia.category}</p>
          <p>File URL: {uploadedMedia.fileUrl}</p>

          <MediaImage
            media={uploadedMedia}
            alt="Uploaded equipment"
            style={{
              width: "250px",
              height: "180px",
              objectFit: "cover",
              borderRadius: "10px",
            }}
          />
        </div>
      )}
    </div>
  );
};

export default MediaTest;