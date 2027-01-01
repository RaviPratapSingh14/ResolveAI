package com.resolveai.ticket.controller;

import com.resolveai.common.dto.ApiResponse;
import com.resolveai.common.dto.PageResponse;
import com.resolveai.common.security.SecurityUtils;
import com.resolveai.common.security.UserPrincipal;
import com.resolveai.ticket.dto.*;
import com.resolveai.ticket.service.TicketService;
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

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/tickets")
@RequiredArgsConstructor
@Tag(name = "Ticket Management", description = "Endpoints for ticket intake, triage, state transitions, and assignments")
public class TicketController {

    private final TicketService ticketService;

    @PostMapping
    @Operation(summary = "Create support ticket", description = "Intake a new ticket into organization queue with initial conversation message")
    public ResponseEntity<ApiResponse<TicketDto>> createTicket(@Valid @RequestBody CreateTicketRequest request) {
        UserPrincipal principal = SecurityUtils.getCurrentUser();
        TicketDto created = ticketService.createTicket(request, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created(created, "Ticket created successfully"));
    }

    @GetMapping
    @Operation(summary = "Query tickets", description = "Filter, search, and paginate organization tickets with status, priority, and category criteria")
    public ResponseEntity<ApiResponse<PageResponse<TicketDto>>> getTickets(
            @ModelAttribute TicketFilterCriteria criteria,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {

        UserPrincipal principal = SecurityUtils.getCurrentUser();
        PageResponse<TicketDto> response = PageResponse.from(ticketService.getTickets(criteria, pageable, principal));
        return ResponseEntity.ok(ApiResponse.ok(response, "Tickets retrieved successfully"));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get ticket by ID or number", description = "Retrieves complete ticket metadata and metrics")
    public ResponseEntity<ApiResponse<TicketDto>> getTicket(@PathVariable String id) {
        UserPrincipal principal = SecurityUtils.getCurrentUser();
        TicketDto ticket;
        try {
            UUID uuid = UUID.fromString(id);
            ticket = ticketService.getTicketById(uuid, principal);
        } catch (IllegalArgumentException e) {
            ticket = ticketService.getTicketByNumber(id, principal);
        }
        return ResponseEntity.ok(ApiResponse.ok(ticket, "Ticket retrieved successfully"));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('ADMIN', 'AGENT')")
    @Operation(summary = "Update ticket status", description = "Transitions ticket state machine (e.g. OPEN -> IN_PROGRESS -> RESOLVED)")
    public ResponseEntity<ApiResponse<TicketDto>> updateTicketStatus(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateTicketStatusRequest request) {

        UserPrincipal principal = SecurityUtils.getCurrentUser();
        TicketDto updated = ticketService.updateTicketStatus(id, request.getStatus(), principal);
        return ResponseEntity.ok(ApiResponse.ok(updated, "Ticket status updated"));
    }

    @PatchMapping("/{id}/priority")
    @PreAuthorize("hasAnyRole('ADMIN', 'AGENT')")
    @Operation(summary = "Update ticket priority", description = "Changes ticket urgency priority level")
    public ResponseEntity<ApiResponse<TicketDto>> updateTicketPriority(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateTicketPriorityRequest request) {

        UserPrincipal principal = SecurityUtils.getCurrentUser();
        TicketDto updated = ticketService.updateTicketPriority(id, request.getPriority(), principal);
        return ResponseEntity.ok(ApiResponse.ok(updated, "Ticket priority updated"));
    }

    @PostMapping("/{id}/assign")
    @PreAuthorize("hasAnyRole('ADMIN', 'AGENT')")
    @Operation(summary = "Assign ticket", description = "Assigns ticket to a specific agent or team squad")
    public ResponseEntity<ApiResponse<TicketDto>> assignTicket(
            @PathVariable UUID id,
            @Valid @RequestBody AssignTicketRequest request) {

        UserPrincipal principal = SecurityUtils.getCurrentUser();
        TicketDto updated = ticketService.assignTicket(id, request, principal);
        return ResponseEntity.ok(ApiResponse.ok(updated, "Ticket assigned successfully"));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Delete ticket", description = "Removes ticket from system (Admin only)")
    public ResponseEntity<ApiResponse<Void>> deleteTicket(@PathVariable UUID id) {
        UserPrincipal principal = SecurityUtils.getCurrentUser();
        ticketService.deleteTicket(id, principal);
        return ResponseEntity.ok(ApiResponse.ok(null, "Ticket deleted successfully"));
    }
}
