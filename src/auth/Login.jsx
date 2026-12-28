import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Swal from "sweetalert2";

import { useLanguage } from "../context/LanguageContext";
import LanguageSwitcher from "../components/common/LanguageSwitcher";
import { loginUser } from "../services/AuthService";
import { GoogleLogin } from "@react-oauth/google";
import { googleLogin } from "../services/GoogleAuthService";

import "./Login.css";

const Login = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [role, setRole] = useState("farmer");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [facebookLoading, setFacebookLoading] = useState(false);

  // =========================================
  // COMMON NAVIGATION AFTER LOGIN
  // =========================================

  const navigateByRole = (userRole) => {
    const normalizedRole = String(userRole || "")
      .trim()
      .toUpperCase();

    if (normalizedRole === "OWNER" || normalizedRole === "EQUIPMENT_OWNER") {
      navigate("/owner/dashboard", { replace: true });
    } else if (normalizedRole === "FARMER") {
      navigate("/farmer/home", { replace: true });
    } else {
      console.error("Unknown user role:", userRole);

      Swal.fire({
        icon: "error",
        title: "Role Not Found",
        text: "Your account role could not be identified. Please contact support.",
      });
    }
  };

  // =========================================
  // GOOGLE / FACEBOOK OAUTH2 LOGIN
  // =========================================

  const handleSocialLogin = (provider) => {
    if (loading || googleLoading || facebookLoading) {
      return;
    }

    if (provider !== "google" && provider !== "facebook") {
      return;
    }

    if (provider === "google") {
      setGoogleLoading(true);
    } else {
      setFacebookLoading(true);
    }

    try {
      // OAuth2 endpoints are at the backend root,
      // not necessarily under /api.
      const configuredBaseUrl =
        import.meta.env.VITE_OAUTH2_BASE_URL ||
        import.meta.env.VITE_API_BASE_URL ||
        "http://localhost:8080";

      const backendUrl = configuredBaseUrl
        .trim()
        .replace(/\/+$/, "")
        .replace(/\/api$/i, "");

      const oauthUrl = new URL(
        `/oauth2/authorization/${provider}`,
        `${backendUrl}/`,
      );

      // Preserve selected user role.
      oauthUrl.searchParams.set("role", role);

      // Redirect browser to Spring Security OAuth2.
      window.location.assign(oauthUrl.toString());
    } catch (error) {
      console.error("Social login initialization error:", error);

      setGoogleLoading(false);
      setFacebookLoading(false);

      Swal.fire({
        icon: "error",
        title: "Unable to Continue",
        text: "Unable to connect to the authentication server.",
        confirmButtonColor: "#2e7d32",
      });
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setGoogleLoading(true);

    try {
      // 1. Validate Google credential
      if (!credentialResponse?.credential) {
        throw new Error("Google authentication credential is missing.");
      }

      // 2. Send Google credential to Spring Boot backend
      const result = await googleLogin(credentialResponse.credential);

      if (!result || !result.status) {
        throw new Error(
          result?.message || "Invalid response received from server.",
        );
      }

      // 3. Handle backend response
      switch (result.status) {
        // =====================================
        // EXISTING USER LOGIN SUCCESS
        // =====================================
        case "SUCCESS": {
          if (!result.token) {
            throw new Error("Authentication token is missing.");
          }

          localStorage.setItem("token", result.token);

          if (result.user) {
            localStorage.setItem("user", JSON.stringify(result.user));
          }

          window.dispatchEvent(new Event("tractor-user-updated"));

          await Swal.fire({
            icon: "success",
            title: "Login Successful!",
            text: "Welcome to TractorNow!",
            timer: 1500,
            showConfirmButton: false,
          });

          const userRole = result.user?.role;

          if (
            userRole === "OWNER" ||
            userRole === "EQUIPMENT_OWNER" ||
            userRole === "owner"
          ) {
            navigate("/owner/dashboard", { replace: true });
          } else {
            navigate("/farmer/home", { replace: true });
          }

          break;
        }

        // =====================================
        // FIRST-TIME GOOGLE USER
        // =====================================
        case "PROFILE_REQUIRED": {
          if (!result.onboardingToken) {
            throw new Error("Onboarding token is missing.");
          }

          navigate("/google/complete-profile", {
            state: {
              onboardingToken: result.onboardingToken,
              email: result.email || "",
              fullName: result.fullName || "",
              picture: result.picture || "",
              role: role,
            },
            replace: true,
          });

          break;
        }

        // =====================================
        // MOBILE VERIFICATION REQUIRED
        // =====================================
        case "MOBILE_VERIFICATION_REQUIRED": {
          if (!result.onboardingToken) {
            throw new Error("Onboarding token is missing.");
          }

          navigate("/verify-mobile", {
            state: {
              onboardingToken: result.onboardingToken,
              userId: result.userId,
              mobile: result.mobile || "",
              email: result.email || "",
            },
            replace: true,
          });

          break;
        }

        // =====================================
        // EXISTING ACCOUNT LINK REQUIRED
        // =====================================
        case "ACCOUNT_LINK_REQUIRED": {
          await Swal.fire({
            icon: "info",
            title: "Account Already Exists",
            text:
              result.message || "Please log in using your existing account.",
            confirmButtonColor: "#2e7d32",
          });

          break;
        }

        // =====================================
        // EMAIL VERIFICATION REQUIRED
        // =====================================
        case "EMAIL_VERIFICATION_REQUIRED": {
          navigate("/verify-email", {
            state: {
              email: result.email || "",
              onboardingToken: result.onboardingToken || "",
            },
            replace: true,
          });

          break;
        }

        // =====================================
        // UNEXPECTED RESPONSE
        // =====================================
        default: {
          throw new Error(
            result.message ||
              `Unexpected Google login status: ${result.status}`,
          );
        }
      }
    } catch (error) {
      console.error("Google login error:", error);

      await Swal.fire({
        icon: "error",
        title: "Google Login Failed",
        text:
          error.response?.data?.message ||
          error.message ||
          "Unable to login with Google. Please try again.",
        confirmButtonColor: "#2e7d32",
      });
    } finally {
      setGoogleLoading(false);
    }
  };

  // =========================================
  // NORMAL MOBILE/PASSWORD LOGIN
  // =========================================

  // const handleLogin = async (event) => {
  //   event.preventDefault();

  //   if (!/^[6-9]\d{9}$/.test(mobile)) {
  //     await Swal.fire({
  //       icon: "warning",
  //       title: "Invalid Mobile Number",
  //       text: "Please enter a valid 10-digit mobile number.",
  //       confirmButtonColor: "#2e7d32",
  //     });

  //     return;
  //   }

  //   if (!password.trim()) {
  //     await Swal.fire({
  //       icon: "warning",
  //       title: "Password Required",
  //       text: "Please enter your password.",
  //       confirmButtonColor: "#2e7d32",
  //     });

  //     return;
  //   }

  //   try {
  //     setLoading(true);

  //     // IMPORTANT:
  //     // Keep this payload aligned with your Spring Boot
  //     // /api/auth/login request DTO.
  //     const loginData = {
  //       login: mobile,
  //       username: mobile,
  //       mobile: mobile,
  //       password: password,
  //     };

  //     console.log("Login request:", {
  //       ...loginData,
  //       password: "[HIDDEN]",
  //     });

  //     const response = await loginUser(loginData);

  //     const token = response.token || response.accessToken;
  //     const loggedInUser = response.user || response;

  //     if (!token) {
  //       throw new Error("Authentication token is missing.");
  //     }

  //     const userRole = loggedInUser.role;
  //         if (!userRole) {
  //     throw new Error("User role is missing from login response.");
  //   }

  //     localStorage.setItem("token", token);
  //     localStorage.setItem("user", JSON.stringify(loggedInUser));

  //     if (
  //       loggedInUser.role === "EQUIPMENT_OWNER" ||
  //       loggedInUser.role === "OWNER"
  //     ) {
  //       navigate("/owner/dashboard", { replace: true });
  //     } else {
  //       navigate("/farmer/home", { replace: true });
  //     }

  //     if (
  //       !response ||
  //       response.success === false ||
  //       response.status === "ERROR" ||
  //       response.status === "FAILURE"
  //     ) {
  //       throw new Error(response?.message || "Invalid username or password.");
  //     }

  //     // Store authentication token.

  //     if (token) {
  //       localStorage.setItem("token", token);
  //     }

  //     // Store authenticated user information.
  //     if (response.user) {
  //       localStorage.setItem("user", JSON.stringify(response.user));
  //     }

  //     // Store selected role if backend does not return it.
  //     if (!response.user?.role) {
  //       localStorage.setItem("role", role);
  //     }

  //     await Swal.fire({
  //       icon: "success",
  //       title: "Login Successful!",
  //       text: "Welcome to TractorNow!",
  //       confirmButtonText: "Continue",
  //       confirmButtonColor: "#2e7d32",
  //       timer: 2000,
  //       timerProgressBar: true,
  //     });

  //     navigateByRole(response.user?.role?.toLowerCase() || role);
  //   } catch (error) {
  //     console.error("Login Error:", error);

  //     await Swal.fire({
  //       icon: "error",
  //       title: "Login Failed!",
  //       text:
  //         error?.message || "Invalid username or password. Please try again.",
  //       confirmButtonText: "Try Again",
  //       confirmButtonColor: "#d33",
  //     });
  //   } finally {
  //     setLoading(false);
  //   }
  // };

  const handleLogin = async (event) => {
    event.preventDefault();

    if (!/^[6-9]\d{9}$/.test(mobile)) {
      await Swal.fire(
        "Invalid Mobile",
        "Enter a valid 10-digit mobile number.",
        "warning",
      );
      return;
    }

    if (!password.trim()) {
      await Swal.fire("Password Required", "Enter your password.", "warning");
      return;
    }

    try {
      setLoading(true);

      const response = await loginUser({
        login: mobile,
        username: mobile,
        mobile,
        password,
      });

      // Validate response BEFORE saving anything
      if (
        !response ||
        response.success === false ||
        ["ERROR", "FAILURE"].includes(
          String(response.status || "").toUpperCase(),
        )
      ) {
        throw new Error(response.message || "Invalid credentials.");
      }

      const token = response.token || response.accessToken;
      const user = response.user || response;

      if (!token) {
        throw new Error("Authentication token is missing.");
      }

      const userRole = String(user.role || role)
        .trim()
        .toUpperCase();

      if (!["FARMER", "OWNER", "EQUIPMENT_OWNER"].includes(userRole)) {
        throw new Error("Invalid user role received from server.");
      }

      const normalizedRole =
        userRole === "OWNER" || userRole === "EQUIPMENT_OWNER"
          ? "EQUIPMENT_OWNER"
          : "FARMER";

      // Save complete authentication information
      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(loggedInUser));
      localStorage.setItem("tractorNowLastActivity", String(Date.now()));
      localStorage.setItem(
        "user",
        JSON.stringify({
          ...user,
          role: normalizedRole,
        }),
      );

      await Swal.fire({
        icon: "success",
        title: "Login Successful!",
        text: "Welcome to TractorNow!",
        timer: 1500,
        showConfirmButton: false,
      });

      // Navigate only once
      navigate(
        normalizedRole === "EQUIPMENT_OWNER"
          ? "/owner/dashboard"
          : "/farmer/home",
        { replace: true },
      );
    } catch (error) {
      console.error("Login Error:", error);

      await Swal.fire({
        icon: "error",
        title: "Login Failed!",
        text: error.message || "Unable to login.",
      });
    } finally {
      setLoading(false);
    }
  };

  // =========================================
  // UI
  // =========================================

  return (
    <div className="login-page">
      <LanguageSwitcher />

      <div className="login-container">
        {/* BRAND */}

        <div className="brand-section">
          <div className="brand-logo">🚜</div>

          <h1>{t("app.name")}</h1>

          <p>{t("app.tagline")}</p>
        </div>

        {/* LOGIN CARD */}

        <div className="login-card">
          <div className="login-header">
            <h2>{t("auth.login")}</h2>

            <p>{t("app.tagline")}</p>
          </div>

          {/* ROLE SELECTION */}

          <div className="role-container">
            <button
              type="button"
              className={`role-button ${role === "farmer" ? "active" : ""}`}
              onClick={() => setRole("farmer")}
              disabled={loading || googleLoading || facebookLoading}
              aria-pressed={role === "farmer"}
            >
              <span className="role-icon">👨‍🌾</span>

              <span>{t("auth.farmer")}</span>
            </button>

            <button
              type="button"
              className={`role-button ${role === "owner" ? "active" : ""}`}
              onClick={() => setRole("owner")}
              disabled={loading || googleLoading || facebookLoading}
              aria-pressed={role === "owner"}
            >
              <span className="role-icon">🚜</span>

              <span>{t("auth.equipmentOwner")}</span>
            </button>
          </div>

          {/* NORMAL LOGIN FORM */}

          <form onSubmit={handleLogin}>
            {/* MOBILE */}

            <div className="form-group">
              <label htmlFor="mobile">{t("auth.mobile")}</label>

              <div className="mobile-input">
                <span className="country-code">+91</span>

                <input
                  id="mobile"
                  type="tel"
                  value={mobile}
                  maxLength={10}
                  inputMode="numeric"
                  autoComplete="tel"
                  placeholder="9876543210"
                  onChange={(event) => {
                    const value = event.target.value.replace(/\D/g, "");

                    setMobile(value);
                  }}
                  required
                  disabled={loading}
                />
              </div>
            </div>

            {/* PASSWORD */}

            <div className="form-group">
              <label htmlFor="password">{t("auth.password")}</label>

              <div className="password-input">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  disabled={loading}
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((previous) => !previous)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "🙈" : "👁️"}
                </button>
              </div>
            </div>

            {/* FORGOT PASSWORD */}

            <div className="forgot-password">
              <Link to="/forgot-password">{t("auth.forgotPassword")}</Link>
            </div>

            {/* LOGIN BUTTON */}

            <button
              type="submit"
              className="login-button"
              disabled={loading || googleLoading || facebookLoading}
            >
              {loading ? "Signing In..." : t("auth.login")}
            </button>

            {/* SOCIAL LOGIN DIVIDER */}

            <div className="social-login-divider">
              <span>{t("auth.orContinueWith")}</span>
            </div>

            {/* CONTINUE WITH GOOGLE */}

            {/* CONTINUE WITH GOOGLE */}

            <div className="google-login-wrapper">
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={() => {
                  setGoogleLoading(false);

                  Swal.fire({
                    icon: "error",
                    title: "Google Login Failed",
                    text: "Unable to connect to Google. Please try again.",
                    confirmButtonColor: "#2e7d32",
                  });
                }}
                useOneTap={false}
                theme="outline"
                size="large"
                text="continue_with"
                shape="rectangular"
                width="100%"
              />
            </div>

            {/* CONTINUE WITH FACEBOOK */}

            <button
              type="button"
              className="social-login-button facebook-login"
              onClick={() => handleSocialLogin("facebook")}
              disabled={loading || googleLoading || facebookLoading}
            >
              <span className="facebook-icon">f</span>

              <span>
                {facebookLoading
                  ? "Connecting to Facebook..."
                  : t("auth.continueWithFacebook")}
              </span>
            </button>
          </form>

          {/* REGISTER */}

          <div className="register-section">
            <p>{t("auth.dontHaveAccount")}</p>

            <div className="register-links">
              <Link to="/register/farmer">{t("auth.registerAsFarmer")}</Link>

              <span>|</span>

              <Link to="/register/owner">{t("auth.registerAsOwner")}</Link>
            </div>
          </div>
        </div>

        {/* FOOTER */}

        <div className="footer">
          © {new Date().getFullYear()} {t("app.name")}
          <span>•</span>
          {t("app.tagline")}
        </div>
      </div>
    </div>
  );
};

export default Login;
