package com.sita.enterprises.TractorNow.service;

import com.sita.enterprises.TractorNow.dto.auth.GoogleProfileRequest;
import com.sita.enterprises.TractorNow.entity.User;
import com.sita.enterprises.TractorNow.enums.UserRole;
import com.sita.enterprises.TractorNow.repository.UserRepository;

import jakarta.servlet.http.HttpSession;

import lombok.RequiredArgsConstructor;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional
public class GoogleProfileService {

    private static final String PENDING_USER =
        "GOOGLE_PENDING_USER_ID";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final OtpService otpService;
    private final OtpDeliveryService otpDeliveryService;
    private JwtService jwtService;
    private final SecureRandom secureRandom = new SecureRandom();

    @Value("${app.otp.mode:development}")
    private String otpMode;

    public Map<String, Object> completeProfile(
        GoogleProfileRequest request,
        OAuth2User googleUser,
        HttpSession session
    ) {

        // 1. Validate Google identity.
        if (googleUser == null) {
            throw new IllegalStateException(
                "Google authentication is required"
            );
        }

        String email = googleUser.getAttribute("email");

        Boolean emailVerified =
            googleUser.getAttribute("email_verified");

        if (email == null || !Boolean.TRUE.equals(emailVerified)) {
            throw new IllegalStateException(
                "Google email is not verified"
            );
        }

        email = email.trim().toLowerCase();

        // 2. Prevent duplicate email registration.
        if (userRepository.findByEmail(email).isPresent()) {
            throw new IllegalStateException(
                "An account already exists with this Google email. "
                + "Please use the existing account login/linking flow."
            );
        }

        // 3. Prevent duplicate mobile registration.
        if (userRepository.existsByMobile(request.getMobile())) {
            throw new IllegalStateException(
                "This mobile number is already registered"
            );
        }

        // 4. Create a pending farmer account.
        User user = new User();

        user.setFullName(request.getFullName().trim());
        user.setEmail(email);
        user.setMobile(request.getMobile());

        user.setVillage(request.getVillage().trim());
        user.setDistrict(request.getDistrict().trim());
        user.setState(request.getState().trim());
        user.setPincode(request.getPincode());

        user.setRole(UserRole.FARMER);

        // User.password is NOT NULL in your existing entity.
        // A random password is generated because Google users
        // do not create a local password during this flow.
        user.setPassword(
            passwordEncoder.encode(
                UUID.randomUUID().toString()
            )
        );

        user.setMobileVerified(false);
        user.setEmailVerified(true);
        user.setActive(false);

        User savedUser = userRepository.save(user);

        // 5. Remember pending user in the authenticated session.
        session.setAttribute(
            PENDING_USER,
            savedUser.getId()
        );

        // 6. Generate and save OTP using your existing OTP service.
        String otp = otpService.generateAndSaveOtp(
            savedUser.getMobile(),
            null
        );

        Map<String, Object> response = new HashMap<>();

        response.put(
            "status",
            "MOBILE_VERIFICATION_REQUIRED"
        );

        response.put(
            "message",
            "Profile saved. Please verify your mobile number."
        );

        response.put(
            "mobile",
            maskMobile(savedUser.getMobile())
        );

        response.put("expiresInSeconds", 300);

        if ("production".equalsIgnoreCase(otpMode)) {

            // Existing SMS delivery service.
            // Its sendSms implementation must be configured
            // with a real SMS provider before production use.
            otpDeliveryService.sendSms(
                savedUser.getMobile(),
                otp
            );

        } else {

            // Local development ONLY.
            // Never expose OTP in production.
            response.put("developmentOtp", otp);
        }

        return response;
    }

    public Map<String, Object> resendOtp(
        OAuth2User googleUser,
        HttpSession session
    ) {

        Long userId = getPendingUserId(session);

        User user = findPendingUser(userId);

        String otp = otpService.generateAndSaveOtp(
            user.getMobile(),
            null
        );

        Map<String, Object> response = new HashMap<>();

        response.put("success", true);
        response.put("message", "OTP generated successfully");
        response.put("expiresInSeconds", 300);

        if ("production".equalsIgnoreCase(otpMode)) {

            otpDeliveryService.sendSms(
                user.getMobile(),
                otp
            );

        } else {
            response.put("developmentOtp", otp);
        }

        return response;
    }

    public Map<String, Object> verifyOtp(
        String submittedOtp,
        OAuth2User googleUser,
        HttpSession session
    ) {

        // 1. Verify pending registration session.
        Long userId = getPendingUserId(session);

        User user = findPendingUser(userId);

        // 2. Verify OTP against the pending user's mobile.
        boolean verified = otpService.verifyOtp(
            user.getMobile(),
            null,
            submittedOtp
        );

        if (!verified) {
            throw new IllegalArgumentException(
                "Invalid or expired OTP"
            );
        }

        // 3. Activate account after successful OTP.
        user.setMobileVerified(true);
        user.setActive(true);

        User savedUser = userRepository.save(user);

        // 4. Generate JWT only after verification.
        String token = jwtService.generateToken(savedUser);

        // 5. Clear onboarding state.
        session.removeAttribute(PENDING_USER);

        Map<String, Object> response = new HashMap<>();

        response.put("success", true);
        response.put("status", "SUCCESS");
        response.put(
            "message",
            "Google registration and mobile verification successful"
        );

        response.put("token", token);

        Map<String, Object> userData = new HashMap<>();

        userData.put("id", savedUser.getId());
        userData.put("fullName", savedUser.getFullName());
        userData.put("email", savedUser.getEmail());
        userData.put("mobile", savedUser.getMobile());
        userData.put("role", savedUser.getRole().name());
        userData.put("mobileVerified", true);

        response.put("user", userData);

        return response;
    }

    private Long getPendingUserId(HttpSession session) {

        Object value = session.getAttribute(PENDING_USER);

        if (!(value instanceof Long userId)) {
            throw new IllegalStateException(
                "Google profile session expired. Please login again."
            );
        }

        return userId;
    }

    private User findPendingUser(Long userId) {

        User user = userRepository.findById(userId)
            .orElseThrow(() ->
                new IllegalStateException(
                    "Pending user not found"
                )
            );

        if (Boolean.TRUE.equals(user.getMobileVerified())) {
            throw new IllegalStateException(
                "Mobile number is already verified"
            );
        }

        return user;
    }

    private String maskMobile(String mobile) {
        return "******" + mobile.substring(6);
    }
}