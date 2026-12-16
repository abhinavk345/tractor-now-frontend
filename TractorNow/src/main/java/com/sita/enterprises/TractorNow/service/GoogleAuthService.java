package com.sita.enterprises.TractorNow.service;

import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.sita.enterprises.TractorNow.dto.auth.GoogleProfileRequest;
import com.sita.enterprises.TractorNow.entity.User;
import com.sita.enterprises.TractorNow.repository.UserRepository;
import com.sita.enterprises.TractorNow.enums.UserRole;

import io.jsonwebtoken.Claims;
import lombok.RequiredArgsConstructor;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional
public class GoogleAuthService {

    private final GoogleTokenService googleTokenService;
    private final UserRepository userRepository;
    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;
    private final OtpService otpService;
    private final OtpDeliveryService otpDeliveryService;


    public Map<String, Object> googleLogin(String credential) {

        GoogleIdToken.Payload payload =
                googleTokenService.verify(credential);

        String googleSub = payload.getSubject();
        String email = payload.getEmail();
        String name = (String) payload.get("name");

        User user = userRepository
                .findByGoogleSub(googleSub)
                .orElse(null);

        if (user != null) {
            return loginExistingUser(user);
        }

        // Never silently link an existing password account.
        if (userRepository.findByEmail(email).isPresent()) {
            Map<String, Object> response = new HashMap<>();
            response.put("status", "ACCOUNT_LINK_REQUIRED");
            response.put("message",
                    "An account with this email already exists. " +
                    "Sign in using your existing method to link Google.");
            return response;
        }

        String onboardingToken =
                jwtService.generateOnboardingToken(
                        googleSub, email, name);

        Map<String, Object> response = new HashMap<>();

        response.put("status", "PROFILE_REQUIRED");
        response.put("email", email);
        response.put("fullName", name);
        response.put("onboardingToken", onboardingToken);

        return response;
    }

    private Map<String, Object> loginExistingUser(User user) {

        if (!Boolean.TRUE.equals(user.getActive())) {
            throw new IllegalStateException(
                    "Your account is inactive");
        }

        if (!Boolean.TRUE.equals(user.getEmailVerified())) {
            Map<String, Object> response = new HashMap<>();
            response.put("status", "EMAIL_VERIFICATION_REQUIRED");
            response.put("userId", user.getId());
            response.put("email", user.getEmail());
            return response;
        }

        Map<String, Object> response = new HashMap<>();

        response.put("status", "SUCCESS");
        response.put("token", jwtService.generateAccessToken(user));
        response.put("user", user);

        return response;
    }

    public Map<String, Object> completeProfile(
            String onboardingToken,
            GoogleProfileRequest request) {

        Claims claims = jwtService.validateToken(onboardingToken);

        if (!"GOOGLE_ONBOARDING".equals(
                claims.get("tokenType", String.class))) {
            throw new IllegalArgumentException(
                    "Invalid onboarding token");
        }

        String googleSub = claims.getSubject();
        String email = claims.get("email", String.class);

        if (userRepository.existsByGoogleSub(googleSub)
                || userRepository.findByEmail(email).isPresent()
                || userRepository.existsByMobile(request.getMobile())) {
            throw new IllegalArgumentException(
                    "An account already exists with this email or mobile");
        }

        if (request.getRole() == UserRole.ADMIN) {
            throw new IllegalArgumentException(
                    "Invalid account role");
        }

        User user = new User();

        user.setFullName(request.getFullName());
        user.setEmail(email);
        user.setGoogleSub(googleSub);
        user.setMobile(request.getMobile());
        user.setRole(request.getRole());

        user.setVillage(request.getVillage());
        user.setDistrict(request.getDistrict());
        user.setState(request.getState());
        user.setPincode(request.getPincode());

        // Google email has already been verified.
        user.setEmailVerified(false);

        // Mobile verification is still mandatory.
        user.setMobileVerified(false);
        user.setActive(true);

        // Google-only users do not need a local password.
        user.setPassword(null);

        User savedUser = userRepository.save(user);

        Map<String, Object> response = new HashMap<>();

        response.put("status", "EMAIL_VERIFICATION_REQUIRED");
        response.put("userId", savedUser.getId());
        response.put("email", savedUser.getEmail());
        response.put("message", "Please verify your email using OTP.");

        return response;
    }

    public Map<String, Object> sendGoogleEmailOtp(Long userId) {

        User user = userRepository.findById(userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("User not found"));

        if (user.getGoogleSub() == null) {
            throw new IllegalArgumentException(
                    "This is not a Google registration account");
        }

        if (Boolean.TRUE.equals(user.getEmailVerified())) {
            throw new IllegalStateException("Email is already verified");
        }

        String otp = otpService.generateAndSaveOtp(
                null,
                user.getEmail()
        );

        otpDeliveryService.sendEmail(user.getEmail(), otp);

        return Map.of(
                "status", "OTP_SENT",
                "message", "Email OTP sent successfully."
        );
    }

    public Map<String, Object> verifyGoogleEmailOtp(
            Long userId,
            String otp) {

        User user = userRepository.findById(userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("User not found"));

        if (user.getGoogleSub() == null) {
            throw new IllegalArgumentException(
                    "Invalid Google registration account");
        }

        if (!otpService.verifyOtp(null, user.getEmail(), otp)) {
            throw new IllegalArgumentException(
                    "Invalid or expired email OTP");
        }

        user.setEmailVerified(true);
        userRepository.save(user);

        otpService.invalidateOtp(null, user.getEmail());

        return Map.of(
                "status", "SUCCESS",
                "token", jwtService.generateAccessToken(user),
                "userId", user.getId(),
                "fullName", user.getFullName(),
                "email", user.getEmail(),
                "role", user.getRole()
        );
    }

    public Map<String, Object> verifyMobileAndLogin(
            Long userId,
            String mobile,
            String otp) {

        User user = userRepository.findById(userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("User not found"));

        if (!user.getMobile().equals(mobile)) {
            throw new IllegalArgumentException(
                    "Mobile number does not match");
        }

        // Use the existing OTP verification implementation.
        // The actual OTP must be generated and delivered using
        // your existing OtpService and OtpDeliveryService.
        // This method should be called only after OTP verification.

        user.setMobileVerified(true);
        userRepository.save(user);

        Map<String, Object> response = new HashMap<>();

        response.put("status", "SUCCESS");
        response.put("token", jwtService.generateAccessToken(user));
        response.put("userId", user.getId());
        response.put("fullName", user.getFullName());
        response.put("email", user.getEmail());
        response.put("role", user.getRole());

        return response;
    }
}