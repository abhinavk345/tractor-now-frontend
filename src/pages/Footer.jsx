
import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getConversations } from "../../services/ChatService";

const Footer = ({ t, setSearchText, focusHomeSearch }) => {
  const navigate = useNavigate();
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const loadedRef = useRef(false);

  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    getConversations()
      .then((response) => {
        const list = Array.isArray(response) ? response :
          Array.isArray(response?.data) ? response.data : [];
        setUnreadChatCount(list.reduce((sum, item) => sum + Number(item.unreadCount || 0), 0));
      })
      .catch((error) => console.error("Unable to load chat badge count:", error));
  }, []);

  return (
    <nav className="bottom-navigation">
      <button
        type="button"
        className="bottom-nav-item active"
        onClick={() => navigate("/farmer/home")}
      >
        <span>🏠</span>
        <small>{t("navigation.home")}</small>
      </button>

      <button
        type="button"
        className="bottom-nav-item"
        onClick={() => {
          setSearchText("");
          focusHomeSearch();
        }}
      >
        <span>🔍</span>
        <small>{t("navigation.search")}</small>
      </button>

      <button
        type="button"
        className="bottom-nav-item"
        onClick={() => navigate("/bookings")}
      >
        <span>📅</span>
        <small>{t("navigation.bookings")}</small>
      </button>

      <button
        type="button"
        className="bottom-nav-item"
        onClick={() => navigate("/chat")}
        aria-label={`${t("navigation.chat")}${unreadChatCount > 0 ? `, ${unreadChatCount} unread` : ""}`}
      >
        <span style={{ position: "relative", display: "inline-flex" }}>
          💬
          {unreadChatCount > 0 && (
            <span style={{ position: "absolute", top: -8, right: -12, minWidth: 17, height: 17, padding: "0 4px", borderRadius: 999, background: "#e53935", color: "#fff", fontSize: 10, fontWeight: 700, lineHeight: "17px", textAlign: "center" }}>
              {unreadChatCount > 99 ? "99+" : unreadChatCount}
            </span>
          )}
        </span>
        <small>{t("navigation.chat")}</small>
      </button>

      <button
        type="button"
        className="bottom-nav-item"
        onClick={() => navigate("/farmer/profile")}
      >
        <span>👤</span>
        <small>{t("navigation.profile")}</small>
      </button>
    </nav>
  );
};

export default Footer;
