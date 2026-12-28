
import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";

const INACTIVITY_LIMIT = 10 * 60 * 1000;
const ACTIVITY_KEY = "tractorNowLastActivity";

const getUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
};

export default function SessionTimeout() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    let timeoutId;

    const logout = () => {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      localStorage.removeItem(ACTIVITY_KEY);

      navigate("/login", {
        replace: true,
        state: { sessionExpired: true },
      });
    };

    const authenticated = () =>
      Boolean(localStorage.getItem("token") && getUser());

    const checkSession = () => {
      if (!authenticated()) return;

      const lastActivity = Number(
        localStorage.getItem(ACTIVITY_KEY)
      );

      if (
        !lastActivity ||
        Date.now() - lastActivity >= INACTIVITY_LIMIT
      ) {
        logout();
      }
    };

    const resetTimer = () => {
      if (!authenticated()) {
        clearTimeout(timeoutId);
        return;
      }

      localStorage.setItem(ACTIVITY_KEY, String(Date.now()));

      clearTimeout(timeoutId);

      timeoutId = setTimeout(logout, INACTIVITY_LIMIT);
    };

    const events = [
      "mousedown",
      "mousemove",
      "keydown",
      "scroll",
      "touchstart",
      "click",
    ];

    // Only register activity while authenticated.
    const handleActivity = () => {
      if (authenticated()) resetTimer();
    };

    if (authenticated()) {
      const previousActivity = Number(
        localStorage.getItem(ACTIVITY_KEY)
      );

      if (
        previousActivity &&
        Date.now() - previousActivity >= INACTIVITY_LIMIT
      ) {
        logout();
      } else {
        resetTimer();
      }
    }

    events.forEach((event) =>
      window.addEventListener(event, handleActivity, {
        passive: true,
      })
    );

    const handleStorage = (event) => {
      if (event.key === ACTIVITY_KEY) {
        clearTimeout(timeoutId);

        if (authenticated()) {
          const lastActivity = Number(event.newValue);

          if (
            !lastActivity ||
            Date.now() - lastActivity >= INACTIVITY_LIMIT
          ) {
            logout();
          } else {
            timeoutId = setTimeout(
              logout,
              INACTIVITY_LIMIT - (Date.now() - lastActivity)
            );
          }
        }
      }

      if (event.key === "token" && !event.newValue) {
        logout();
      }
    };

    window.addEventListener("storage", handleStorage);

    const intervalId = window.setInterval(checkSession, 5000);

    return () => {
      clearTimeout(timeoutId);
      clearInterval(intervalId);

      events.forEach((event) =>
        window.removeEventListener(event, handleActivity)
      );

      window.removeEventListener("storage", handleStorage);
    };
  }, [navigate, location.pathname]);

  return null;
}
