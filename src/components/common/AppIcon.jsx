import React from "react";
import { ICON_REGISTRY } from "../../config/iconRegistry";

const AppIcon = ({
  name,
  size = 20,
  color = "currentColor",
  strokeWidth = 2,
  className = "",
}) => {
  const IconComponent = ICON_REGISTRY[name] || ICON_REGISTRY.help;

  return (
    <IconComponent
      size={size}
      color={color}
      strokeWidth={strokeWidth}
      className={className}
      aria-hidden="true"
    />
  );
};

export default AppIcon;