package com.kothari.dashboard.security.service;

import com.kothari.dashboard.security.entity.SecurityEvent;
import com.kothari.dashboard.security.entity.SecurityEventType;
import com.kothari.dashboard.security.repository.SecurityEventRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Enterprise Audit Logging Service for Administrative Actions.
 * Asynchronously logs privileged security events and administrative modifications
 * to an immutable audit ledger with user identity, IP address, and operation details.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AdminAuditLoggingService {

    private final SecurityEventRepository securityEventRepository;

    @Async
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void logAdminAction(String username, String action, String targetEntity, String ipAddress, String userAgent, String details) {
        try {
            SecurityEvent event = SecurityEvent.builder()
                    .eventType(SecurityEventType.ADMIN_ACTION)
                    .username(username != null ? username : "ANONYMOUS_OR_SYSTEM")
                    .ipAddress(ipAddress)
                    .userAgent(userAgent)
                    .details(String.format("Action: %s | Target: %s | %s", action, targetEntity, details != null ? details : ""))
                    .severity("WARN")
                    .build();

            securityEventRepository.save(event);
            log.info("[ADMIN AUDIT] User '{}' performed '{}' on '{}' from IP '{}'", username, action, targetEntity, ipAddress);
        } catch (Exception e) {
            log.error("Failed to write administrative audit log entry", e);
        }
    }

    @Async
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void logPermissionDenied(String username, String resourceAttempted, String ipAddress, String userAgent) {
        try {
            SecurityEvent event = SecurityEvent.builder()
                    .eventType(SecurityEventType.PERMISSION_DENIED)
                    .username(username != null ? username : "UNAUTHENTICATED")
                    .ipAddress(ipAddress)
                    .userAgent(userAgent)
                    .details("Access violation attempted on resource: " + resourceAttempted)
                    .severity("CRITICAL")
                    .build();

            securityEventRepository.save(event);
            log.warn("[ACCESS VIOLATION] User '{}' was denied access to '{}' from IP '{}'", username, resourceAttempted, ipAddress);
        } catch (Exception e) {
            log.error("Failed to log permission denied event", e);
        }
    }
}

