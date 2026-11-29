package com.kothari.dashboard.security;

import com.kothari.dashboard.security.service.CommandSanitizationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("Command & Script Injection Sanitization Tests")
class CommandSanitizationServiceTest {

    private CommandSanitizationService sanitizationService;

    @BeforeEach
    void setUp() {
        sanitizationService = new CommandSanitizationService();
    }

    @Test
    @DisplayName("Safe inputs should pass without throwing SecurityException")
    void shouldAllowSafeInputs() {
        assertDoesNotThrow(() -> sanitizationService.validateSafeText("Dell Latitude 5420 Laptop", "name"));
        assertDoesNotThrow(() -> sanitizationService.validateSafeText("Asset KD-LAP-001 assigned to Finance", "description"));
        assertDoesNotThrow(() -> sanitizationService.validateSafeText("Serial CSCO-2960X-774", "serialNumber"));
        assertDoesNotThrow(() -> sanitizationService.validateSafeText("", "emptyField"));
        assertDoesNotThrow(() -> sanitizationService.validateSafeText(null, "nullField"));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "rm -rf /",
            "test; cat /etc/passwd",
            "ping 127.0.0.1 && dir",
            "test || cmd.exe /c calc",
            "eval('dangerous code')",
            "exec('powershell.exe -enc ...')",
            "$(whoami)",
            "`uname -a`",
            "del /f C:\\Windows\\System32",
            "format c:"
    })
    @DisplayName("Should detect and block OS command injection patterns")
    void shouldBlockCommandInjection(String payload) {
        SecurityException ex = assertThrows(SecurityException.class, 
                () -> sanitizationService.validateSafeText(payload, "testInput"));
        assertTrue(ex.getMessage().contains("Shell command or script execution syntax is strictly prohibited"));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "<script>alert('XSS')</script>",
            "<script src='http://attacker.com/evil.js'></script>",
            "<iframe src='javascript:alert(1)'>",
            "javascript:void(0)",
            "<img src=x onerror=alert(1)>",
            "<body onload=stealCookies()>",
            "<button onclick=maliciousCall()>"
    })
    @DisplayName("Should detect and block XSS script and DOM event handler injection")
    void shouldBlockXssInjection(String payload) {
        assertThrows(SecurityException.class, 
                () -> sanitizationService.validateSafeText(payload, "userInput"));
    }

    @Test
    @DisplayName("Should properly escape HTML entities for display")
    void shouldSanitizeForDisplay() {
        String unsafe = "<div class=\"user-data\">O'Reilly & Sons</div>";
        String escaped = sanitizationService.sanitizeForDisplay(unsafe);

        assertFalse(escaped.contains("<"));
        assertFalse(escaped.contains(">"));
        assertFalse(escaped.contains("\""));
        assertFalse(escaped.contains("'"));
        assertTrue(escaped.contains("&lt;"));
        assertTrue(escaped.contains("&gt;"));
        assertTrue(escaped.contains("&amp;"));
    }
}
