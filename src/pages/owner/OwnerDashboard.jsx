import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Swal from "sweetalert2";

import "./OwnerDashboard.css";

import api from "../../services/AuthService";
import { getOwnerBookings } from "../../services/bookingService";
import { getOwnerEarnings } from "../../services/ownerEarningsService";
import { getMediaFilesByCategory } from "../../services/MediaService";
import MediaImage from "../../components/media/MediaImage";
import {
  Tractor,
  UserRound,
  CalendarCheck,
  Clock,
  IndianRupee,
  PlusCircle,  
  MessageCircle,
} from "lucide-react";
// Read logged-in user
const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    return {};
  }
};

// Normalize API responses into arrays
const normalizeArray = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.content)) return payload.content;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.files)) return payload.files;
  return [];
};

// Format currency
const formatCurrency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

// Get media filename without extension
const getFileName = (media) =>
  String(media?.fileName || media?.name || "")
    .split("/")
    .pop()
    .split(".")[0]
    .toUpperCase();

// Check whether media is an image
const isImageMedia = (media) => {
  const type = String(
    media?.fileType || media?.contentType || "",
  ).toLowerCase();

  const filePath = String(
    media?.fileName || media?.fileUrl || "",
  ).toLowerCase();

  return (
    type.startsWith("image/") ||
    /\.(jpg|jpeg|png|webp|gif|avif)(\?.*)?$/i.test(filePath)
  );
};

// Extract total count from paginated or array responses
const getTotalCount = (payload, list) => {
  const count =
    payload?.totalElements ??
    payload?.totalCount ??
    payload?.total ??
    payload?.data?.totalElements ??
    payload?.data?.totalCount;

  return count !== undefined && count !== null
    ? Number(count) || 0
    : list.length;
};

const OwnerDashboard = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const user = useMemo(() => getStoredUser(), []);

  const ownerName = user.fullName || user.name || "Equipment Owner";

  const ownerPhoto =
    user.profileImage ||
    user.profilePhoto ||
    user.imageUrl ||
    user.photoUrl ||
    null;

  const [photoError, setPhotoError] = useState(false);

  const [stats, setStats] = useState({
    totalEquipment: 0,
    totalBookings: 0,
    pendingRequests: 0,
    totalEarnings: 0,
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [apiErrors, setApiErrors] = useState([]);

  const [branding, setBranding] = useState({
    logo: null,
    banners: [],
  });

  const [activeSlide, setActiveSlide] = useState(0);
  const [lastUpdated, setLastUpdated] = useState(null);

  // ------------------------------------------
  // LOAD DASHBOARD STATISTICS
  // ------------------------------------------

  const loadDashboardStats = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setApiErrors([]);

    const errors = [];

    try {
      const results = await Promise.allSettled([
        api.get("/equipment/owner/my-equipment"),
        getOwnerBookings(),
        getOwnerEarnings(),
      ]);

      // EQUIPMENT
      let totalEquipment = 0;

      if (results[0].status === "fulfilled") {
        const payload = results[0].value?.data;
        const equipmentList = normalizeArray(payload);

        totalEquipment = getTotalCount(payload, equipmentList);
      } else {
        errors.push("Equipment information could not be loaded.");
        console.error("Equipment API error:", results[0].reason);
      }

      // BOOKINGS
      let totalBookings = 0;
      let pendingRequests = 0;

      if (results[1].status === "fulfilled") {
        const bookings = normalizeArray(results[1].value);

        totalBookings = bookings.length;

        pendingRequests = bookings.filter((booking) => {
          const status = String(
            booking.status ||
              booking.bookingStatus ||
              booking.booking_status ||
              "",
          )
            .trim()
            .toUpperCase();

          return status === "PENDING" || status === "REQUESTED";
        }).length;
      } else {
        errors.push("Booking information could not be loaded.");
        console.error("Booking API error:", results[1].reason);
      }

      // EARNINGS
      let totalEarnings = 0;

      if (results[2].status === "fulfilled") {
        const payload = results[2].value;

        const earningsData =
          payload?.data && !Array.isArray(payload.data)
            ? payload.data
            : payload;

        totalEarnings = Number(earningsData?.totalEarnings) || 0;
      } else {
        errors.push("Earnings information could not be loaded.");
        console.error("Earnings API error:", results[2].reason);
      }

      setStats({
        totalEquipment,
        totalBookings,
        pendingRequests,
        totalEarnings,
      });

      setApiErrors(errors);
      setLastUpdated(new Date());
    } catch (error) {
      console.error("Dashboard loading error:", error);
      setApiErrors(["Unable to load dashboard information."]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Load statistics when dashboard opens
  useEffect(() => {
    loadDashboardStats();
  }, [loadDashboardStats]);

  // ------------------------------------------
  // LOAD BRANDING MEDIA FROM DATABASE
  // ------------------------------------------

  useEffect(() => {
    let active = true;

    const loadBranding = async () => {
      try {
        const response = await getMediaFilesByCategory("BRANDING");

        const mediaList = normalizeArray(response).filter(isImageMedia);

        const logo = mediaList.find((item) => {
          const key = String(item.mediaKey || "").toUpperCase();

          return key === "APP_LOGO" || getFileName(item) === "APP_LOGO";
        });

        const banners = mediaList.filter((item) => item.id !== logo?.id);

        if (active) {
          setBranding({
            logo: logo || null,
            banners,
          });

          setActiveSlide(0);
        }
      } catch (error) {
        console.error("Branding media loading error:", error);
      }
    };

    loadBranding();

    return () => {
      active = false;
    };
  }, []);

  // ------------------------------------------
  // BANNER CAROUSEL
  // ------------------------------------------

  useEffect(() => {
    if (branding.banners.length <= 1) return;

    const timer = setInterval(() => {
      setActiveSlide((previous) => (previous + 1) % branding.banners.length);
    }, 5000);

    return () => clearInterval(timer);
  }, [branding.banners.length]);

  const nextSlide = () => {
    if (!branding.banners.length) return;

    setActiveSlide((previous) => (previous + 1) % branding.banners.length);
  };

  const previousSlide = () => {
    if (!branding.banners.length) return;

    setActiveSlide(
      (previous) =>
        (previous - 1 + branding.banners.length) % branding.banners.length,
    );
  };

  // ------------------------------------------
  // AVATAR
  // ------------------------------------------

  const renderOwnerAvatar = () => {
    if (ownerPhoto && !photoError) {
      return (
        <img
          src={ownerPhoto}
          alt={ownerName}
          onError={() => setPhotoError(true)}
        />
      );
    }

    return (
      <span className="owner-avatar-fallback">
        {ownerName.charAt(0).toUpperCase()}
      </span>
    );
  };

  // ------------------------------------------
  // LOGOUT
  // ------------------------------------------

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

  // ------------------------------------------
  // SIDEBAR NAVIGATION
  // ------------------------------------------

  const menuItems = [
    { label: "Dashboard", path: "/owner/dashboard" },
    { label: "My Equipment", path: "/owner/equipment" },
    { label: "Add Equipment", path: "/owner/equipment/add" },
    { label: "Bookings", path: "/owner/bookings" },
    { label: "Chat", path: "/owner/chat" },
    { label: "Earnings", path: "/owner/earnings" },
    { label: "My Profile", path: "/owner/profile" },
  ];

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
      location.pathname === path || location.pathname.startsWith(path + "/")
    );
  };

  // ------------------------------------------
  // DASHBOARD STAT CARDS
  // ------------------------------------------

  const statCards = [
    {
      title: "Total Equipment",
      value: stats.totalEquipment,
      icon: Tractor,
      color: "green",
      description: "View all your equipment",
      path: "/owner/equipment",
    },
    {
      title: "Total Bookings",
      value: stats.totalBookings,
      icon: CalendarCheck,
      color: "blue",
      description: "View all your bookings",
      path: "/owner/bookings",
    },
    {
      title: "Pending Requests",
      value: stats.pendingRequests,
      icon: Clock,
      color: "orange",
      description: "Review pending requests",
      path: "/owner/bookings",
    },
    {
      title: "Total Earnings",
      value: formatCurrency(stats.totalEarnings),
      icon: IndianRupee,
      color: "purple",
      description: "View your earnings",
      path: "/owner/earnings",
    },
  ];

  // ------------------------------------------
  // JSX
  // ------------------------------------------

  return (
    <div className="owner-dashboard">
      {/* SIDEBAR */}
      <aside className="owner-sidebar">
        <button
          type="button"
          className="owner-brand"
          onClick={() => navigate("/owner/dashboard")}
          aria-label="Go to Owner Dashboard"
        >
          {branding.logo ? (
            <MediaImage
              media={branding.logo}
              alt="TractorNow Logo"
              className="owner-brand-logo"
            />
          ) : (
            <span>TractorNow</span>
          )}
        </button>

        {/* OWNER PROFILE */}
        <button
          type="button"
          className="owner-sidebar-profile"
          onClick={() => navigate("/owner/profile")}
        >
          <div className="owner-avatar">{renderOwnerAvatar()}</div>

          <div className="owner-sidebar-profile-info">
            <h3>{ownerName}</h3>
            <p>Equipment Owner</p>
          </div>
        </button>

        {/* SIDEBAR MENU */}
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
                <span>{item.label}</span>
                {active && <span className="owner-active-indicator" />}
              </button>
            );
          })}
        </nav>

        <button type="button" className="owner-logout" onClick={handleLogout}>
          Logout
        </button>
      </aside>

      {/* MAIN CONTENT */}
      <main className="owner-main">
        {/* BANNER CAROUSEL */}
        {branding.banners.length > 0 && (
          <section className="owner-banner-section">
            <div className="owner-banner-carousel">
              {branding.banners.map((banner, index) => (
                <div
                  key={banner.id || index}
                  className={`owner-banner-slide ${
                    index === activeSlide ? "active" : ""
                  }`}
                >
                  {index === activeSlide && (
                    <MediaImage
                      media={banner}
                      alt={banner.title || "TractorNow banner"}
                      className="owner-banner-image"
                    />
                  )}
                </div>
              ))}

              {branding.banners.length > 1 && (
                <>
                  <button
                    type="button"
                    className="owner-banner-prev"
                    onClick={previousSlide}
                    aria-label="Previous banner"
                  >
                    ‹
                  </button>

                  <button
                    type="button"
                    className="owner-banner-next"
                    onClick={nextSlide}
                    aria-label="Next banner"
                  >
                    ›
                  </button>

                  <div className="owner-banner-dots">
                    {branding.banners.map((banner, index) => (
                      <button
                        type="button"
                        key={banner.id || index}
                        className={index === activeSlide ? "active" : ""}
                        onClick={() => setActiveSlide(index)}
                        aria-label={`Show banner ${index + 1}`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          </section>
        )}

        {/* OWNER DASHBOARD HEADER */}
        <header className="owner-header">
          <div>
            <h1>Owner Dashboard</h1>
            <p>Manage your agricultural equipment business.</p>
          </div>

          <div className="owner-header-right">
            <span className="owner-status">Owner Account</span>

            <button
              type="button"
              className="owner-header-avatar"
              onClick={() => navigate("/owner/profile")}
              title="My Profile"
              aria-label="Open My Profile"
            >
              {renderOwnerAvatar()}
            </button>
          </div>
        </header>

        {/* WELCOME SECTION */}
        <section className="owner-welcome">
          <div>
            <h2>Welcome, {ownerName}!</h2>

            <p>
              Manage your equipment, track bookings and grow your business with
              TractorNow.
            </p>

            <button
              type="button"
              onClick={() => navigate("/owner/equipment/add")}
            >
              Add Your Equipment
            </button>
          </div>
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
              <h3>My Equipment</h3>
              <p>View, update and manage all your listed equipment.</p>

              <button
                type="button"
                onClick={() => navigate("/owner/equipment")}
              >
                View My Equipment
              </button>
            </div>

            <div className="owner-action-card">
              <h3>Add Equipment</h3>
              <p>Register new tractors and agricultural machinery.</p>

              <button
                type="button"
                onClick={() => navigate("/owner/equipment/add")}
              >
                Add New Equipment
              </button>
            </div>
          </div>
        </section>

        {/* BUSINESS OVERVIEW */}
        <section className="owner-section">
          <div className="owner-section-header">
            <div>
              <h2>Business Overview</h2>
              <p>Your account statistics and business performance.</p>
            </div>

            <button
              type="button"
              className="owner-refresh-button"
              onClick={() => loadDashboardStats(true)}
              disabled={refreshing}
              title="Refresh dashboard statistics"
            >
              <span className={refreshing ? "owner-refresh-spinning" : ""}>
                ↻
              </span>

              {refreshing ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          {apiErrors.length > 0 && (
            <div className="owner-dashboard-error">
              {apiErrors.map((message, index) => (
                <p key={index}>{message}</p>
              ))}

              <small>
                Values for failed requests are displayed as 0. Try refreshing.
              </small>
            </div>
          )}

          <div className="owner-stats-grid">
            {statCards.map((card) => {
              const StatIcon = card.icon;

              return (
                <button
                  type="button"
                  key={card.title}
                  className="owner-stat-card owner-stat-clickable"
                  onClick={() => navigate(card.path)}
                  title={`Open ${card.title}`}
                >
                  <div className={`owner-stat-icon ${card.color}`}>
                    <StatIcon size={25} strokeWidth={2} />
                  </div>

                  <div className="owner-stat-content">
                    <p>{card.title}</p>

                    <h3>{loading ? "..." : card.value}</h3>

                    <small>{card.description}</small>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="owner-last-updated">
            {lastUpdated
              ? `Last updated: ${lastUpdated.toLocaleTimeString("en-IN")}`
              : loading
                ? "Loading dashboard information..."
                : "Dashboard information"}
          </div>
        </section>

        {/* QUICK ACTIONS */}
        <section className="owner-section">
          <h2>Quick Actions</h2>

          <div className="owner-actions-grid">
            {/* Add Equipment */}
            <button
              type="button"
              className="owner-action-card"
              onClick={() => navigate("/owner/equipment/add")}
            >
              <div className="owner-action-icon green">
                <PlusCircle size={26} strokeWidth={2} />
              </div>

              <div className="owner-action-content">
                <h3>Add Equipment</h3>
                <p>List a tractor or agricultural machine.</p>
              </div>
            </button>

            {/* Manage Equipment */}
            <button
              type="button"
              className="owner-action-card"
              onClick={() => navigate("/owner/equipment")}
            >
              <div className="owner-action-icon blue">
                <Tractor size={26} strokeWidth={2} />
              </div>

              <div className="owner-action-content">
                <h3>Manage Equipment</h3>
                <p>View and update your equipment listings.</p>
              </div>
            </button>

            {/* Manage Bookings */}
            <button
              type="button"
              className="owner-action-card"
              onClick={() => navigate("/owner/bookings")}
            >
              <div className="owner-action-icon orange">
                <CalendarCheck size={26} strokeWidth={2} />
              </div>

              <div className="owner-action-content">
                <h3>Manage Bookings</h3>
                <p>View customer booking requests.</p>
              </div>
            </button>

            {/* Messages */}
            <button
              type="button"
              className="owner-action-card"
              onClick={() => navigate("/owner/chat")}
            >
              <div className="owner-action-icon purple">
                <MessageCircle size={26} strokeWidth={2} />
              </div>

              <div className="owner-action-content">
                <h3>Messages</h3>
                <p>Read farmer messages and reply to customers.</p>
              </div>
            </button>

            {/* Update Profile */}
            <button
              type="button"
              className="owner-action-card"
              onClick={() => navigate("/owner/profile")}
            >
              <div className="owner-action-icon teal">
                <UserRound size={26} strokeWidth={2} />
              </div>

              <div className="owner-action-content">
                <h3>Update Profile</h3>
                <p>Manage your account information.</p>
              </div>
            </button>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="owner-footer">
          © {new Date().getFullYear()} Develop by Abhinav Kumar # TractorNow. All rights reserved.
        </footer>
      </main>
    </div>
  );
};

export default OwnerDashboard;
