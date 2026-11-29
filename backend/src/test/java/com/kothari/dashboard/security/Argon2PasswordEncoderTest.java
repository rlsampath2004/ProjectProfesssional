package com.kothari.dashboard.security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("Argon2id Cryptographic Password Hashing Tests")
class Argon2PasswordEncoderTest {

    private PasswordEncoder passwordEncoder;

    @BeforeEach
    void setUp() {
        // Fast test parameters: 16-byte salt, 32-byte hash, 1 parallelism, 4MB memory, 1 iteration
        passwordEncoder = new Argon2PasswordEncoder(16, 32, 1, 4096, 1);
    }

    @Test
    @DisplayName("Should hash password with Argon2id and verify correctly")
    void shouldHashAndVerifyPassword() {
        String rawPassword = "StrongAdminPassword@2026!";
        String encodedHash = passwordEncoder.encode(rawPassword);

        assertNotNull(encodedHash);
        assertTrue(encodedHash.startsWith("$argon2id$"));
        assertTrue(passwordEncoder.matches(rawPassword, encodedHash));
    }

    @Test
    @DisplayName("Should reject wrong password with false")
    void shouldRejectWrongPassword() {
        String rawPassword = "CorrectPassword@2026!";
        String encodedHash = passwordEncoder.encode(rawPassword);

        assertFalse(passwordEncoder.matches("WrongPassword!123", encodedHash));
        assertFalse(passwordEncoder.matches("", encodedHash));
    }

    @Test
    @DisplayName("Should use unique cryptographically random salt for every invocation")
    void shouldUseUniqueSaltPerHash() {
        String rawPassword = "IdenticalPassword@2026!";
        String hash1 = passwordEncoder.encode(rawPassword);
        String hash2 = passwordEncoder.encode(rawPassword);

        assertNotEquals(hash1, hash2, "Identical passwords must produce distinct hashes due to salting");
        assertTrue(passwordEncoder.matches(rawPassword, hash1));
        assertTrue(passwordEncoder.matches(rawPassword, hash2));
    }
}
