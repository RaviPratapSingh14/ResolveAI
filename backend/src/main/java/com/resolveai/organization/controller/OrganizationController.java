package com.resolveai.organization.controller;

import com.resolveai.common.dto.ApiResponse;
import com.resolveai.common.security.SecurityUtils;
import com.resolveai.common.security.UserPrincipal;
import com.resolveai.organization.dto.OrganizationDto;
import com.resolveai.organization.dto.UpdateOrganizationRequest;
import com.resolveai.organization.service.OrganizationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/organizations")
@RequiredArgsConstructor
@Tag(name = "Organization Management", description = "Endpoints for multi-tenant organization workspaces and subscription tiers")
public class OrganizationController {

    private final OrganizationService organizationService;

    @GetMapping("/current")
    @Operation(summary = "Get current organization", description = "Returns active tenant workspace profile for authenticated user")
    public ResponseEntity<ApiResponse<OrganizationDto>> getCurrentOrganization() {
        UserPrincipal principal = SecurityUtils.getCurrentUser();
        OrganizationDto dto = organizationService.getOrganization(principal.getOrganizationId());
        return ResponseEntity.ok(ApiResponse.ok(dto, "Current organization retrieved"));
    }

    @PatchMapping("/current")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update current organization", description = "Updates organization name or tier (Admin only)")
    public ResponseEntity<ApiResponse<OrganizationDto>> updateCurrentOrganization(
            @Valid @RequestBody UpdateOrganizationRequest request) {

        UserPrincipal principal = SecurityUtils.getCurrentUser();
        OrganizationDto dto = organizationService.updateOrganization(
                principal.getOrganizationId(), request, principal);
        return ResponseEntity.ok(ApiResponse.ok(dto, "Organization updated successfully"));
    }
}
