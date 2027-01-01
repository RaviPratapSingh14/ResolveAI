package com.resolveai.audit.controller;

import com.resolveai.audit.dto.AuditLogDto;
import com.resolveai.audit.service.AuditLogService;
import com.resolveai.common.dto.ApiResponse;
import com.resolveai.common.dto.PageResponse;
import com.resolveai.common.security.SecurityUtils;
import com.resolveai.common.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('ADMIN', 'AGENT')")
@Tag(name = "Audit Logging", description = "Endpoints for compliance audit trail and operational event history")
public class AuditLogController {

    private final AuditLogService auditLogService;

    @GetMapping("/tickets/{ticketId}/audit-logs")
    @Operation(summary = "Get ticket audit logs", description = "Retrieves complete chronological timeline of events for a ticket")
    public ResponseEntity<ApiResponse<List<AuditLogDto>>> getTicketAuditLogs(@PathVariable UUID ticketId) {
        UserPrincipal principal = SecurityUtils.getCurrentUser();
        List<AuditLogDto> logs = auditLogService.getEntityAuditLogs(
                principal.getOrganizationId(), "TICKET", ticketId.toString());
        return ResponseEntity.ok(ApiResponse.ok(logs, "Audit logs retrieved"));
    }

    @GetMapping("/audit-logs/recent")
    @Operation(summary = "Get recent organization audit activity", description = "Paginated audit stream of all organization actions")
    public ResponseEntity<ApiResponse<PageResponse<AuditLogDto>>> getRecentAuditLogs(
            @PageableDefault(size = 20, sort = "timestamp", direction = Sort.Direction.DESC) Pageable pageable) {

        UserPrincipal principal = SecurityUtils.getCurrentUser();
        PageResponse<AuditLogDto> response = PageResponse.from(
                auditLogService.getRecentAuditLogs(principal.getOrganizationId(), pageable));
        return ResponseEntity.ok(ApiResponse.ok(response, "Recent audit logs retrieved"));
    }
}
