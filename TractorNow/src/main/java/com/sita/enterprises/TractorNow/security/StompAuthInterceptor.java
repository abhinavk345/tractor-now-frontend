
package com.sita.enterprises.TractorNow.security;

import com.sita.enterprises.TractorNow.service.JwtService;
import io.jsonwebtoken.Claims;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@RequiredArgsConstructor
public class StompAuthInterceptor implements ChannelInterceptor {

    private final JwtService jwtService;

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {

        StompHeaderAccessor accessor =
                MessageHeaderAccessor.getAccessor(
                        message,
                        StompHeaderAccessor.class
                );

        if (accessor == null) {
            return message;
        }

        if (StompCommand.CONNECT.equals(accessor.getCommand())) {

            String authorization =
                    accessor.getFirstNativeHeader("Authorization");

            if (authorization == null ||
                    !authorization.startsWith("Bearer ")) {
                throw new IllegalArgumentException(
                        "Missing WebSocket access token"
                );
            }

            String token = authorization.substring(7).trim();

            if (token.isBlank()) {
                throw new IllegalArgumentException(
                        "Empty WebSocket access token"
                );
            }

            Claims claims = jwtService.validateToken(token);

            String tokenType = claims.get("tokenType", String.class);
            String subject = claims.getSubject();
            String role = claims.get("role", String.class);

            if (!"ACCESS".equals(tokenType)) {
                throw new IllegalArgumentException(
                        "Only ACCESS tokens are allowed"
                );
            }

            if (subject == null || subject.isBlank()
                    || role == null || role.isBlank()) {
                throw new IllegalArgumentException(
                        "Invalid access token claims"
                );
            }

            Long userId = Long.valueOf(subject);

            String authority = role.startsWith("ROLE_")
                    ? role
                    : "ROLE_" + role;

            UsernamePasswordAuthenticationToken authentication =
                    new UsernamePasswordAuthenticationToken(
                            userId.toString(),
                            null,
                            List.of(new SimpleGrantedAuthority(authority))
                    );

            accessor.setUser(authentication);
        }

        return message;
    }
}
