import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Login from "./auth/Login";
import FarmerRegister from "./auth/FarmerRegister";
import OwnerRegister from "./auth/OwnerRegister";
import FarmerHome from "./pages/farmer/FarmerHome";
import ForgotPassword from "./pages/ForgotPassword";
import GoogleCompleteProfile from "../project/src/auth/GoogleCompleteProfile";
import VerifyGoogleEmail from "../src/auth/VerifyGoogleEmail";

function App() {
  return (
    <BrowserRouter>
      <Routes>

        <Route
          path="/"
          element={<Navigate to="/login" replace />}
        />

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/register/farmer"
          element={<FarmerRegister />}
        />

        <Route
          path="/forgot-password"
          element={<ForgotPassword />}
        />

        <Route
          path="/register/owner"
          element={<OwnerRegister />}
        />

        <Route
          path="/farmer/home"
          element={<FarmerHome />}
        />

        <Route
          path="/owner/dashboard"
          element={
            <div>Owner Dashboard</div>
          }
        />

        <Route
        path="/google/complete-profile"
        element={<GoogleCompleteProfile />}
      />

<Route
  path="/verify-email"
  element={<VerifyGoogleEmail />}
/>

      </Routes>
    </BrowserRouter>
  );
}

export default App;