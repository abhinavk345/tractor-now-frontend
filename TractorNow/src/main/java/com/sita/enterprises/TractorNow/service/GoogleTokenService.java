package com.sita.enterprises.TractorNow.service;

import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.Collections;

@Service
public class GoogleTokenService {

    private final GoogleIdTokenVerifier
            verifier;

    public GoogleTokenService(
            @Value("${google.client-id}") String clientId) {

        this.verifier = new GoogleIdTokenVerifier.Builder(
                new NetHttpTransport(),
                GsonFactory.getDefaultInstance()
        )
                .setAudience(Collections.singletonList(clientId))
                .build();
    }

    public GoogleIdToken.Payload verify(String credential) {

        try {
            GoogleIdToken token =
                    verifier.verify(credential);

            if (token == null) {
                throw new IllegalArgumentException(
                        "Invalid Google ID token");
            }

            GoogleIdToken.Payload payload =
                    token.getPayload();

            if (!Boolean.TRUE.equals(payload.getEmailVerified())) {
                throw new IllegalArgumentException(
                        "Google email is not verified");
            }

            return payload;

        } catch (Exception exception) {
            throw new IllegalArgumentException(
                    "Google authentication failed");
        }
    }
}