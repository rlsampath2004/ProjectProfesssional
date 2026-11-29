package com.kothari.dashboard.audit.controller;

import com.kothari.dashboard.audit.dto.*;
import com.kothari.dashboard.audit.service.AuditService;
import com.kothari.dashboard.auth.entity.User;
import com.kothari.dashboard.common.ApiResponse;
import com.kothari.dashboard.common.PageResponse;
import com.kothari.dashboard.security.service.AdminAuditLoggingService;
import com.kothari.dashboard.security.service.CommandSanitizationService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/audit")
@RequiredArgsConstructor
@PreAuthorize("isAuthenticated()")
public class AuditController {

    private final AuditService auditService;
    private final AdminAuditLoggingService adminAuditLoggingService;
    private final CommandSanitizationService commandSanitizationService;

    private UUID getAuthenticatedUserId(User currentUser) {
        if (currentUser == null) {
            throw new AccessDeniedException("Authentication required: Missing or invalid security context.");
        }
        return currentUser.getId();
    }

    @GetMapping("/sessions")
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER', 'AUDITOR')")
    public ResponseEntity<ApiResponse<PageResponse<AuditSessionResponseDto>>> getSessions(
            @AuthenticationPrincipal User currentUser,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {

        UUID ownerId = getAuthenticatedUserId(currentUser);
        PageResponse<AuditSessionResponseDto> response = auditService.getAllSessions(ownerId, pageable);
        return ResponseEntity.ok(ApiResponse.ok(response));
    }

    @GetMapping("/sessions/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER', 'AUDITOR')")
    public ResponseEntity<ApiResponse<AuditSessionResponseDto>> getSessionById(
            @AuthenticationPrincipal User currentUser, 
            @PathVariable UUID id) {
        UUID ownerId = getAuthenticatedUserId(currentUser);
        AuditSessionResponseDto response = auditService.getSessionById(ownerId, id);
        return ResponseEntity.ok(ApiResponse.ok(response));
    }

    @PostMapping("/sessions")
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER', 'AUDITOR')")
    public ResponseEntity<ApiResponse<AuditSessionResponseDto>> createSession(
            @AuthenticationPrincipal User currentUser,
            @Valid @RequestBody AuditSessionRequestDto requestDto) {

        UUID ownerId = getAuthenticatedUserId(currentUser);
        AuditSessionResponseDto created = auditService.createSession(ownerId, requestDto);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Audit stocktake session initialized", created));
    }

    @PostMapping("/sessions/{id}/scan")
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER', 'AUDITOR')")
    public ResponseEntity<ApiResponse<AuditScanResponseDto>> scanItem(
            @AuthenticationPrincipal User currentUser,
            @PathVariable UUID id,
            @Valid @RequestBody AuditScanRequestDto scanDto) {

        // Sanitize free-text scan fields
        commandSanitizationService.validateSafeText(scanDto.getRemarks(), "Scan Remarks");
        commandSanitizationService.validateSafeText(scanDto.getActualLocation(), "Actual Location");

        UUID ownerId = getAuthenticatedUserId(currentUser);
        AuditScanResponseDto response = auditService.verifyScan(ownerId, id, scanDto);
        return ResponseEntity.ok(ApiResponse.ok("Scan processed", response));
    }

    @PostMapping("/sessions/{id}/certify")
    @PreAuthorize("hasRole('OWNER')")
    public ResponseEntity<ApiResponse<AuditSessionResponseDto>> certifySession(
            @AuthenticationPrincipal User currentUser,
            @PathVariable UUID id,
            HttpServletRequest request) {

        UUID ownerId = getAuthenticatedUserId(currentUser);
        String certifiedBy = currentUser.getUsername();
        AuditSessionResponseDto response = auditService.certifySession(ownerId, id, certifiedBy);
        adminAuditLoggingService.logAdminAction(
                currentUser.getUsername(), "CERTIFY_AUDIT_SESSION", "AuditSession/" + id,
                request.getRemoteAddr(), request.getHeader("User-Agent"), "");
        return ResponseEntity.ok(ApiResponse.ok("Audit session signed and digitally sealed", response));
    }

    @GetMapping("/sessions/{id}/certificate")
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER', 'AUDITOR')")
    public ResponseEntity<ApiResponse<AuditCertificateDto>> getCertificate(
            @AuthenticationPrincipal User currentUser, 
            @PathVariable UUID id) {
        UUID ownerId = getAuthenticatedUserId(currentUser);
        AuditCertificateDto certificate = auditService.getCertificate(ownerId, id);
        return ResponseEntity.ok(ApiResponse.ok(certificate));
    }

    @GetMapping("/discrepancies")
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER', 'AUDITOR')")
    public ResponseEntity<ApiResponse<PageResponse<AuditDiscrepancyResponseDto>>> getDiscrepancies(
            @AuthenticationPrincipal User currentUser,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {

        UUID ownerId = getAuthenticatedUserId(currentUser);
        PageResponse<AuditDiscrepancyResponseDto> response = auditService.getAllDiscrepancies(ownerId, pageable);
        return ResponseEntity.ok(ApiResponse.ok(response));
    }

    @PostMapping("/discrepancies")
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER', 'AUDITOR')")
    public ResponseEntity<ApiResponse<AuditDiscrepancyResponseDto>> createDiscrepancy(
            @AuthenticationPrincipal User currentUser,
            @Valid @RequestBody AuditDiscrepancyRequestDto requestDto) {

        UUID ownerId = getAuthenticatedUserId(currentUser);
        AuditDiscrepancyResponseDto created = auditService.createDiscrepancy(ownerId, requestDto);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Discrepancy ticket created", created));
    }

    @PatchMapping("/discrepancies/{id}/resolve")
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER')")
    public ResponseEntity<ApiResponse<AuditDiscrepancyResponseDto>> resolveDiscrepancy(
            @AuthenticationPrincipal User currentUser,
            @PathVariable UUID id,
            @RequestParam(required = false) String remarks,
            HttpServletRequest request) {

        // Sanitize remarks against injection
        commandSanitizationService.validateSafeText(remarks, "Resolution Remarks");

        UUID ownerId = getAuthenticatedUserId(currentUser);
        AuditDiscrepancyResponseDto resolved = auditService.resolveDiscrepancy(ownerId, id, remarks);
        adminAuditLoggingService.logAdminAction(
                currentUser.getUsername(), "RESOLVE_DISCREPANCY", "AuditDiscrepancy/" + id,
                request.getRemoteAddr(), request.getHeader("User-Agent"),
                remarks != null ? "Remarks: " + remarks : "");
        return ResponseEntity.ok(ApiResponse.ok("Discrepancy marked as resolved", resolved));
    }
}

