package com.kothari.dashboard.security.controller;

import com.kothari.dashboard.auth.entity.RefreshToken;
import com.kothari.dashboard.auth.entity.User;
import com.kothari.dashboard.auth.repository.RefreshTokenRepository;
import com.kothari.dashboard.common.ApiResponse;
import com.kothari.dashboard.common.PageResponse;
import com.kothari.dashboard.security.entity.SecurityEvent;
import com.kothari.dashboard.security.repository.SecurityEventRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/security")
@RequiredArgsConstructor
public class SecurityAuditController {

    private final SecurityEventRepository securityEventRepository;
    private final RefreshTokenRepository refreshTokenRepository;

    @GetMapping("/events")
    @PreAuthorize("hasRole('OWNER')")
    public ResponseEntity<ApiResponse<PageResponse<SecurityEvent>>> getSecurityAuditEvents(
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {

        var page = securityEventRepository.findByOrderByCreatedAtDesc(pageable);
        return ResponseEntity.ok(ApiResponse.ok(PageResponse.from(page)));
    }

    @GetMapping("/sessions")
    @PreAuthorize("hasRole('OWNER')")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> getActiveSessions(
            @AuthenticationPrincipal User currentUser,
            HttpServletRequest request) {
        if (currentUser == null) {
            return ResponseEntity.status(401).body(ApiResponse.error("User is not authenticated."));
        }

        String currentUa = request.getHeader("User-Agent");
        String currentIp = request.getRemoteAddr();
        List<RefreshToken> tokens = refreshTokenRepository.findByUserAndRevokedFalseOrderByCreatedAtDesc(currentUser);
        Instant now = Instant.now();

        List<Map<String, Object>> sessions = new ArrayList<>();
        for (RefreshToken rt : tokens) {
            if (rt.getExpiryDate() != null && rt.getExpiryDate().isBefore(now)) {
                continue;
            }
            String ua = rt.getUserAgent() != null ? rt.getUserAgent() : "Unknown Client";
            String deviceType = ua.toLowerCase().contains("mobile") ? "mobile"
                    : (ua.toLowerCase().contains("ipad") || ua.toLowerCase().contains("tablet") ? "tablet" : "desktop");
            boolean isCurrent = Objects.equals(ua, currentUa) && Objects.equals(rt.getIpAddress(), currentIp);

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", rt.getId().toString());
            item.put("device", ua.length() > 60 ? ua.substring(0, 60) + "..." : ua);
            item.put("deviceType", deviceType);
            item.put("os", ua.contains("Windows") ? "Windows" : (ua.contains("Mac") ? "macOS" : (ua.contains("Linux") ? "Linux" : "Client OS")));
            item.put("browser", ua.contains("Edg") ? "Edge" : (ua.contains("Chrome") ? "Chrome" : (ua.contains("Firefox") ? "Firefox" : (ua.contains("Safari") ? "Safari" : "Browser"))));
            item.put("ipAddress", rt.getIpAddress() != null ? rt.getIpAddress() : "Unknown IP");
            item.put("lastActive", rt.getCreatedAt() != null ? rt.getCreatedAt().toString() : "");
            item.put("isCurrent", isCurrent);
            sessions.add(item);
        }

        return ResponseEntity.ok(ApiResponse.ok(sessions));
    }

    @DeleteMapping("/sessions/{id}")
    @PreAuthorize("hasRole('OWNER')")
    @Transactional
    public ResponseEntity<ApiResponse<Void>> revokeSession(
            @PathVariable UUID id,
            @AuthenticationPrincipal User currentUser) {
        if (currentUser == null) {
            return ResponseEntity.status(401).body(ApiResponse.error("User is not authenticated."));
        }
        refreshTokenRepository.findById(id).ifPresent(rt -> {
            if (rt.getUser() != null && rt.getUser().getId().equals(currentUser.getId())) {
                rt.setRevoked(true);
                refreshTokenRepository.save(rt);
            }
        });
        return ResponseEntity.ok(ApiResponse.ok("Session revoked", null));
    }
}
