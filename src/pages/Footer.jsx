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
        >
          <span>💬</span>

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