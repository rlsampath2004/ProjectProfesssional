package com.kothari.dashboard.employee.controller;

import com.kothari.dashboard.auth.entity.User;
import com.kothari.dashboard.common.ApiResponse;
import com.kothari.dashboard.common.PageResponse;
import com.kothari.dashboard.employee.dto.EmployeeRequestDto;
import com.kothari.dashboard.employee.dto.EmployeeResponseDto;
import com.kothari.dashboard.employee.dto.ExitClearanceDto;
import com.kothari.dashboard.employee.entity.EmployeeStatus;
import com.kothari.dashboard.employee.service.EmployeeService;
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
@RequestMapping("/api/employees")
@RequiredArgsConstructor
@PreAuthorize("isAuthenticated()")
public class EmployeeController {

    private final EmployeeService employeeService;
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
    public ResponseEntity<ApiResponse<PageResponse<EmployeeResponseDto>>> getEmployees(
            @AuthenticationPrincipal User currentUser,
            @RequestParam(required = false) EmployeeStatus status,
            @RequestParam(required = false) String query,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {

        UUID ownerId = getAuthenticatedUserId(currentUser);
        PageResponse<EmployeeResponseDto> response = employeeService.getAllEmployees(ownerId, status, query, pageable);
        return ResponseEntity.ok(ApiResponse.ok(response));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER', 'AUDITOR')")
    public ResponseEntity<ApiResponse<EmployeeResponseDto>> getEmployeeById(
            @AuthenticationPrincipal User currentUser, 
            @PathVariable UUID id) {
        UUID ownerId = getAuthenticatedUserId(currentUser);
        EmployeeResponseDto response = employeeService.getEmployeeById(ownerId, id);
        return ResponseEntity.ok(ApiResponse.ok(response));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER')")
    public ResponseEntity<ApiResponse<EmployeeResponseDto>> createEmployee(
            @AuthenticationPrincipal User currentUser,
            @Valid @RequestBody EmployeeRequestDto requestDto,
            HttpServletRequest request) {

        // Sanitize free-text fields
        commandSanitizationService.validateSafeText(requestDto.getFullName(), "Employee Name");
        commandSanitizationService.validateSafeText(requestDto.getDepartment(), "Department");
        commandSanitizationService.validateSafeText(requestDto.getNotes(), "Notes");

        UUID ownerId = getAuthenticatedUserId(currentUser);
        EmployeeResponseDto created = employeeService.createEmployee(ownerId, requestDto);
        adminAuditLoggingService.logAdminAction(
                currentUser.getUsername(), "CREATE_EMPLOYEE", "Employee/" + created.getId(),
                request.getRemoteAddr(), request.getHeader("User-Agent"),
                "Name: " + requestDto.getFullName());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Employee registered successfully", created));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER')")
    public ResponseEntity<ApiResponse<EmployeeResponseDto>> updateEmployee(
            @AuthenticationPrincipal User currentUser,
            @PathVariable UUID id,
            @Valid @RequestBody EmployeeRequestDto requestDto,
            HttpServletRequest request) {

        // Sanitize free-text fields
        commandSanitizationService.validateSafeText(requestDto.getFullName(), "Employee Name");
        commandSanitizationService.validateSafeText(requestDto.getDepartment(), "Department");
        commandSanitizationService.validateSafeText(requestDto.getNotes(), "Notes");

        UUID ownerId = getAuthenticatedUserId(currentUser);
        EmployeeResponseDto updated = employeeService.updateEmployee(ownerId, id, requestDto);
        adminAuditLoggingService.logAdminAction(
                currentUser.getUsername(), "UPDATE_EMPLOYEE", "Employee/" + id,
                request.getRemoteAddr(), request.getHeader("User-Agent"), "");
        return ResponseEntity.ok(ApiResponse.ok("Employee profile updated", updated));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('OWNER')")
    public ResponseEntity<ApiResponse<Void>> deleteEmployee(
            @AuthenticationPrincipal User currentUser, 
            @PathVariable UUID id,
            HttpServletRequest request) {
        UUID ownerId = getAuthenticatedUserId(currentUser);
        employeeService.deleteEmployee(ownerId, id);
        adminAuditLoggingService.logAdminAction(
                currentUser.getUsername(), "DELETE_EMPLOYEE", "Employee/" + id,
                request.getRemoteAddr(), request.getHeader("User-Agent"), "");
        return ResponseEntity.ok(ApiResponse.ok("Employee removed successfully", null));
    }

    @GetMapping("/{id}/clearance")
    @PreAuthorize("hasAnyRole('OWNER', 'IT_MANAGER', 'AUDITOR')")
    public ResponseEntity<ApiResponse<ExitClearanceDto>> getExitClearance(
            @AuthenticationPrincipal User currentUser, 
            @PathVariable UUID id) {
        UUID ownerId = getAuthenticatedUserId(currentUser);
        ExitClearanceDto clearance = employeeService.getExitClearance(ownerId, id);
        return ResponseEntity.ok(ApiResponse.ok(clearance));
    }
}

