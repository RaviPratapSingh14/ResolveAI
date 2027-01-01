package com.resolveai.user.controller;

import com.resolveai.common.dto.ApiResponse;
import com.resolveai.common.dto.PageResponse;
import com.resolveai.common.security.SecurityUtils;
import com.resolveai.common.security.UserPrincipal;
import com.resolveai.user.dto.CreateAgentRequest;
import com.resolveai.user.dto.UpdateUserRequest;
import com.resolveai.user.dto.UserDto;
import com.resolveai.user.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
@Tag(name = "User Management", description = "Endpoints for user directory, agents, and profile management")
public class UserController {

    private final UserService userService;

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'AGENT')")
    @Operation(summary = "List organization users", description = "Paginated list of users scoped to current tenant (Admin and Agent only)")
    public ResponseEntity<ApiResponse<PageResponse<UserDto>>> listUsers(
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {

        UserPrincipal principal = SecurityUtils.getCurrentUser();
        PageResponse<UserDto> response = PageResponse.from(
                userService.getUsersByOrg(principal.getOrganizationId(), pageable));
        return ResponseEntity.ok(ApiResponse.ok(response, "Users retrieved successfully"));
    }

    @GetMapping("/agents")
    @PreAuthorize("hasAnyRole('ADMIN', 'AGENT')")
    @Operation(summary = "List support agents", description = "Returns all support agents and admins in current organization for assignment dropdowns")
    public ResponseEntity<ApiResponse<List<UserDto>>> listAgents() {
        UserPrincipal principal = SecurityUtils.getCurrentUser();
        List<UserDto> agents = userService.getAgentsByOrg(principal.getOrganizationId());
        return ResponseEntity.ok(ApiResponse.ok(agents, "Agents retrieved successfully"));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'AGENT')")
    @Operation(summary = "Get user by ID", description = "Fetches user details by UUID within tenant boundary")
    public ResponseEntity<ApiResponse<UserDto>> getUserById(@PathVariable UUID id) {
        UserPrincipal principal = SecurityUtils.getCurrentUser();
        UserDto user = userService.getUserById(principal.getOrganizationId(), id);
        return ResponseEntity.ok(ApiResponse.ok(user, "User details retrieved"));
    }

    @PostMapping("/agents")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Create support agent", description = "Provisions a new agent or admin account in the organization (Admin only)")
    public ResponseEntity<ApiResponse<UserDto>> createAgent(@Valid @RequestBody CreateAgentRequest request) {
        UserPrincipal principal = SecurityUtils.getCurrentUser();
        UserDto created = userService.createAgent(principal.getOrganizationId(), request, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created(created, "Support agent account created successfully"));
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'AGENT')")
    @Operation(summary = "Update user profile", description = "Updates user account fields. Role/active changes require Admin.")
    public ResponseEntity<ApiResponse<UserDto>> updateUser(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateUserRequest request) {

        UserPrincipal principal = SecurityUtils.getCurrentUser();
        UserDto updated = userService.updateUser(principal.getOrganizationId(), id, request, principal);
        return ResponseEntity.ok(ApiResponse.ok(updated, "User updated successfully"));
    }
}
