import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Login from "./auth/Login";
import FarmerRegister from "./auth/FarmerRegister";
import OwnerRegister from "./auth/OwnerRegister";
import FarmerHome from "./pages/farmer/FarmerHome";
import ForgotPassword from "./pages/ForgotPassword";
import GoogleCompleteProfile from "./auth/GoogleCompleteProfile";
import OwnerDashboard from "./pages/owner/OwnerDashboard";

const OwnerProtectedRoute = ({ children }) => {
  const token = localStorage.getItem("token");

  let user = {};

  try {
    user = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    user = {};
  }

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== "EQUIPMENT_OWNER" && user.role !== "OWNER") {
    return <Navigate to="/login" replace />;
  }

  return children;
};

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />

        <Route path="/login" element={<Login />} />

        <Route path="/register/farmer" element={<FarmerRegister />} />

        <Route path="/forgot-password" element={<ForgotPassword />} />

        <Route path="/register/owner" element={<OwnerRegister />} />

        <Route path="/farmer/home" element={<FarmerHome />} />

        <Route
          path="/owner/dashboard"
          element={
            <OwnerProtectedRoute>
              <OwnerDashboard />
            </OwnerProtectedRoute>
          }
        />

        <Route
          path="/google/complete-profile"
          element={<GoogleCompleteProfile />}
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
