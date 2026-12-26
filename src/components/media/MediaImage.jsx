import React, { useState } from "react";
import { getMediaUrl } from "../../utils/mediaUrl";

const MediaImage = ({
  media,
  src,
  alt = "Image",
  className = "",
  fallback = "/images/image-placeholder.png",
  ...props
}) => {
  const [hasError, setHasError] = useState(false);

  const imageUrl =
    typeof media === "string"
      ? media
      : media?.fileUrl || src;

  const finalUrl = hasError
    ? fallback
    : getMediaUrl(imageUrl);

  return (
    <img
      src={finalUrl || fallback}
      alt={alt}
      className={className}
      loading="lazy"
      onError={() => setHasError(true)}
      {...props}
    />
  );
};

export default MediaImage;