package com.kothari.dashboard.security.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.regex.Pattern;

/**
 * Command & Chat Text Sanitization Service.
 * Blocks OS Command Injection, Prompt / Shell Exploits, and Dangerous Tools
 * from entering through user text inputs, chat prompts, and search queries.
 */
@Slf4j
@Service
public class CommandSanitizationService {

    // Regex to detect dangerous shell execution, backticks, pipes, subshells, and dangerous binaries
    private static final Pattern DANGEROUS_SHELL_PATTERN = Pattern.compile(
            "(?i)(;|\\|\\||&&|\\|`|\\$\\([^)]+\\)|`[^`]+`|\\b(cmd\\.exe|powershell|bash|sh|zsh|eval|exec|system|popen|subprocess|rm\\s+-rf|del\\s+/f)\\b|\\bformat\\s+[a-z]:)",
            Pattern.CASE_INSENSITIVE
    );

    // Regex to detect HTML script tags, onload, onerror, iframe injection
    private static final Pattern XSS_SCRIPT_PATTERN = Pattern.compile(
            "(?i)(<script[^>]*>.*?</script>|<iframe[^>]*>|javascript:|onerror\\s*=|onload\\s*=|onclick\\s*=)",
            Pattern.CASE_INSENSITIVE | Pattern.DOTALL
    );

    /**
     * Inspects text for command injection attempts.
     * Throws SecurityException if malicious shell or tool invocation patterns are discovered.
     */
    public void validateSafeText(String input, String fieldName) {
        if (input == null || input.isBlank()) {
            return;
        }

        if (DANGEROUS_SHELL_PATTERN.matcher(input).find()) {
            log.warn("BLOCKED command injection attempt in field [{}]: '{}'", fieldName, input);
            throw new SecurityException("Security violation: Shell command or script execution syntax is strictly prohibited in " + fieldName);
        }

        if (XSS_SCRIPT_PATTERN.matcher(input).find()) {
            log.warn("BLOCKED XSS script injection in field [{}]: '{}'", fieldName, input);
            throw new SecurityException("Security violation: Executable script tags are strictly prohibited in " + fieldName);
        }
    }

    /**
     * Sanitizes general text input by neutralizing dangerous HTML/Script entities.
     */
    public String sanitizeForDisplay(String input) {
        if (input == null) return null;
        return input.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#x27;")
                .replace("/", "&#x2F;");
    }
}

