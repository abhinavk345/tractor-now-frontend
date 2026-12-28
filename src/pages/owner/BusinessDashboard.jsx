
import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Package,
  Layers,
  AlertTriangle,
  ShoppingBag,
  CalendarCheck,
  IndianRupee,
  MessageCircle,
  UserRound,
  ArrowUpRight,
  Store,
} from "lucide-react";
import "./BusinessDashboard.css";

const BUSINESS_CONFIG = {
  khad: {
    name: "Khad & Beej",
    subtitle: "Manage your agricultural inputs business.",
    icon: "🌱",
    theme: "khad",
    description:
      "Manage fertilizers, seeds, pesticides and other agricultural products from one place.",
    categories: [
      { name: "Fertilizers", icon: "🌿", description: "Urea, DAP, NPK and potash" },
      { name: "Seeds", icon: "🌾", description: "Crop and vegetable seeds" },
      { name: "Pesticides", icon: "🧴", description: "Crop protection products" },
      { name: "Agricultural Supplies", icon: "🚜", description: "Other farming essentials" },
    ],
  },

  medicine: {
    name: "Medicine",
    subtitle: "Manage your medicine store.",
    icon: "💊",
    theme: "medicine",
    description:
      "Organize medicine categories, product information and store operations.",
    categories: [
      { name: "Tablets & Capsules", icon: "💊", description: "Tablet and capsule products" },
      { name: "Syrups", icon: "🧪", description: "Liquid medicine products" },
      { name: "First Aid", icon: "🩹", description: "First-aid supplies" },
      { name: "Healthcare", icon: "🩺", description: "General healthcare products" },
    ],
  },

  kirana: {
    name: "Kirana Store",
    subtitle: "Manage your grocery and daily essentials business.",
    icon: "🛒",
    theme: "kirana",
    description:
      "Organize grocery products, household essentials and store operations.",
    categories: [
      { name: "Grocery", icon: "🌾", description: "Rice, flour, pulses and grains" },
      { name: "Food & Snacks", icon: "🍪", description: "Packaged food and snacks" },
      { name: "Household", icon: "🧹", description: "Cleaning and household items" },
      { name: "Personal Care", icon: "🧴", description: "Daily personal care essentials" },
    ],
  },
};

const BusinessDashboard = ({ business = "khad" }) => {
  const navigate = useNavigate();

  const config = BUSINESS_CONFIG[business] || BUSINESS_CONFIG.khad;

  const metrics = [
    {
      title: "Products",
      value: "—",
      description: "Product data not connected",
      icon: Package,
    },
    {
      title: "Categories",
      value: config.categories.length,
      description: "Available dashboard categories",
      icon: Layers,
    },
    {
      title: "Stock Alerts",
      value: "—",
      description: "Inventory data not connected",
      icon: AlertTriangle,
    },
    {
      title: "Orders",
      value: "—",
      description: "Order data not connected",
      icon: ShoppingBag,
    },
  ];

  const commonActions = [
    {
      title: "Bookings",
      description: "View and manage customer bookings.",
      icon: CalendarCheck,
      path: "/owner/bookings",
    },
    {
      title: "Earnings",
      description: "View your earnings information.",
      icon: IndianRupee,
      path: "/owner/earnings",
    },
    {
      title: "Messages",
      description: "Communicate with your customers.",
      icon: MessageCircle,
      path: "/owner/chat",
    },
    {
      title: "My Profile",
      description: "Manage your owner account.",
      icon: UserRound,
      path: "/owner/profile",
    },
  ];

  return (
    <main
      className={`business-dashboard business-dashboard-${config.theme}`}
    >
      <section className="business-dashboard-heading">
        <div>
          <span className="business-dashboard-eyebrow">
            <Store size={15} />
            BUSINESS MANAGEMENT
          </span>

          <h1>
            <span className="business-heading-icon">{config.icon}</span>
            {config.name} Dashboard
          </h1>

          <p>{config.subtitle}</p>
        </div>

        <div className="business-dashboard-status">
          <span className="business-status-dot" />
          Selected Business
        </div>
      </section>

      <section className="business-welcome">
        <div className="business-welcome-content">
          <span className="business-welcome-label">
            YOUR BUSINESS WORKSPACE
          </span>

          <h2>Welcome to {config.name}!</h2>

          <p>{config.description}</p>
        </div>

        <div className="business-welcome-art" aria-hidden="true">
          {config.icon}
        </div>
      </section>

      <section className="business-section">
        <div className="business-section-heading">
          <div>
            <h2>Business Overview</h2>
            <p>Your business management summary.</p>
          </div>
        </div>

        <div className="business-metrics-grid">
          {metrics.map((metric) => {
            const Icon = metric.icon;

            return (
              <article className="business-metric-card" key={metric.title}>
                <div className="business-metric-icon">
                  <Icon size={23} />
                </div>

                <div>
                  <span>{metric.title}</span>
                  <h3>{metric.value}</h3>
                  <small>{metric.description}</small>
                </div>
              </article>
            );
          })}
        </div>

        <p className="business-integration-note">
          Product, inventory and order figures will appear here after the
          corresponding backend APIs are connected.
        </p>
      </section>

      <section className="business-section">
        <div className="business-section-heading">
          <div>
            <h2>Product Categories</h2>
            <p>Categories relevant to your selected business.</p>
          </div>
        </div>

        <div className="business-category-grid">
          {config.categories.map((category) => (
            <article className="business-category-card" key={category.name}>
              <span className="business-category-icon">
                {category.icon}
              </span>

              <div>
                <h3>{category.name}</h3>
                <p>{category.description}</p>
              </div>

              <ArrowUpRight
                className="business-category-arrow"
                size={19}
              />
            </article>
          ))}
        </div>
      </section>

      <section className="business-section">
        <div className="business-section-heading">
          <div>
            <h2>Business Management</h2>
            <p>Access your existing owner account features.</p>
          </div>
        </div>

        <div className="business-actions-grid">
          {commonActions.map((action) => {
            const Icon = action.icon;

            return (
              <button
                type="button"
                className="business-action-card"
                key={action.path}
                onClick={() => navigate(action.path)}
              >
                <span className="business-action-icon">
                  <Icon size={23} />
                </span>

                <span className="business-action-text">
                  <strong>{action.title}</strong>
                  <small>{action.description}</small>
                </span>

                <ArrowUpRight size={19} />
              </button>
            );
          })}
        </div>
      </section>

      <footer className="business-dashboard-footer">
        © {new Date().getFullYear()} TractorNow. All rights reserved.
      </footer>
    </main>
  );
};

export default BusinessDashboard;
