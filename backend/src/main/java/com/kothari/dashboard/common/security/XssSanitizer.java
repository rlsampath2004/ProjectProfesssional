package com.kothari.dashboard.common.security;

import org.springframework.web.util.HtmlUtils;

import java.util.regex.Pattern;

/**
 * Enterprise XSS (Cross-Site Scripting) Defense Utility.
 * Sanitizes incoming user form inputs, strips malicious active script payloads,
 * removes javascript: pseudo-protocols, and neutralizes inline DOM event handlers.
 */
public final class XssSanitizer {

    private static final Pattern SCRIPT_TAG_PATTERN = Pattern.compile("<script\\b[^<]*(?:(?!<\\/script>)<[^<]*)*<\\/script>", Pattern.CASE_INSENSITIVE);
    private static final Pattern EVENT_HANDLER_PATTERN = Pattern.compile("(?i)\\bon\\w+\\s*=\\s*(\"[^\"]*\"|'[^']*'|[^\\s>]+)");
    private static final Pattern JAVASCRIPT_PROTOCOL_PATTERN = Pattern.compile("(?i)javascript\\s*:");
    private static final Pattern VBSCRIPT_PROTOCOL_PATTERN = Pattern.compile("(?i)vbscript\\s*:");
    private static final Pattern DATA_HTML_PATTERN = Pattern.compile("(?i)data\\s*:\\s*text\\/html");
    private static final Pattern IFRAME_PATTERN = Pattern.compile("<iframe\\b[^<]*(?:(?!<\\/iframe>)<[^<]*)*<\\/iframe>", Pattern.CASE_INSENSITIVE);
    private static final Pattern OBJECT_TAG_PATTERN = Pattern.compile("<(object|embed|applet)\\b[^<]*(?:(?!<\\/(object|embed|applet)>)<[^<]*)*<\\/(object|embed|applet)>", Pattern.CASE_INSENSITIVE);

    private XssSanitizer() {
        // Static utility class
    }

    /**
     * Sanitizes user input string:
     * - Strips script tags, iframes, object/embed tags
     * - Neutralizes onload/onerror/onclick event handlers
     * - Strips javascript: and vbscript: URIs
     * - Trims excess whitespace
     */
    public static String sanitize(String input) {
        if (input == null) {
            return null;
        }

        String cleaned = input.trim();
        if (cleaned.isEmpty()) {
            return cleaned;
        }

        cleaned = SCRIPT_TAG_PATTERN.matcher(cleaned).replaceAll("");
        cleaned = IFRAME_PATTERN.matcher(cleaned).replaceAll("");
        cleaned = OBJECT_TAG_PATTERN.matcher(cleaned).replaceAll("");
        cleaned = EVENT_HANDLER_PATTERN.matcher(cleaned).replaceAll("");
        cleaned = JAVASCRIPT_PROTOCOL_PATTERN.matcher(cleaned).replaceAll("");
        cleaned = VBSCRIPT_PROTOCOL_PATTERN.matcher(cleaned).replaceAll("");
        cleaned = DATA_HTML_PATTERN.matcher(cleaned).replaceAll("");

        return cleaned;
    }

    /**
     * Strictly escapes all HTML special characters (<, >, &, ", ') for output rendering safety.
     */
    public static String escapeHtml(String input) {
        if (input == null) {
            return null;
        }
        return HtmlUtils.htmlEscape(sanitize(input));
    }
}

