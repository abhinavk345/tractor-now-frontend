
package com.sita.enterprises.TractorNow.security;

import com.sita.enterprises.TractorNow.service.JwtService;

import io.jsonwebtoken.Claims;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import lombok.RequiredArgsConstructor;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;

import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final Logger log =
            LoggerFactory.getLogger(JwtAuthenticationFilter.class);

    private final JwtService jwtService;

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {

        String requestUri = request.getRequestURI();
        String method = request.getMethod();

        try {

            // =====================================
            // 1. READ AUTHORIZATION HEADER
            // =====================================

            String authorizationHeader =
                    request.getHeader("Authorization");

            if (authorizationHeader == null ||
                    authorizationHeader.isBlank() ||
                    !authorizationHeader.startsWith("Bearer ")) {

                log.debug(
                        "No Bearer token found for {} {}",
                        method,
                        requestUri
                );

                filterChain.doFilter(request, response);
                return;
            }

            // =====================================
            // 2. EXTRACT JWT
            // =====================================

            String token =
                    authorizationHeader.substring(7).trim();

            if (token.isEmpty()) {

                log.warn(
                        "Empty JWT received for {} {}",
                        method,
                        requestUri
                );

                SecurityContextHolder.clearContext();

                filterChain.doFilter(request, response);
                return;
            }

            // =====================================
            // 3. AVOID OVERWRITING EXISTING AUTH
            // =====================================

            if (SecurityContextHolder.getContext()
                    .getAuthentication() != null) {

                filterChain.doFilter(request, response);
                return;
            }

            // =====================================
            // 4. VALIDATE JWT
            // =====================================

            Claims claims = jwtService.validateToken(token);

            if (claims == null) {

                log.warn(
                        "JWT validation returned null for {}",
                        requestUri
                );

                SecurityContextHolder.clearContext();

                filterChain.doFilter(request, response);
                return;
            }

            // =====================================
            // 5. EXTRACT TOKEN CLAIMS
            // =====================================

            String tokenType =
                    claims.get("tokenType", String.class);

            String subject = claims.getSubject();

            String role =
                    claims.get("role", String.class);

            // =====================================
            // 6. VALIDATE ACCESS TOKEN
            // =====================================

            if (tokenType == null ||
                    !"ACCESS".equalsIgnoreCase(tokenType.trim())) {

                log.warn(
                        "Rejected JWT: Invalid token type for {}",
                        requestUri
                );

                SecurityContextHolder.clearContext();

                filterChain.doFilter(request, response);
                return;
            }

            // =====================================
            // 7. VALIDATE USER ID
            // =====================================

            if (subject == null || subject.isBlank()) {

                log.warn(
                        "Rejected JWT: Missing subject for {}",
                        requestUri
                );

                SecurityContextHolder.clearContext();

                filterChain.doFilter(request, response);
                return;
            }

            Long userId;

            try {

                userId = Long.valueOf(subject.trim());

            } catch (NumberFormatException exception) {

                log.warn(
                        "Rejected JWT: Invalid user ID subject for {}",
                        requestUri
                );

                SecurityContextHolder.clearContext();

                filterChain.doFilter(request, response);
                return;
            }

            if (userId <= 0) {

                log.warn(
                        "Rejected JWT: Invalid user ID {}",
                        userId
                );

                SecurityContextHolder.clearContext();

                filterChain.doFilter(request, response);
                return;
            }

            // =====================================
            // 8. VALIDATE AND NORMALIZE ROLE
            // =====================================

            if (role == null || role.isBlank()) {

                log.warn(
                        "Rejected JWT: Missing role for user {}",
                        userId
                );

                SecurityContextHolder.clearContext();

                filterChain.doFilter(request, response);
                return;
            }

            role = role.trim().toUpperCase();

            String authority = role.startsWith("ROLE_")
                    ? role
                    : "ROLE_" + role;

            // =====================================
            // 9. CREATE AUTHENTICATION
            // =====================================

            UsernamePasswordAuthenticationToken authentication =
                    new UsernamePasswordAuthenticationToken(
                            userId,
                            null,
                            List.of(
                                    new SimpleGrantedAuthority(authority)
                            )
                    );

            authentication.setDetails(
                    new WebAuthenticationDetailsSource()
                            .buildDetails(request)
            );

            // =====================================
            // 10. SET SECURITY CONTEXT
            // =====================================

            SecurityContextHolder.getContext()
                    .setAuthentication(authentication);

            log.info(
                    "JWT authenticated successfully | User ID: {} | Role: {} | Request: {} {}",
                    userId,
                    authority,
                    method,
                    requestUri
            );

        } catch (Exception exception) {

            // =====================================
            // 11. HANDLE INVALID / EXPIRED JWT
            // =====================================

            SecurityContextHolder.clearContext();

            log.warn(
                    "JWT authentication failed | Request: {} {} | Reason: {}",
                    method,
                    requestUri,
                    exception.getMessage()
            );
        }

        // =====================================
        // 12. CONTINUE FILTER CHAIN
        // =====================================

        filterChain.doFilter(request, response);
    }
}
