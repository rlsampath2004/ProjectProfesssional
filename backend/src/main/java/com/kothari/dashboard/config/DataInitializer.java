package com.kothari.dashboard.config;

import com.kothari.dashboard.auth.entity.Role;
import com.kothari.dashboard.auth.entity.User;
import com.kothari.dashboard.auth.repository.UserRepository;
import com.kothari.dashboard.auth.service.MfaService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Initial Admin Bootstrap Component:
 * Ensures the primary CEO/Owner administrator account exists on first boot
 * without seeding any sample or mock domain records.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final MfaService mfaService;

    @org.springframework.beans.factory.annotation.Value("${app.security.initial-admin-password:KothariAdmin@2026!}")
    private String initialAdminPassword;

    @Override
    @Transactional
    public void run(String... args) {
        if (userRepository.count() == 0) {
            log.info("No accounts found. Creating initial CEO/Owner administrator account...");

            var key = mfaService.generateSecretKey();

            User owner = User.builder()
                    .username("admin")
                    .email("admin@kothari.com")
                    .passwordHash(passwordEncoder.encode(initialAdminPassword))
                    .role(Role.ROLE_OWNER)
                    .mfaEnabled(false) // Initially false until first QR scan setup
                    .mfaSecret(key.getKey())
                    .tokenVersion(1)
                    .failedLoginAttempts(0)
                    .build();

            userRepository.save(owner);

            log.info("=================================================================");
            log.info("INITIAL ADMIN ACCOUNT CREATED SUCCESSFULLY");
            log.info("Username: admin");
            log.info("Default Password: [REDACTED — check your deployment configuration or contact the system administrator]");
            log.info("MFA Secret: [REDACTED — stored securely in the database]");
            log.info("Setup URL: {}", mfaService.getOtpAuthUrl("admin", key.getKey()));
            log.info("Please log in and configure your Google Authenticator 2FA immediately.");
            log.info("=================================================================");
        }
    }
}
