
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

        String header = request.getHeader("Authorization");

        // No token: continue and let Spring Security
        // decide whether the endpoint is public or protected.
        if (header == null || !header.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = header.substring(7).trim();

        if (token.isEmpty()) {
            SecurityContextHolder.clearContext();
            filterChain.doFilter(request, response);
            return;
        }

        try {

            // Validate JWT
            Claims claims = jwtService.validateToken(token);

            String tokenType = claims.get("tokenType", String.class);
            String subject = claims.getSubject();
            String role = claims.get("role", String.class);

            // Only ACCESS tokens are accepted
            if (!"ACCESS".equals(tokenType)) {

                log.warn("Rejected JWT: Invalid token type");

                SecurityContextHolder.clearContext();

                filterChain.doFilter(request, response);
                return;
            }

            // Validate user ID
            if (subject == null || subject.isBlank()) {

                log.warn("Rejected JWT: Missing subject");

                SecurityContextHolder.clearContext();

                filterChain.doFilter(request, response);
                return;
            }

            // Validate role
            if (role == null || role.isBlank()) {

                log.warn("Rejected JWT: Missing role");

                SecurityContextHolder.clearContext();

                filterChain.doFilter(request, response);
                return;
            }

            Long userId = Long.valueOf(subject);

            // Normalize authority
            String authority = role.startsWith("ROLE_")
                    ? role
                    : "ROLE_" + role;

            // Create authentication object
            UsernamePasswordAuthenticationToken authentication =
                    new UsernamePasswordAuthenticationToken(
                            userId,
                            null,
                            List.of(
                                    new SimpleGrantedAuthority(authority)
                            )
                    );

            // Set authenticated user in SecurityContext
            SecurityContextHolder.getContext()
                    .setAuthentication(authentication);

            log.debug(
                    "JWT authentication successful for user ID: {}",
                    userId
            );

        } catch (Exception exception) {

            // Invalid or expired token
            log.warn(
                    "JWT authentication failed for request {}: {}",
                    request.getRequestURI(),
                    exception.getMessage()
            );

            SecurityContextHolder.clearContext();
        }

        filterChain.doFilter(request, response);
    }
}
