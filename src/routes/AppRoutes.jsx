import React from "react";
import { Routes, Route } from "react-router-dom";
import MediaTest from "../pages/test/MediaTest";

import Login from "../auth/Login";
import FarmerRegister from "../auth/FarmerRegister";
import OwnerRegister from "../auth/OwnerRegister";
import FarmerHome from "../pages/farmer/FarmerHome";
import GoogleCompleteProfile from "../../project/src/auth/GoogleCompleteProfile";

const AppRoutes = () => {
  return (
    <Routes>

      {/* Authentication */}

      <Route
        path="/"
        element={<Login />}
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
        path="/register/owner"
        element={<OwnerRegister />}
      />

      {/* Farmer */}

      <Route
        path="/farmer/home"
        element={<FarmerHome />}
      />

      {/* Temporary */}

      <Route
        path="/owner/dashboard"
        element={<h1>Owner Dashboard</h1>}
      />
      <Route
        path="/google/complete-profile"
        element={<GoogleCompleteProfile />}
      />

        <Route
  path="/test/media"
  element={<MediaTest />}
/>

    </Routes>
  );
};

export default AppRoutes;