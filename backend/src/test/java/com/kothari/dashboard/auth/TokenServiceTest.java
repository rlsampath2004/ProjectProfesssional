package com.kothari.dashboard.auth;

import com.kothari.dashboard.auth.entity.Role;
import com.kothari.dashboard.auth.entity.User;
import com.kothari.dashboard.auth.service.TokenService;
import io.jsonwebtoken.Claims;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("Cryptographic TokenService Tests")
class TokenServiceTest {

    private TokenService tokenService;
    private User testUser;
    private final String secret = "4c8b2e1f9a7d6c5b4a3e2d1f0e9d8c7b6a5f4e3d2c1b0a9f8e7d6c5b4a3e2d1f4c8b2e1f9a7d6c5b4a3e2d1f0e9d8c7b6a5f4e3d2c1b0a9f8e7d6c5b4a3e2d1f";

    @BeforeEach
    void setUp() {
        tokenService = new TokenService();
        ReflectionTestUtils.setField(tokenService, "jwtSecret", secret);
        ReflectionTestUtils.setField(tokenService, "accessTokenExpirationMs", 600000L); // 10 minutes
        tokenService.init();

        testUser = User.builder()
                .username("testadmin")
                .email("testadmin@kothari.com")
                .role(Role.ROLE_OWNER)
                .tokenVersion(3)
                .build();
        testUser.setId(UUID.randomUUID());
    }

    @Test
    @DisplayName("Should generate valid JWT access token with all required security claims")
    void shouldGenerateValidAccessToken() {
        String token = tokenService.generateAccessToken(testUser);

        assertNotNull(token);
        assertFalse(token.isBlank());
        assertTrue(tokenService.validateToken(token));

        Claims claims = tokenService.parseClaims(token);
        assertEquals(testUser.getId().toString(), claims.getSubject());
        assertEquals("testadmin", claims.get("username"));
        assertEquals("ROLE_OWNER", claims.get("role"));
        assertEquals(3, claims.get("token_version", Integer.class));
        assertEquals("ACCESS", claims.get("type"));
        assertEquals("kothari-distributors-auth", claims.getIssuer());
        assertNotNull(claims.getId()); // JTI
    }

    @Test
    @DisplayName("Should generate temp MFA token with MFA_PENDING claim type")
    void shouldGenerateTempMfaToken() {
        String tempToken = tokenService.generateTempMfaToken(testUser);

        assertNotNull(tempToken);
        assertTrue(tokenService.validateToken(tempToken));

        Claims claims = tokenService.parseClaims(tempToken);
        assertEquals("MFA_PENDING", claims.get("type"));
        assertEquals("testadmin", claims.get("username"));
        assertNull(claims.get("role")); // Role omitted until MFA verified
    }

    @Test
    @DisplayName("Should reject tampered token with invalid signature")
    void shouldRejectTamperedToken() {
        String validToken = tokenService.generateAccessToken(testUser);
        // Tamper with the payload portion of JWT (between first and second dot)
        String[] parts = validToken.split("\\.");
        String tamperedToken = parts[0] + ".eyJzdWIiOiJoYWNrZXIifQ." + parts[2];

        assertFalse(tokenService.validateToken(tamperedToken));
    }

    @Test
    @DisplayName("Should generate CSPRNG 256-bit cryptographically secure random tokens")
    void shouldGenerateHighEntropyTokens() {
        String token1 = tokenService.generateSecureRefreshToken();
        String token2 = tokenService.generateSecureRefreshToken();

        assertNotNull(token1);
        assertNotNull(token2);
        assertNotEquals(token1, token2);
        assertTrue(token1.length() >= 43); // 32 bytes base64-url encoded without padding
    }

    @Test
    @DisplayName("Should hash tokens deterministically using SHA-256")
    void shouldHashTokenWithSha256() {
        String rawToken = "my-secret-refresh-token-value-12345";
        String hash1 = tokenService.hashToken(rawToken);
        String hash2 = tokenService.hashToken(rawToken);

        assertNotNull(hash1);
        assertEquals(64, hash1.length()); // SHA-256 hex output is exactly 64 characters
        assertEquals(hash1, hash2);
        assertNotEquals(rawToken, hash1);
    }
}
