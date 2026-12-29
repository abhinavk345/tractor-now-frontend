import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Header from "./components/Header";
import SessionTimeout from "./components/auth/SessionTimeout";
import { CallProvider } from "./context/CallContext";
import MediaTest from "./pages/test/MediaTest";
import Login from "./auth/Login";
import FarmerRegister from "./auth/FarmerRegister";
import OwnerRegister from "./auth/OwnerRegister";
import GoogleCompleteProfile from "./auth/GoogleCompleteProfile";
import VerifyGoogleEmail from "./auth/VerifyGoogleEmail";

import Location from "./pages/farmer/Location";
import ForgotPassword from "./pages/ForgotPassword";
import EquipmentDetails from "./pages/equipment/EquipmentDetails";
import BookingPage from "./pages/booking/BookingPage";

import AiSupport from "./components/AiSupport.jsx";
import OwnerEquipment from "./pages/owner/OwnerEquipment";
import AddEquipment from "./pages/owner/AddEquipment";
import EditEquipment from "./pages/owner/EditEquipment";
import OwnerEarnings from "./pages/owner/OwnerEarnings";

import FarmerHome from "./pages/farmer/FarmerHome";
import FarmerBookings from "./pages/farmer/FarmerBookings";
import Chat from "./pages/farmer/Chat";
import Profile from "./pages/farmer/Profile";
import NotificationPage from "./pages/farmer/NotificationPage";

import OwnerBookings from "./pages/owner/OwnerBookings";
import OwnerProfile from "./pages/owner/OwnerProfile";
import OwnerDashboard from "./pages/owner/OwnerDashboard";
import OwnerChat from "./pages/owner/OwnerChat";

const getUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
};

const ProtectedRoute = ({ children, allowedRoles = [] }) => {
  const token = localStorage.getItem("token");
  const user = getUser();

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  const role = String(user.role || "").trim().toUpperCase();

  const normalizedRole =
    role === "OWNER" || role === "EQUIPMENT_OWNER"
      ? "EQUIPMENT_OWNER"
      : role;

  if (!allowedRoles.includes(normalizedRole)) {
    return <Navigate to="/login" replace />;
  }

  return children;
};

function NotFound() {
  return (
    <div style={{ padding: 40, textAlign: "center" }}>
      <h2>404 - Page Not Found</h2>
      <p>The requested page does not exist.</p>
      <a href="/farmer/home">Go Home</a>
    </div>
  );
}


function App() {
  return (
    <BrowserRouter>
      <CallProvider>
        <Header />

        <SessionTimeout />

        <Routes>
          {/* PUBLIC ROUTES */}

          <Route
            path="/"
            element={<Navigate to="/login" replace />}
          />

          <Route path="/login" element={<Login />} />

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

          <Route
            path="/google/complete-profile"
            element={<GoogleCompleteProfile />}
          />

          <Route
            path="/verify-email"
            element={<VerifyGoogleEmail />}
          />

          {/* FARMER ROUTES */}

          <Route
            path="/farmer/home"
            element={
              <ProtectedRoute allowedRoles={["FARMER"]}>
                <FarmerHome />
              </ProtectedRoute>
            }
          />

          <Route
            path="/bookings"
            element={
              <ProtectedRoute allowedRoles={["FARMER"]}>
                <FarmerBookings />
              </ProtectedRoute>
            }
          />

          <Route
            path="/booking/:equipmentId"
            element={
              <ProtectedRoute allowedRoles={["FARMER"]}>
                <BookingPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/chat"
            element={
              <ProtectedRoute allowedRoles={["FARMER"]}>
                <Chat />
              </ProtectedRoute>
            }
          />

          <Route
            path="/farmer/profile"
            element={
              <ProtectedRoute allowedRoles={["FARMER"]}>
                <Profile />
              </ProtectedRoute>
            }
          />

          <Route
            path="/profile"
            element={
              <Navigate to="/farmer/profile" replace />
            }
          />

          <Route
            path="/notifications"
            element={
              <ProtectedRoute allowedRoles={["FARMER"]}>
                <NotificationPage />
              </ProtectedRoute>
            }
          />

          {/* OWNER ROUTES */}

          <Route
            path="/owner/dashboard"
            element={
              <ProtectedRoute
                allowedRoles={["EQUIPMENT_OWNER"]}
              >
                <OwnerDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/owner/chat"
            element={
              <ProtectedRoute
                allowedRoles={["EQUIPMENT_OWNER"]}
              >
                <OwnerChat />
              </ProtectedRoute>
            }
          />

          <Route
            path="/owner/equipment"
            element={
              <ProtectedRoute
                allowedRoles={["EQUIPMENT_OWNER"]}
              >
                <OwnerEquipment />
              </ProtectedRoute>
            }
          />

          <Route
            path="/owner/equipment/add"
            element={
              <ProtectedRoute
                allowedRoles={["EQUIPMENT_OWNER"]}
              >
                <AddEquipment />
              </ProtectedRoute>
            }
          />

          <Route
            path="/owner/equipment/edit/:id"
            element={
              <ProtectedRoute
                allowedRoles={["EQUIPMENT_OWNER"]}
              >
                <EditEquipment />
              </ProtectedRoute>
            }
          />

          <Route
            path="/owner/bookings"
            element={
              <ProtectedRoute
                allowedRoles={["EQUIPMENT_OWNER"]}
              >
                <OwnerBookings />
              </ProtectedRoute>
            }
          />

          <Route
            path="/owner/earnings"
            element={
              <ProtectedRoute
                allowedRoles={["EQUIPMENT_OWNER"]}
              >
                <OwnerEarnings />
              </ProtectedRoute>
            }
          />

          <Route
            path="/owner/profile"
            element={
              <ProtectedRoute
                allowedRoles={["EQUIPMENT_OWNER"]}
              >
                <OwnerProfile />
              </ProtectedRoute>
            }
          />

          {/* OTHER ROUTES */}

          <Route
            path="/location"
            element={<Location />}
          />

          <Route
            path="/equipment/:id"
            element={<EquipmentDetails />}
          />

          <Route
            path="/test/media"
            element={<MediaTest />}
          />

          <Route path="*" element={<NotFound />} />
        </Routes>

        <AiSupport />
      </CallProvider>
    </BrowserRouter>
  );
}

export default App;
