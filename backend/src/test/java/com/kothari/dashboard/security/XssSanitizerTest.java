package com.kothari.dashboard.security;

import com.kothari.dashboard.common.security.XssSanitizer;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("XSS Sanitizer Defense Utility Tests")
class XssSanitizerTest {

    @Test
    @DisplayName("Should preserve safe string unchanged")
    void shouldPreserveSafeString() {
        String safe = "Standard asset description for Cisco Switch Catalyst 2960-X";
        assertEquals(safe, XssSanitizer.sanitize(safe));
        assertNull(XssSanitizer.sanitize(null));
        assertEquals("", XssSanitizer.sanitize(""));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "<script>alert('XSS')</script>",
            "<SCRIPT SRC=\"http://evil.com/xss.js\"></SCRIPT>",
            "<iframe src=\"javascript:alert(1)\"></iframe>",
            "<object data=\"evil.swf\"></object>",
            "<embed src=\"evil.swf\">",
            "<img src=\"x\" onerror=\"alert('hacked')\">",
            "<body onload=\"steal()\">",
            "javascript:void(0)",
            "vbscript:execute(s)"
    })
    @DisplayName("Should neutralize dangerous active scripts and DOM attributes")
    void shouldNeutralizeXssPayloads(String dangerousPayload) {
        String sanitized = XssSanitizer.sanitize(dangerousPayload);

        assertFalse(sanitized.toLowerCase().contains("<script"));
        assertFalse(sanitized.toLowerCase().contains("<iframe"));
        assertFalse(sanitized.toLowerCase().contains("onerror="));
        assertFalse(sanitized.toLowerCase().contains("onload="));
        assertFalse(sanitized.toLowerCase().contains("javascript:"));
        assertFalse(sanitized.toLowerCase().contains("vbscript:"));
    }

    @Test
    @DisplayName("Should strictly escape HTML special characters for safe output rendering")
    void shouldEscapeHtmlEntities() {
        String input = "<tag attr='value' and \"double\"> &";
        String escaped = XssSanitizer.escapeHtml(input);

        assertFalse(escaped.contains("<"));
        assertFalse(escaped.contains(">"));
        assertFalse(escaped.contains("\""));
        assertFalse(escaped.contains("'"));
        assertTrue(escaped.contains("&lt;"));
        assertTrue(escaped.contains("&gt;"));
        assertTrue(escaped.contains("&quot;"));
        assertTrue(escaped.contains("&#39;"));
        assertTrue(escaped.contains("&amp;"));
    }
}
