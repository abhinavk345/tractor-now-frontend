
package com.sita.enterprises.TractorNow.config;

import com.sita.enterprises.TractorNow.security.JwtAuthenticationFilter;

import lombok.RequiredArgsConstructor;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;

import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http)
            throws Exception {

        http

                // -----------------------------------------
                // CORS
                // -----------------------------------------
                .cors(Customizer.withDefaults())

                // -----------------------------------------
                // JWT REST APIs do not use CSRF tokens
                // -----------------------------------------
                .csrf(AbstractHttpConfigurer::disable)

                // -----------------------------------------
                // AUTHORIZATION RULES
                // -----------------------------------------
                .authorizeHttpRequests(auth -> auth

                        // -----------------------------------------
                        // CORS PREFLIGHT
                        // -----------------------------------------
                        .requestMatchers(
                                HttpMethod.OPTIONS,
                                "/**"
                        ).permitAll()

                        // -----------------------------------------
                        // PUBLIC AUTHENTICATION
                        // -----------------------------------------
                        .requestMatchers(
                                "/api/auth/register",
                                "/api/auth/register/**",
                                "/api/auth/login",
                                "/api/auth/login/**",
                                "/api/auth/forgot-password",
                                "/api/auth/verify-reset-otp",
                                "/api/auth/reset-password",
                                "/api/auth/google",
                                "/api/auth/google/**"
                        ).permitAll()

                        // -----------------------------------------
                        // PUBLIC AI HEALTH ENDPOINT
                        // -----------------------------------------
                        .requestMatchers(
                                "/api/ai/health"
                        ).permitAll()

                        // -----------------------------------------
                        // WEBSOCKET
                        // -----------------------------------------
                        .requestMatchers(
                                "/ws",
                                "/ws/**"
                        ).permitAll()

                        // -----------------------------------------
                        // CHAT
                        // -----------------------------------------
                        .requestMatchers(
                                "/api/chat/**"
                        ).authenticated()

                        // -----------------------------------------
                        // MEDIA UPLOAD
                        // Any authenticated user can upload
                        // -----------------------------------------
                        .requestMatchers(
                                HttpMethod.POST,
                                "/api/files/upload"
                        ).authenticated()

                        // -----------------------------------------
                        // MEDIA DELETE
                        // -----------------------------------------
                        .requestMatchers(
                                HttpMethod.DELETE,
                                "/api/files/**"
                        ).authenticated()

                        // -----------------------------------------
                        // MEDIA READ
                        // -----------------------------------------
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/files",
                                "/api/files/**"
                        ).authenticated()

                        // -----------------------------------------
                        // OTHER MEDIA OPERATIONS
                        // -----------------------------------------
                        .requestMatchers(
                                "/api/files/**"
                        ).authenticated()

                        // -----------------------------------------
                        // PUBLIC EQUIPMENT READ
                        // -----------------------------------------
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/equipment",
                                "/api/equipment/",
                                "/api/equipment/**",
                                "/uploads/**"
                        ).permitAll()

                        // -----------------------------------------
                        // PUBLIC EQUIPMENT CATEGORY READ
                        // -----------------------------------------
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/equipment-category-images",
                                "/api/equipment-category-images/"
                        ).permitAll()

                        // -----------------------------------------
                        // EQUIPMENT CATEGORY CREATE
                        // Equipment owners and admins only
                        // -----------------------------------------
                        .requestMatchers(
                                HttpMethod.POST,
                                "/api/equipment-category-images",
                                "/api/equipment-category-images/"
                        ).hasAnyAuthority(
                                "ROLE_EQUIPMENT_OWNER",
                                "ROLE_OWNER",
                                "ROLE_ADMIN"
                        )

                        // -----------------------------------------
                        // ADD EQUIPMENT - SINGLE AND BULK
                        // Equipment owners only
                        // -----------------------------------------
                        .requestMatchers(
                                HttpMethod.POST,
                                "/api/equipment",
                                "/api/equipment/",
                                "/api/equipment/bulk"
                        ).hasAnyAuthority(
                                "ROLE_EQUIPMENT_OWNER",
                                "ROLE_OWNER"
                        )

                        // -----------------------------------------
                        // UPDATE EQUIPMENT
                        // -----------------------------------------
                        .requestMatchers(
                                HttpMethod.PUT,
                                "/api/equipment",
                                "/api/equipment/",
                                "/api/equipment/**"
                        ).hasAnyAuthority(
                                "ROLE_EQUIPMENT_OWNER",
                                "ROLE_OWNER",
                                "ROLE_ADMIN"
                        )

                        // -----------------------------------------
                        // PATCH EQUIPMENT
                        // -----------------------------------------
                        .requestMatchers(
                                HttpMethod.PATCH,
                                "/api/equipment",
                                "/api/equipment/",
                                "/api/equipment/**"
                        ).hasAnyAuthority(
                                "ROLE_EQUIPMENT_OWNER",
                                "ROLE_OWNER",
                                "ROLE_ADMIN"
                        )

                        // -----------------------------------------
                        // DELETE EQUIPMENT
                        // -----------------------------------------
                        .requestMatchers(
                                HttpMethod.DELETE,
                                "/api/equipment",
                                "/api/equipment/",
                                "/api/equipment/**"
                        ).hasAnyAuthority(
                                "ROLE_EQUIPMENT_OWNER",
                                "ROLE_OWNER",
                                "ROLE_ADMIN"
                        )

                        // -----------------------------------------
                        // STATIC RESOURCES
                        // -----------------------------------------
                        .requestMatchers(
                                "/images/**",
                                "/css/**",
                                "/js/**",
                                "/favicon.ico"
                        ).permitAll()

                        // -----------------------------------------
                        // AUTHENTICATED ENDPOINTS
                        // -----------------------------------------
                        .requestMatchers(
                                "/api/auth/test",
                                "/api/ai/chat",
                                "/api/ai/chat/stream"
                        ).authenticated()

                        // -----------------------------------------
                        // PAYMENT ENDPOINTS
                        // -----------------------------------------

                        // Farmers and admins can create payments.
                        .requestMatchers(
                                HttpMethod.POST,
                                "/api/payments/booking/**"
                        ).hasAnyAuthority(
                                "ROLE_FARMER",
                                "ROLE_ADMIN"
                        )

                        // Only admins can verify payments.
                        .requestMatchers(
                                HttpMethod.POST,
                                "/api/payments/*/verify"
                        ).hasAuthority("ROLE_ADMIN")

                        // Other payment operations require authentication.
                        .requestMatchers(
                                "/api/payments/**"
                        ).authenticated()

                        // -----------------------------------------
                        // EVERYTHING ELSE
                        // -----------------------------------------
                        .anyRequest().authenticated()
                )

                // -----------------------------------------
                // DISABLE HTTP BASIC
                // -----------------------------------------
                .httpBasic(AbstractHttpConfigurer::disable)

                // -----------------------------------------
                // DISABLE FORM LOGIN
                // -----------------------------------------
                .formLogin(AbstractHttpConfigurer::disable)

                // -----------------------------------------
                // JWT FILTER
                // -----------------------------------------
                .addFilterBefore(
                        jwtAuthenticationFilter,
                        UsernamePasswordAuthenticationFilter.class
                );

        return http.build();
    }

    // =========================================
    // CORS CONFIGURATION
    // =========================================

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {

        CorsConfiguration configuration = new CorsConfiguration();

        configuration.setAllowedOrigins(
                List.of(
                        "http://localhost:5173",
                        "http://192.168.1.6:5173",
                        "https://192.168.1.6:5173",
                        "https://stopwatch-nibble-scenic.ngrok-free.dev",
                        "https://kdg8kt23-5173.inc1.devtunnels.ms"
                )
        );

        configuration.setAllowedMethods(
                List.of(
                        "GET",
                        "POST",
                        "PUT",
                        "DELETE",
                        "PATCH",
                        "OPTIONS"
                )
        );

        configuration.setAllowedHeaders(
                List.of(
                        "Authorization",
                        "Content-Type",
                        "Accept",
                        "Origin"
                )
        );

        configuration.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source =
                new UrlBasedCorsConfigurationSource();

        source.registerCorsConfiguration("/**", configuration);

        return source;
    }

    // =========================================
    // PASSWORD ENCODER
    // =========================================

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
