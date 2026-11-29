package com.kothari.dashboard.auth;

import com.kothari.dashboard.auth.service.MfaService;
import com.warrenstrange.googleauth.GoogleAuthenticatorKey;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.HashSet;
import java.util.List;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("MFA & TOTP Authentication Service Tests")
class MfaServiceTest {

    private MfaService mfaService;
    private static final Pattern RECOVERY_CODE_PATTERN = Pattern.compile("^[A-Z0-9]{4}-[A-Z0-9]{4}$");

    @BeforeEach
    void setUp() {
        mfaService = new MfaService();
    }

    @Test
    @DisplayName("Should generate valid Base32 TOTP secret key credentials")
    void shouldGenerateTotpSecretKey() {
        GoogleAuthenticatorKey key = mfaService.generateSecretKey();

        assertNotNull(key);
        assertNotNull(key.getKey());
        assertFalse(key.getKey().isBlank());
        assertTrue(key.getKey().length() >= 16);
    }

    @Test
    @DisplayName("Should format compliant otpauth QR-code provisioning URL")
    void shouldFormatOtpAuthUrl() {
        String url = mfaService.getOtpAuthUrl("admin", "JBSWY3DPEHPK3PXP");

        assertNotNull(url);
        assertTrue(url.startsWith("otpauth://totp/"));
        assertTrue(url.contains("secret=JBSWY3DPEHPK3PXP"));
        assertTrue(url.contains("issuer=Kothari%20Distributors"));
    }

    @Test
    @DisplayName("Should generate unique, correctly formatted backup recovery codes")
    void shouldGenerateUniqueRecoveryCodes() {
        int count = 10;
        List<String> codes = mfaService.generateRecoveryCodes(count);

        assertEquals(count, codes.size());
        // Verify all 10 codes are distinct
        assertEquals(count, new HashSet<>(codes).size());

        for (String code : codes) {
            assertTrue(RECOVERY_CODE_PATTERN.matcher(code).matches(), 
                    "Code should match XXXX-XXXX format: " + code);
        }
    }

    @Test
    @DisplayName("Should safely return false for invalid or null secret keys")
    void shouldHandleNullOrInvalidSecrets() {
        assertFalse(mfaService.verifyTotpCode(null, 123456));
        assertFalse(mfaService.verifyTotpCode("", 123456));
        assertFalse(mfaService.verifyTotpCode("   ", 123456));
    }
}
