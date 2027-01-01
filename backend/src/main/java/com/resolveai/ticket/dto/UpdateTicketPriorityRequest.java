package com.resolveai.ticket.dto;

import com.resolveai.ticket.entity.TicketPriority;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateTicketPriorityRequest {

    @NotNull(message = "Ticket priority is required")
    private TicketPriority priority;
}
