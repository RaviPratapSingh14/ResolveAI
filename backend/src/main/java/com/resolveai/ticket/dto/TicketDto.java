package com.resolveai.ticket.dto;

import com.resolveai.ticket.entity.Sentiment;
import com.resolveai.ticket.entity.Ticket;
import com.resolveai.ticket.entity.TicketCategory;
import com.resolveai.ticket.entity.TicketPriority;
import com.resolveai.ticket.entity.TicketStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TicketDto {
    private UUID id;
    private String ticketNumber;
    private String title;
    private String description;
    private TicketStatus status;
    private TicketPriority priority;
    private TicketCategory category;
    private Sentiment sentiment;

    private UUID customerId;
    private String customerName;
    private String customerEmail;

    private UUID assignedAgentId;
    private String assignedAgentName;
    private String assignedTeam;

    private Instant createdAt;
    private Instant updatedAt;
    private Instant resolvedAt;
    private long messagesCount;

    public static TicketDto from(Ticket ticket) {
        return from(ticket, 0);
    }

    public static TicketDto from(Ticket ticket, long messagesCount) {
        return TicketDto.builder()
                .id(ticket.getId())
                .ticketNumber(ticket.getTicketNumber())
                .title(ticket.getTitle())
                .description(ticket.getDescription())
                .status(ticket.getStatus())
                .priority(ticket.getPriority())
                .category(ticket.getCategory())
                .sentiment(ticket.getSentiment())
                .customerId(ticket.getCustomer() != null ? ticket.getCustomer().getId() : null)
                .customerName(ticket.getCustomer() != null ? ticket.getCustomer().getFullName() : null)
                .customerEmail(ticket.getCustomer() != null ? ticket.getCustomer().getEmail() : null)
                .assignedAgentId(ticket.getAssignedAgent() != null ? ticket.getAssignedAgent().getId() : null)
                .assignedAgentName(ticket.getAssignedAgent() != null ? ticket.getAssignedAgent().getFullName() : null)
                .assignedTeam(ticket.getAssignedTeam())
                .createdAt(ticket.getCreatedAt())
                .updatedAt(ticket.getUpdatedAt())
                .resolvedAt(ticket.getResolvedAt())
                .messagesCount(messagesCount)
                .build();
    }
}
