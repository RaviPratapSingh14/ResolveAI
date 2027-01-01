package com.resolveai.ticket.dto;

import com.resolveai.ticket.entity.TicketCategory;
import com.resolveai.ticket.entity.TicketPriority;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateTicketRequest {

    @NotBlank(message = "Ticket title is required")
    @Size(min = 3, max = 255, message = "Title must be between 3 and 255 characters")
    private String title;

    @NotBlank(message = "Ticket description is required")
    private String description;

    @Builder.Default
    private TicketCategory category = TicketCategory.GENERAL;

    @Builder.Default
    private TicketPriority priority = TicketPriority.MEDIUM;

    // Optional: for agent creating ticket on behalf of existing customer
    private UUID customerId;

    // Optional: for creating customer on the fly
    private String customerName;
    private String customerEmail;
}
