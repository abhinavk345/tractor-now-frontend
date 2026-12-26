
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
                // Enable CORS
                .cors(Customizer.withDefaults())

                // Disable CSRF for JWT-based REST APIs
                .csrf(AbstractHttpConfigurer::disable)

                // Authorization rules
                .authorizeHttpRequests(auth -> auth

                        // -----------------------------------------
                        // CORS PREFLIGHT REQUESTS
                        // -----------------------------------------
                        .requestMatchers(
                                HttpMethod.OPTIONS,
                                "/**"
                        ).permitAll()

                        // -----------------------------------------
                        // PUBLIC AUTHENTICATION ENDPOINTS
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
                        // PUBLIC AI ENDPOINTS
                        // -----------------------------------------
                        .requestMatchers(
                                "/api/chat/**",
                                "/api/ai/health"
                        ).permitAll()

                        // -----------------------------------------
                        // MEDIA / FILE MANAGEMENT APIs
                        // -----------------------------------------

                        // Upload files: authenticated users
                        .requestMatchers(
                                HttpMethod.POST,
                                "/api/files/upload"
                        ).authenticated()

                        // Delete files: authenticated users
                        .requestMatchers(
                                HttpMethod.DELETE,
                                "/api/files/**"
                        ).authenticated()

                        // Retrieve file metadata: authenticated users
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/files",
                                "/api/files/**"
                        ).authenticated()

                        // Other file API methods also require authentication
                        .requestMatchers(
                                "/api/files/**"
                        ).authenticated()

                        // -----------------------------------------
                        // PUBLIC EQUIPMENT ENDPOINTS
                        // Anyone can view equipment
                        // -----------------------------------------
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/equipment",
                                "/api/equipment/",
                                "/api/equipment/**",
                                "/uploads/**"
                        ).permitAll()

                        // -----------------------------------------
                        // PUBLIC EQUIPMENT CATEGORY IMAGES
                        // -----------------------------------------
                        .requestMatchers(
                                "/api/equipment-category-images",
                                "/api/equipment-category-images/**"
                        ).permitAll()

                        // -----------------------------------------
                        // ADD EQUIPMENT
                        // Only equipment owners
                        // -----------------------------------------
                        .requestMatchers(
                                HttpMethod.POST,
                                "/api/equipment",
                                "/api/equipment/"
                        ).hasAuthority("ROLE_EQUIPMENT_OWNER")

                        // -----------------------------------------
                        // UPDATE EQUIPMENT
                        // Equipment owners and admins
                        // -----------------------------------------
                        .requestMatchers(
                                HttpMethod.PUT,
                                "/api/equipment",
                                "/api/equipment/",
                                "/api/equipment/**"
                        ).hasAnyAuthority(
                                "ROLE_EQUIPMENT_OWNER",
                                "ROLE_ADMIN"
                        )

                        .requestMatchers(
                                HttpMethod.PATCH,
                                "/api/equipment",
                                "/api/equipment/",
                                "/api/equipment/**"
                        ).hasAnyAuthority(
                                "ROLE_EQUIPMENT_OWNER",
                                "ROLE_ADMIN"
                        )

                        // -----------------------------------------
                        // DELETE EQUIPMENT
                        // Equipment owners and admins
                        // -----------------------------------------
                        .requestMatchers(
                                HttpMethod.DELETE,
                                "/api/equipment",
                                "/api/equipment/",
                                "/api/equipment/**"
                        ).hasAnyAuthority(
                                "ROLE_EQUIPMENT_OWNER",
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

                        // All remaining endpoints require authentication
                        .anyRequest().authenticated()
                )

                // Disable HTTP Basic authentication
                .httpBasic(AbstractHttpConfigurer::disable)

                // Disable form login
                .formLogin(AbstractHttpConfigurer::disable)

                // Register JWT authentication filter
                .addFilterBefore(
                        jwtAuthenticationFilter,
                        UsernamePasswordAuthenticationFilter.class
                );

        return http.build();
    }

    // -----------------------------------------
    // CORS CONFIGURATION
    // -----------------------------------------
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {

        CorsConfiguration configuration = new CorsConfiguration();

        configuration.setAllowedOrigins(
                List.of("http://localhost:5173")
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

    // -----------------------------------------
    // PASSWORD ENCODER
    // -----------------------------------------
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
