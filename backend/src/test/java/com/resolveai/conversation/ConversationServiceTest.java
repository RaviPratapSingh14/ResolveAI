package com.resolveai.conversation;

import com.resolveai.audit.service.AuditLogService;
import com.resolveai.common.exception.ForbiddenException;
import com.resolveai.common.security.UserPrincipal;
import com.resolveai.conversation.dto.MessageDto;
import com.resolveai.conversation.dto.SendMessageRequest;
import com.resolveai.conversation.entity.Message;
import com.resolveai.conversation.entity.MessageType;
import com.resolveai.conversation.repository.MessageRepository;
import com.resolveai.conversation.service.ConversationService;
import com.resolveai.organization.entity.Organization;
import com.resolveai.ticket.entity.Ticket;
import com.resolveai.ticket.entity.TicketStatus;
import com.resolveai.ticket.repository.TicketRepository;
import com.resolveai.user.entity.Role;
import com.resolveai.user.entity.User;
import com.resolveai.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ConversationServiceTest {

    @Mock
    private MessageRepository messageRepository;

    @Mock
    private TicketRepository ticketRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private AuditLogService auditLogService;

    @InjectMocks
    private ConversationService conversationService;

    private UUID orgId;
    private UUID ticketId;
    private User customer;
    private User agent;
    private Ticket ticket;
    private UserPrincipal customerPrincipal;
    private UserPrincipal agentPrincipal;

    @BeforeEach
    void setUp() {
        orgId = UUID.randomUUID();
        ticketId = UUID.randomUUID();

        Organization org = Organization.builder().id(orgId).name("Acme").build();

        customer = User.builder()
                .id(UUID.randomUUID())
                .organization(org)
                .email("cust@test.com")
                .firstName("Cust")
                .lastName("Omer")
                .role(Role.CUSTOMER)
                .build();

        agent = User.builder()
                .id(UUID.randomUUID())
                .organization(org)
                .email("agent@test.com")
                .firstName("Ag")
                .lastName("Ent")
                .role(Role.AGENT)
                .build();

        ticket = Ticket.builder()
                .id(ticketId)
                .organizationId(orgId)
                .ticketNumber("RES-1001")
                .title("Issue")
                .description("Desc")
                .status(TicketStatus.OPEN)
                .customer(customer)
                .build();

        customerPrincipal = UserPrincipal.builder()
                .id(customer.getId())
                .email(customer.getEmail())
                .role(Role.CUSTOMER)
                .organizationId(orgId)
                .build();

        agentPrincipal = UserPrincipal.builder()
                .id(agent.getId())
                .email(agent.getEmail())
                .role(Role.AGENT)
                .organizationId(orgId)
                .build();
    }

    @Test
    void customerOnlyReceivesNonInternalMessages() {
        when(ticketRepository.findByOrganizationIdAndId(orgId, ticketId)).thenReturn(Optional.of(ticket));

        Message pub = Message.builder()
                .id(UUID.randomUUID())
                .ticketId(ticketId)
                .organizationId(orgId)
                .sender(customer)
                .messageType(MessageType.CUSTOMER_MESSAGE)
                .body("Hello")
                .isInternal(false)
                .build();

        when(messageRepository.findByTicketIdAndOrganizationIdAndIsInternalFalseOrderByCreatedAtAsc(ticketId, orgId))
                .thenReturn(List.of(pub));

        List<MessageDto> result = conversationService.getMessages(ticketId, customerPrincipal);

        assertEquals(1, result.size());
        assertFalse(result.get(0).isInternal());
        verify(messageRepository).findByTicketIdAndOrganizationIdAndIsInternalFalseOrderByCreatedAtAsc(ticketId, orgId);
    }

    @Test
    void agentReceivesAllMessagesIncludingInternalNotes() {
        when(ticketRepository.findByOrganizationIdAndId(orgId, ticketId)).thenReturn(Optional.of(ticket));

        Message pub = Message.builder()
                .id(UUID.randomUUID())
                .ticketId(ticketId)
                .organizationId(orgId)
                .sender(customer)
                .messageType(MessageType.CUSTOMER_MESSAGE)
                .body("Hello")
                .isInternal(false)
                .build();

        Message internal = Message.builder()
                .id(UUID.randomUUID())
                .ticketId(ticketId)
                .organizationId(orgId)
                .sender(agent)
                .messageType(MessageType.INTERNAL_NOTE)
                .body("Internal debug info")
                .isInternal(true)
                .build();

        when(messageRepository.findByTicketIdAndOrganizationIdOrderByCreatedAtAsc(ticketId, orgId))
                .thenReturn(List.of(pub, internal));

        List<MessageDto> result = conversationService.getMessages(ticketId, agentPrincipal);

        assertEquals(2, result.size());
        verify(messageRepository).findByTicketIdAndOrganizationIdOrderByCreatedAtAsc(ticketId, orgId);
    }

    @Test
    void agentReplyToOpenTicketTransitionsStatusToWaitingForCustomer() {
        when(ticketRepository.findByOrganizationIdAndId(orgId, ticketId)).thenReturn(Optional.of(ticket));
        when(userRepository.findById(agent.getId())).thenReturn(Optional.of(agent));
        when(messageRepository.save(any(Message.class))).thenAnswer(i -> {
            Message m = i.getArgument(0);
            m.setId(UUID.randomUUID());
            return m;
        });

        SendMessageRequest request = SendMessageRequest.builder()
                .body("We have resolved the webhook outage.")
                .isInternal(false)
                .build();

        MessageDto dto = conversationService.addMessage(ticketId, request, agentPrincipal);

        assertNotNull(dto);
        assertEquals(TicketStatus.WAITING_FOR_CUSTOMER, ticket.getStatus());
        verify(ticketRepository).save(ticket);
    }
}
