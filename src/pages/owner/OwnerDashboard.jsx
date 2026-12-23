
import React from "react";
import { useNavigate, useLocation } from "react-router-dom";
import Swal from "sweetalert2";
import "./OwnerDashboard.css";

const OwnerDashboard = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const user = JSON.parse(localStorage.getItem("user") || "{}");

  const ownerName =
    user.fullName || user.name || "Equipment Owner";

  // Get the owner's uploaded profile image.
  const ownerPhoto =
    user.profileImage ||
    user.profilePhoto ||
    user.imageUrl ||
    user.photoUrl ||
    null;

    const menuItems = [
  { icon: "📊", label: "Dashboard", path: "/owner/dashboard" },
  { icon: "🚜", label: "My Equipment", path: "/owner/equipment" },
  { icon: "➕", label: "Add Equipment", path: "/owner/equipment/add" },
  { icon: "📅", label: "Bookings", path: "/owner/bookings" },
  { icon: "💬", label: "Chat", path: "/owner/chat" },
  { icon: "💰", label: "Earnings", path: "/owner/earnings" },
  { icon: "👤", label: "My Profile", path: "/owner/profile" },
];


  // Reusable profile image / initial.
  const renderOwnerAvatar = () => {
    return ownerPhoto ? (
      <img
        src={ownerPhoto}
        alt={ownerName}
        onError={(e) => {
          e.currentTarget.style.display = "none";
          e.currentTarget.nextSibling.style.display = "flex";
        }}
      />
    ) : null;
  };

  const isActive = (path) => {
    if (path === "/owner/dashboard") {
      return location.pathname === path;
    }

    if (path === "/owner/equipment") {
      return (
        location.pathname === path ||
        (location.pathname.startsWith(path + "/") &&
          location.pathname !== "/owner/equipment/add")
      );
    }

    return (
      location.pathname === path ||
      location.pathname.startsWith(path + "/")
    );
  };

  const handleLogout = async () => {
    const result = await Swal.fire({
      title: "Logout?",
      text: "Are you sure you want to logout?",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Yes, Logout",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#dc2626",
    });

    if (result.isConfirmed) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      navigate("/login", { replace: true });
    }
  };

  return (
    <div className="owner-dashboard">

      {/* SIDEBAR */}
      <aside className="owner-sidebar">

        {/* BRAND */}
        <div
          className="owner-brand"
          onClick={() => navigate("/owner/dashboard")}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter") navigate("/owner/dashboard");
          }}
        >
          <span className="owner-brand-icon">🚜</span>
          <span>TractorNow</span>
        </div>

        {/* OWNER PROFILE SUMMARY */}
        <div
          className="owner-sidebar-profile"
          onClick={() => navigate("/owner/profile")}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter") navigate("/owner/profile");
          }}
        >
          <div className="owner-avatar">
            {renderOwnerAvatar()}

            <span
              className="owner-avatar-fallback"
              style={{ display: ownerPhoto ? "none" : "flex" }}
            >
              {ownerName.charAt(0).toUpperCase()}
            </span>
          </div>

          <div>
            <h3>{ownerName}</h3>
            <p>Equipment Owner</p>
          </div>
        </div>

        {/* NAVIGATION MENU */}
        <nav className="owner-menu">
          {menuItems.map((item) => {
            const active = isActive(item.path);

            return (
              <button
                type="button"
                key={item.path}
                className={`owner-menu-item ${active ? "active" : ""}`}
                onClick={() => navigate(item.path)}
                aria-current={active ? "page" : undefined}
              >
                <span className="owner-menu-icon">{item.icon}</span>
                <span>{item.label}</span>

                {active && (
                  <span className="owner-active-indicator" />
                )}
              </button>
            );
          })}
        </nav>

        {/* LOGOUT */}
        <button
          type="button"
          className="owner-logout"
          onClick={handleLogout}
        >
          <span>🚪</span>
          Logout
        </button>
      </aside>

      {/* MAIN CONTENT */}
      <main className="owner-main">

        {/* HEADER */}
        <header className="owner-header">
          <div>
            <h1>Owner Dashboard</h1>
            <p>Manage your agricultural equipment business.</p>
          </div>

          <div className="owner-header-right">
            <span className="owner-status">● Owner Account</span>

            {/* TOP-RIGHT PROFILE PHOTO */}
            <button
              type="button"
              className={`owner-header-avatar ${
                location.pathname === "/owner/profile" ? "active" : ""
              }`}
              onClick={() => navigate("/owner/profile")}
              title="My Profile"
              aria-label="Open My Profile"
            >
              {renderOwnerAvatar()}

              <span
                className="owner-avatar-fallback"
                style={{ display: ownerPhoto ? "none" : "flex" }}
              >
                {ownerName.charAt(0).toUpperCase()}
              </span>
            </button>
          </div>
        </header>

        {/* WELCOME SECTION */}
        <section className="owner-welcome">
          <div>
            <h2>Welcome, {ownerName}! 👋</h2>

            <p>
              Manage your equipment, track bookings and grow your
              business with TractorNow.
            </p>

            <button
              type="button"
              onClick={() => navigate("/owner/equipment/add")}
            >
              + Add Your Equipment
            </button>
          </div>

          <div className="owner-welcome-image">🚜</div>
        </section>

        {/* EQUIPMENT MANAGEMENT */}
        <section className="owner-section">
          <div className="owner-section-header">
            <div>
              <h2>Equipment Management</h2>
              <p>Manage your equipment listings.</p>
            </div>
          </div>

          <div className="owner-equipment-actions">

            <div className="owner-action-card">
              <div className="owner-action-icon">🚜</div>
              <h3>My Equipment</h3>
              <p>View, update and manage all your listed equipment.</p>

              <button
                type="button"
                onClick={() => navigate("/owner/equipment")}
              >
                View My Equipment →
              </button>
            </div>

            <div className="owner-action-card">
              <div className="owner-action-icon">➕</div>
              <h3>Add Equipment</h3>
              <p>Register new tractors and agricultural machinery.</p>

              <button
                type="button"
                onClick={() => navigate("/owner/equipment/add")}
              >
                Add New Equipment →
              </button>
            </div>

          </div>
        </section>

        {/* BUSINESS OVERVIEW */}
        <section className="owner-section">
          <h2>Business Overview</h2>

          <div className="owner-stats-grid">

            <div className="owner-stat-card">
              <div className="owner-stat-icon green">🚜</div>
              <div>
                <p>Total Equipment</p>
                <h3>—</h3>
                <small>Connect equipment API to load</small>
              </div>
            </div>

            <div className="owner-stat-card">
              <div className="owner-stat-icon blue">📅</div>
              <div>
                <p>Total Bookings</p>
                <h3>—</h3>
                <small>Connect booking API to load</small>
              </div>
            </div>

            <div className="owner-stat-card">
              <div className="owner-stat-icon orange">⏳</div>
              <div>
                <p>Pending Requests</p>
                <h3>—</h3>
                <small>Connect booking API to load</small>
              </div>
            </div>

            <div className="owner-stat-card">
              <div className="owner-stat-icon purple">💰</div>
              <div>
                <p>Total Earnings</p>
                <h3>—</h3>
                <small>Connect payment API to load</small>
              </div>
            </div>

          </div>
        </section>

        {/* QUICK ACTIONS */}
        <section className="owner-section">
          <h2>Quick Actions</h2>

          <div className="owner-actions-grid">

            <button
              type="button"
              className="owner-action-card"
              onClick={() => navigate("/owner/equipment/add")}
            >
              <span>➕</span>
              <h3>Add Equipment</h3>
              <p>List a tractor or agricultural machine.</p>
            </button>

            <button
              type="button"
              className="owner-action-card"
              onClick={() => navigate("/owner/equipment")}
            >
              <span>🚜</span>
              <h3>Manage Equipment</h3>
              <p>View and update your equipment listings.</p>
            </button>

            <button
              type="button"
              className="owner-action-card"
              onClick={() => navigate("/owner/bookings")}
            >
              <span>📅</span>
              <h3>Manage Bookings</h3>
              <p>View customer booking requests.</p>
            </button>

            <button
              type="button"
              className="owner-action-card"
              onClick={() => navigate("/owner/chat")}
            >
              <span>💬</span>
              <h3>Messages</h3>
              <p>Read farmer messages and reply to customers.</p>
            </button>

            <button
              type="button"
              className="owner-action-card"
              onClick={() => navigate("/owner/profile")}
            >
              <span>👤</span>
              <h3>Update Profile</h3>
              <p>Manage your account information.</p>
            </button>

          </div>
        </section>

        {/* FOOTER */}
        <footer className="owner-footer">
          © {new Date().getFullYear()} TractorNow. All rights reserved.
        </footer>

      </main>
    </div>
  );
};

export default OwnerDashboard;
