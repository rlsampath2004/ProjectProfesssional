package com.kothari.dashboard.asset.controller;

import com.kothari.dashboard.asset.dto.*;
import com.kothari.dashboard.asset.entity.AssetStatus;
import com.kothari.dashboard.asset.entity.AssetType;
import com.kothari.dashboard.asset.service.AssetService;
import com.kothari.dashboard.auth.entity.User;
import com.kothari.dashboard.common.ApiResponse;
import com.kothari.dashboard.common.PageResponse;
import com.kothari.dashboard.security.service.AdminAuditLoggingService;
import com.kothari.dashboard.security.service.CommandSanitizationService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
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

import java.io.IOException;
import java.io.PrintWriter;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/assets")
@RequiredArgsConstructor
@PreAuthorize("isAuthenticated()")
public class AssetController {

    private final AssetService assetService;
    private final AdminAuditLoggingService adminAuditLoggingService;
    private final CommandSanitizationService commandSanitizationService;

    private UUID getAuthenticatedUserId(User currentUser) {
        if (currentUser == null) {
            throw new AccessDeniedException("Authentication required: Missing or invalid security context.");
        }
        return currentUser.getId();
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER', 'AUDITOR')")
    public ResponseEntity<ApiResponse<PageResponse<AssetResponseDto>>> getAssets(
            @AuthenticationPrincipal User currentUser,
            @RequestParam(required = false) AssetStatus status,
            @RequestParam(required = false) AssetType type,
            @RequestParam(required = false) String query,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {

        UUID ownerId = getAuthenticatedUserId(currentUser);
        PageResponse<AssetResponseDto> response = assetService.getAllAssets(ownerId, status, type, query, pageable);
        return ResponseEntity.ok(ApiResponse.ok(response));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER', 'AUDITOR')")
    public ResponseEntity<ApiResponse<AssetResponseDto>> getAssetById(
            @AuthenticationPrincipal User currentUser, 
            @PathVariable UUID id) {
        UUID ownerId = getAuthenticatedUserId(currentUser);
        AssetResponseDto response = assetService.getAssetById(ownerId, id);
        return ResponseEntity.ok(ApiResponse.ok(response));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER')")
    public ResponseEntity<ApiResponse<AssetResponseDto>> createAsset(
            @AuthenticationPrincipal User currentUser,
            @Valid @RequestBody AssetRequestDto requestDto,
            HttpServletRequest request) {

        // Sanitize free-text fields against command/XSS injection
        commandSanitizationService.validateSafeText(requestDto.getName(), "Asset Name");
        commandSanitizationService.validateSafeText(requestDto.getNotes(), "Notes");
        commandSanitizationService.validateSafeText(requestDto.getLocation(), "Location");
        commandSanitizationService.validateSafeText(requestDto.getBrand(), "Brand");
        commandSanitizationService.validateSafeText(requestDto.getModel(), "Model");

        UUID ownerId = getAuthenticatedUserId(currentUser);
        AssetResponseDto created = assetService.createAsset(ownerId, requestDto);
        adminAuditLoggingService.logAdminAction(
                currentUser.getUsername(), "CREATE_ASSET", "Asset/" + created.getId(),
                request.getRemoteAddr(), request.getHeader("User-Agent"),
                "Tag: " + requestDto.getAssetTag());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Asset enrolled successfully", created));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER')")
    public ResponseEntity<ApiResponse<AssetResponseDto>> updateAsset(
            @AuthenticationPrincipal User currentUser,
            @PathVariable UUID id,
            @Valid @RequestBody AssetRequestDto requestDto,
            HttpServletRequest request) {

        // Sanitize free-text fields against command/XSS injection
        commandSanitizationService.validateSafeText(requestDto.getName(), "Asset Name");
        commandSanitizationService.validateSafeText(requestDto.getNotes(), "Notes");
        commandSanitizationService.validateSafeText(requestDto.getLocation(), "Location");
        commandSanitizationService.validateSafeText(requestDto.getBrand(), "Brand");
        commandSanitizationService.validateSafeText(requestDto.getModel(), "Model");

        UUID ownerId = getAuthenticatedUserId(currentUser);
        AssetResponseDto updated = assetService.updateAsset(ownerId, id, requestDto);
        adminAuditLoggingService.logAdminAction(
                currentUser.getUsername(), "UPDATE_ASSET", "Asset/" + id,
                request.getRemoteAddr(), request.getHeader("User-Agent"), "");
        return ResponseEntity.ok(ApiResponse.ok("Asset updated successfully", updated));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('OWNER')")
    public ResponseEntity<ApiResponse<Void>> deleteAsset(
            @AuthenticationPrincipal User currentUser,
            @PathVariable UUID id,
            HttpServletRequest request) {
        UUID ownerId = getAuthenticatedUserId(currentUser);
        assetService.deleteAsset(ownerId, id);
        adminAuditLoggingService.logAdminAction(
                currentUser.getUsername(), "DELETE_ASSET", "Asset/" + id,
                request.getRemoteAddr(), request.getHeader("User-Agent"), "");
        return ResponseEntity.ok(ApiResponse.ok("Asset deleted successfully", null));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER')")
    public ResponseEntity<ApiResponse<AssetResponseDto>> updateStatus(
            @AuthenticationPrincipal User currentUser,
            @PathVariable UUID id,
            @Valid @RequestBody AssetStatusUpdateDto updateDto,
            HttpServletRequest request) {

        // Sanitize free-text fields
        commandSanitizationService.validateSafeText(updateDto.getReason(), "Status Change Reason");
        commandSanitizationService.validateSafeText(updateDto.getNewLocation(), "Location");

        UUID ownerId = getAuthenticatedUserId(currentUser);
        AssetResponseDto updated = assetService.updateAssetStatus(ownerId, id, updateDto);
        adminAuditLoggingService.logAdminAction(
                currentUser.getUsername(), "UPDATE_ASSET_STATUS", "Asset/" + id,
                request.getRemoteAddr(), request.getHeader("User-Agent"),
                "New status: " + (updateDto.getNewStatus() != null ? updateDto.getNewStatus().name() : "N/A"));
        return ResponseEntity.ok(ApiResponse.ok("Status transition recorded", updated));
    }

    @GetMapping("/{id}/history")
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER', 'AUDITOR')")
    public ResponseEntity<ApiResponse<List<AssetHistoryResponseDto>>> getHistory(
            @AuthenticationPrincipal User currentUser, 
            @PathVariable UUID id) {
        UUID ownerId = getAuthenticatedUserId(currentUser);
        List<AssetHistoryResponseDto> history = assetService.getAssetHistory(ownerId, id);
        return ResponseEntity.ok(ApiResponse.ok(history));
    }

    @GetMapping("/{id}/depreciation")
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER', 'AUDITOR')")
    public ResponseEntity<ApiResponse<AssetDepreciationDto>> getDepreciation(
            @AuthenticationPrincipal User currentUser, 
            @PathVariable UUID id) {
        UUID ownerId = getAuthenticatedUserId(currentUser);
        AssetDepreciationDto depreciation = assetService.calculateDepreciation(ownerId, id);
        return ResponseEntity.ok(ApiResponse.ok(depreciation));
    }

    /**
     * Hardened CSV Export:
     * Neutralizes CSV Formula Injection (prepends single quote ' to cells starting with =, +, -, @)
     */
    @GetMapping("/export/csv")
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER')")
    public void exportCsv(
            @AuthenticationPrincipal User currentUser, 
            HttpServletResponse response) throws IOException {
        UUID ownerId = getAuthenticatedUserId(currentUser);
        List<AssetResponseDto> assets = assetService.getAllForExport(ownerId);

        response.setContentType("text/csv");
        response.setHeader("Content-Disposition", "attachment; filename=\"kothari_assets_" + System.currentTimeMillis() + ".csv\"");

        try (PrintWriter writer = response.getWriter()) {
            writer.println("Asset Tag,Name,Type,Serial Number,Brand,Model,Status,Condition,Location,Assigned To,Purchase Cost,Purchase Date");

            for (AssetResponseDto a : assets) {
                writer.println(String.format("%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s",
                        sanitizeCsv(a.getAssetTag()),
                        sanitizeCsv(a.getName()),
                        a.getType() != null ? a.getType().name() : "",
                        sanitizeCsv(a.getSerialNumber()),
                        sanitizeCsv(a.getBrand()),
                        sanitizeCsv(a.getModel()),
                        a.getStatus() != null ? a.getStatus().name() : "",
                        sanitizeCsv(a.getCondition()),
                        sanitizeCsv(a.getLocation()),
                        sanitizeCsv(a.getAssignedEmployeeName()),
                        a.getPurchaseCost() != null ? a.getPurchaseCost().toString() : "0.00",
                        a.getPurchaseDate() != null ? a.getPurchaseDate().toString() : ""
                ));
            }
        }
    }

    private String sanitizeCsv(String value) {
        if (value == null) return "";
        String clean = value.replace("\"", "\"\"");
        // Neutralize Excel Formula Injection
        if (clean.startsWith("=") || clean.startsWith("+") || clean.startsWith("-") || clean.startsWith("@")) {
            clean = "'" + clean;
        }
        return "\"" + clean + "\"";
    }
}

