
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Login from "./auth/Login";
import FarmerRegister from "./auth/FarmerRegister";
import OwnerRegister from "./auth/OwnerRegister";
import FarmerHome from "./pages/farmer/FarmerHome";
import OwnerDashboard from "./pages/owner/OwnerDashboard";
import ForgotPassword from "./pages/ForgotPassword";
import GoogleCompleteProfile from "./auth/GoogleCompleteProfile.jsx";
import VerifyGoogleEmail from "./auth/VerifyGoogleEmail";

// Protect owner dashboard
const OwnerProtectedRoute = ({ children }) => {
  const token = localStorage.getItem("token");

  let user = {};

  try {
    user = JSON.parse(localStorage.getItem("user") || "{}");
  } catch (error) {
    console.error("Invalid user data:", error);
  }

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (
    user.role !== "EQUIPMENT_OWNER" &&
    user.role !== "OWNER"
  ) {
    return <Navigate to="/login" replace />;
  }

  return children;
};

function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* Default route */}
        <Route
          path="/"
          element={<Navigate to="/login" replace />}
        />

        {/* Authentication */}
        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/register/farmer"
          element={<FarmerRegister />}
        />

        <Route
          path="/register/owner"
          element={<OwnerRegister />}
        />

        <Route
          path="/forgot-password"
          element={<ForgotPassword />}
        />

        {/* Farmer Dashboard */}
        <Route
          path="/farmer/home"
          element={<FarmerHome />}
        />

        {/* Owner Dashboard */}
        <Route
          path="/owner/dashboard"
          element={
            <OwnerProtectedRoute>
              <OwnerDashboard />
            </OwnerProtectedRoute>
          }
        />

        {/* Google Authentication */}
        <Route
          path="/google/complete-profile"
          element={<GoogleCompleteProfile />}
        />

        <Route
          path="/verify-email"
          element={<VerifyGoogleEmail />}
        />

        {/* Unknown routes */}
        <Route
          path="*"
          element={<Navigate to="/login" replace />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;