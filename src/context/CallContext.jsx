
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import { useLocation } from "react-router-dom";
import useWebRTCCall from "../hooks/useWebRTCCall";
import CallPanel from "../components/chat/CallPanel";


const CallContext = createContext(null);

export const CallProvider = ({ children }) => {
  const location = useLocation();
  const [token, setToken] = useState(
    () => localStorage.getItem("token")
  );

  // Refresh authentication state after navigation.
  useEffect(() => {
    setToken(localStorage.getItem("token"));
  }, [location.pathname]);

  // One WebRTC instance for the entire application.
  const call = useWebRTCCall({
    enabled: Boolean(token),
  });

  // Disconnect only when the user logs out.
  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === "token") {
        setToken(event.newValue);
      }
    };

    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  return (
    <CallContext.Provider value={call}>
      {children}

      {/* Global call interface - independent of current route */}
      {token && <CallPanel call={call} />}
    </CallContext.Provider>
  );
};

export const useCall = () => {
  const context = useContext(CallContext);

  if (!context) {
    throw new Error(
      "useCall must be used inside CallProvider"
    );
  }

  return context;
};
