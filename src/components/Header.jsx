import React, { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import "./Header.css";

const getUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
};

function Header() {
  const navigate = useNavigate();
  const location = useLocation();

  const [user, setUser] = useState(getUser);
  const [menuOpen, setMenuOpen] = useState(false);
  const [imageError, setImageError] = useState(false);

  const token = localStorage.getItem("token");

  useEffect(() => {
    setUser(getUser());
    setMenuOpen(false);
    setImageError(false);
  }, [location.pathname]);

  const role = String(user?.role || "")
    .trim()
    .toUpperCase();

  const isOwner = role === "OWNER" || role === "EQUIPMENT_OWNER";

  const isFarmer = role === "FARMER";

  const dashboardPath = isFarmer
    ? "/farmer/home"
    : isOwner
      ? "/owner/dashboard"
      : "/login";

  const profilePath = isFarmer
    ? "/farmer/profile"
    : isOwner
      ? "/owner/profile"
      : "/login";

  const navItems = isFarmer
    ? [
        { label: "Home", path: "/farmer/home" },
        { label: "Bookings", path: "/bookings" },
        { label: "Chat", path: "/chat" },
        { label: "Profile", path: "/farmer/profile" },
        { label: "Notifications", path: "/notifications" },
      ]
    : isOwner
      ? [
          { label: "Dashboard", path: "/owner/dashboard" },
          { label: "Equipment", path: "/owner/equipment" },
          { label: "Bookings", path: "/owner/bookings" },
          { label: "Earnings", path: "/owner/earnings" },
          { label: "Chat", path: "/owner/chat" },
          { label: "Profile", path: "/owner/profile" },
        ]
      : [];

  const displayName = user?.fullName || user?.name || user?.email || "Account";

  // Supports common profile image field names.
  const profileImage =
    user?.profileImage ||
    user?.profileImageUrl ||
    user?.profile_image ||
    user?.imageUrl ||
    user?.avatar ||
    user?.photoUrl ||
    null;

  const showProfileImage = profileImage && !imageError;

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    setUser(null);
    setMenuOpen(false);

    navigate("/login", { replace: true });
  };

  const handleProfileClick = () => {
    setMenuOpen(false);
    navigate(profilePath);
  };

  return (
    <header className="app-header">
      <div className="header-container">
        {/* LEFT SIDE BRAND / DASHBOARD LINK */}
        <NavLink
  to={dashboardPath}
  className="header-brand"
  aria-label="Go to TractorNow Dashboard"
  onClick={() => setMenuOpen(false)}
>
  <span className="brand-icon">🚜</span>

  <span className="brand-text">
    <span className="brand-tractor">Tractor</span>
    <span className="brand-now">Now</span>
  </span>
</NavLink>

        {/* MOBILE MENU BUTTON */}

        <button
          type="button"
          className="mobile-menu-button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>

        {/* NAVIGATION */}

        <nav className={`header-nav ${menuOpen ? "open" : ""}`}>
          {token && user ? (
            <>
              {navItems.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={
                    item.path === "/farmer/home" ||
                    item.path === "/owner/dashboard"
                  }
                  className={({ isActive }) =>
                    `header-nav-link ${isActive ? "active" : ""}`
                  }
                  onClick={() => setMenuOpen(false)}
                >
                  {item.label}
                </NavLink>
              ))}

              {/* PROFILE BUTTON */}

              <div className="header-account">
                <button
                  type="button"
                  className="header-profile-button"
                  onClick={handleProfileClick}
                  title="View Profile"
                  aria-label="Open your profile"
                >
                  {showProfileImage ? (
                    <img
                      src={profileImage}
                      alt="Profile"
                      className="account-avatar account-avatar-image"
                      onError={() => setImageError(true)}
                    />
                  ) : (
                    <span className="account-avatar account-avatar-fallback">
                      {displayName.charAt(0).toUpperCase()}
                    </span>
                  )}

                  <span className="account-name">{displayName}</span>

                  <span className="profile-arrow">›</span>
                </button>

                {/* LOGOUT */}

                <button
                  type="button"
                  className="header-logout"
                  onClick={handleLogout}
                >
                  Logout
                </button>
              </div>
            </>
          ) : (
            <div className="guest-nav">
              <NavLink
                to="/login"
                className={({ isActive }) =>
                  `header-nav-link ${isActive ? "active" : ""}`
                }
              >
                Login
              </NavLink>

              <NavLink to="/register/farmer" className="header-register">
                Get Started
              </NavLink>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}

export default Header;
