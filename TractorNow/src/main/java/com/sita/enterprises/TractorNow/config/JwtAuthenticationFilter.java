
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

        if (header == null || !header.startsWith("Bearer ")) {
            log.warn("JWT missing for request: {} {}",
                    request.getMethod(), request.getRequestURI());

            filterChain.doFilter(request, response);
            return;
        }

        String token = header.substring(7);

        try {
            Claims claims = jwtService.validateToken(token);

            String tokenRole = claims.get("role", String.class);

            log.info("========== EQUIPMENT AUTH DEBUG ==========");
            log.info("Request: {} {}", request.getMethod(), request.getRequestURI());
            log.info("JWT Subject: {}", claims.getSubject());
            log.info("JWT Role: {}", tokenRole);
            log.info("Token Type: {}", claims.get("tokenType", String.class));
            log.info("===========================================");

            String tokenType = claims.get("tokenType", String.class);
            String subject = claims.getSubject();
            String role = claims.get("role", String.class);

            log.info("JWT validated. Subject: {}, TokenType: {}, Role: {}",
                    subject, tokenType, role);

            if (!"ACCESS".equals(tokenType)) {
                log.warn("Rejected JWT because tokenType is not ACCESS");
                SecurityContextHolder.clearContext();
                filterChain.doFilter(request, response);
                return;
            }

            if (role == null || role.isBlank()) {
                log.warn("Rejected JWT because role is missing");
                SecurityContextHolder.clearContext();
                filterChain.doFilter(request, response);
                return;
            }

            Long userId = Long.valueOf(subject);

            String authority = role.startsWith("ROLE_")
                    ? role
                    : "ROLE_" + role;

            var authentication =
                    new UsernamePasswordAuthenticationToken(
                            userId,
                            null,
                            List.of(new SimpleGrantedAuthority(authority))
                    );

            SecurityContextHolder.getContext()
                    .setAuthentication(authentication);

            log.info("JWT authentication successful for userId: {}", userId);

            log.info("Authenticated: {}",
                    SecurityContextHolder.getContext()
                            .getAuthentication().isAuthenticated());

            log.info("Authorities: {}",
                    SecurityContextHolder.getContext()
                            .getAuthentication().getAuthorities());

        } catch (Exception exception) {
            log.error("JWT authentication failed: {}",
                    exception.getMessage());

            SecurityContextHolder.clearContext();
        }

        filterChain.doFilter(request, response);
    }
}
