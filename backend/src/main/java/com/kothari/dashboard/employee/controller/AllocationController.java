package com.kothari.dashboard.employee.controller;

import com.kothari.dashboard.auth.entity.User;
import com.kothari.dashboard.common.ApiResponse;
import com.kothari.dashboard.common.PageResponse;
import com.kothari.dashboard.employee.dto.AllocationRequestDto;
import com.kothari.dashboard.employee.dto.AllocationResponseDto;
import com.kothari.dashboard.employee.dto.AllocationReturnDto;
import com.kothari.dashboard.employee.dto.HandoverReceiptDto;
import com.kothari.dashboard.employee.entity.AllocationStatus;
import com.kothari.dashboard.employee.service.AllocationService;
import com.kothari.dashboard.security.service.AdminAuditLoggingService;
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
@RequestMapping("/api/allocations")
@RequiredArgsConstructor
@PreAuthorize("isAuthenticated()")
public class AllocationController {

    private final AllocationService allocationService;
    private final AdminAuditLoggingService adminAuditLoggingService;

    private UUID getAuthenticatedUserId(User currentUser) {
        if (currentUser == null) {
            throw new AccessDeniedException("Authentication required: Missing or invalid security context.");
        }
        return currentUser.getId();
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER', 'AUDITOR')")
    public ResponseEntity<ApiResponse<PageResponse<AllocationResponseDto>>> getAllocations(
            @AuthenticationPrincipal User currentUser,
            @RequestParam(required = false) AllocationStatus status,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {

        UUID ownerId = getAuthenticatedUserId(currentUser);
        PageResponse<AllocationResponseDto> response = allocationService.getAllAllocations(ownerId, status, pageable);
        return ResponseEntity.ok(ApiResponse.ok(response));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER', 'AUDITOR')")
    public ResponseEntity<ApiResponse<AllocationResponseDto>> getAllocationById(
            @AuthenticationPrincipal User currentUser, 
            @PathVariable UUID id) {
        UUID ownerId = getAuthenticatedUserId(currentUser);
        AllocationResponseDto response = allocationService.getAllocationById(ownerId, id);
        return ResponseEntity.ok(ApiResponse.ok(response));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER')")
    public ResponseEntity<ApiResponse<AllocationResponseDto>> allocateAsset(
            @AuthenticationPrincipal User currentUser,
            @Valid @RequestBody AllocationRequestDto requestDto,
            HttpServletRequest request) {

        UUID ownerId = getAuthenticatedUserId(currentUser);
        String authorizedBy = currentUser.getUsername();
        AllocationResponseDto response = allocationService.allocateAsset(ownerId, requestDto, authorizedBy);
        adminAuditLoggingService.logAdminAction(
                currentUser.getUsername(), "ALLOCATE_ASSET", "Allocation/" + response.getId(),
                request.getRemoteAddr(), request.getHeader("User-Agent"),
                "Asset: " + requestDto.getAssetId() + " -> Employee: " + requestDto.getEmployeeId());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Asset custody allocated successfully", response));
    }

    @PostMapping("/{id}/return")
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER')")
    public ResponseEntity<ApiResponse<AllocationResponseDto>> returnAsset(
            @AuthenticationPrincipal User currentUser,
            @PathVariable UUID id,
            @Valid @RequestBody AllocationReturnDto returnDto,
            HttpServletRequest request) {

        UUID ownerId = getAuthenticatedUserId(currentUser);
        AllocationResponseDto response = allocationService.returnAsset(ownerId, id, returnDto);
        adminAuditLoggingService.logAdminAction(
                currentUser.getUsername(), "RETURN_ASSET", "Allocation/" + id,
                request.getRemoteAddr(), request.getHeader("User-Agent"), "");
        return ResponseEntity.ok(ApiResponse.ok("Asset return processed successfully", response));
    }

    @GetMapping("/{id}/receipt")
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER', 'AUDITOR')")
    public ResponseEntity<ApiResponse<HandoverReceiptDto>> getHandoverReceipt(
            @AuthenticationPrincipal User currentUser, 
            @PathVariable UUID id) {
        UUID ownerId = getAuthenticatedUserId(currentUser);
        HandoverReceiptDto receipt = allocationService.getHandoverReceipt(ownerId, id);
        return ResponseEntity.ok(ApiResponse.ok(receipt));
    }
}

