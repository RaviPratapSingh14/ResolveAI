package com.resolveai.ticket.dto;

import com.resolveai.ticket.entity.TicketCategory;
import com.resolveai.ticket.entity.TicketPriority;
import com.resolveai.ticket.entity.TicketStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TicketFilterCriteria {
    private String search;
    private TicketStatus status;
    private TicketPriority priority;
    private TicketCategory category;
    private UUID assignedAgentId;
    private UUID customerId;
}
