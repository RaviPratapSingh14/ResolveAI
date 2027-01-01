package com.resolveai.conversation.service;

import com.resolveai.audit.service.AuditLogService;
import com.resolveai.common.exception.ForbiddenException;
import com.resolveai.common.exception.ResourceNotFoundException;
import com.resolveai.common.security.UserPrincipal;
import com.resolveai.conversation.dto.MessageDto;
import com.resolveai.conversation.dto.SendMessageRequest;
import com.resolveai.conversation.entity.Message;
import com.resolveai.conversation.entity.MessageType;
import com.resolveai.conversation.repository.MessageRepository;
import com.resolveai.ticket.entity.Ticket;
import com.resolveai.ticket.entity.TicketStatus;
import com.resolveai.ticket.repository.TicketRepository;
import com.resolveai.user.entity.Role;
import com.resolveai.user.entity.User;
import com.resolveai.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ConversationService {

    private final MessageRepository messageRepository;
    private final TicketRepository ticketRepository;
    private final UserRepository userRepository;
    private final AuditLogService auditLogService;

    @Transactional(readOnly = true)
    public List<MessageDto> getMessages(UUID ticketId, UserPrincipal principal) {
        UUID orgId = principal.getOrganizationId();

        // Verify ticket access
        Ticket ticket = ticketRepository.findByOrganizationIdAndId(orgId, ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket", "id", ticketId));

        if (principal.getRole() == Role.CUSTOMER && !ticket.getCustomer().getId().equals(principal.getId())) {
            throw new ForbiddenException("You do not have permission to view conversation for this ticket");
        }

        List<Message> messages;
        if (principal.getRole() == Role.CUSTOMER) {
            // Customers never see internal staff notes
            messages = messageRepository.findByTicketIdAndOrganizationIdAndIsInternalFalseOrderByCreatedAtAsc(ticketId, orgId);
        } else {
            messages = messageRepository.findByTicketIdAndOrganizationIdOrderByCreatedAtAsc(ticketId, orgId);
        }

        return messages.stream().map(MessageDto::from).toList();
    }

    @Transactional
    public MessageDto addMessage(UUID ticketId, SendMessageRequest request, UserPrincipal principal) {
        UUID orgId = principal.getOrganizationId();

        Ticket ticket = ticketRepository.findByOrganizationIdAndId(orgId, ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket", "id", ticketId));

        if (principal.getRole() == Role.CUSTOMER && !ticket.getCustomer().getId().equals(principal.getId())) {
            throw new ForbiddenException("You cannot post messages to this ticket");
        }

        boolean isInternal = request.isInternal();
        if (principal.getRole() == Role.CUSTOMER) {
            // Customer cannot post internal notes
            isInternal = false;
        }

        User sender = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", principal.getId()));

        MessageType messageType;
        if (isInternal) {
            messageType = MessageType.INTERNAL_NOTE;
        } else if (principal.getRole() == Role.CUSTOMER) {
            messageType = MessageType.CUSTOMER_MESSAGE;
        } else {
            messageType = MessageType.AGENT_REPLY;
        }

        Message message = Message.builder()
                .ticketId(ticket.getId())
                .organizationId(orgId)
                .sender(sender)
                .messageType(messageType)
                .body(request.getBody().trim())
                .isInternal(isInternal)
                .build();

        message = messageRepository.save(message);

        // Update ticket's updatedAt and state machine
        ticket.setUpdatedAt(Instant.now());
        if (!isInternal) {
            if (principal.getRole() != Role.CUSTOMER && ticket.getStatus() == TicketStatus.OPEN) {
                ticket.setStatus(TicketStatus.WAITING_FOR_CUSTOMER);
            } else if (principal.getRole() == Role.CUSTOMER && ticket.getStatus() == TicketStatus.WAITING_FOR_CUSTOMER) {
                ticket.setStatus(TicketStatus.IN_PROGRESS);
            }
        }
        ticketRepository.save(ticket);

        auditLogService.logAction(
                orgId,
                principal.getId(),
                principal.getFullName(),
                "MESSAGE",
                message.getId() != null ? message.getId().toString() : ticket.getId().toString(),
                isInternal ? "INTERNAL_NOTE_POSTED" : "REPLY_SENT",
                (isInternal ? "Added internal note to ticket " : "Dispatched reply to ticket ") + ticket.getTicketNumber()
        );

        return MessageDto.from(message);
    }
}
