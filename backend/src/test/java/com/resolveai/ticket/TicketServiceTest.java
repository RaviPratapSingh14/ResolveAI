package com.resolveai.ticket;

import com.resolveai.audit.service.AuditLogService;
import com.resolveai.common.exception.ForbiddenException;
import com.resolveai.common.security.UserPrincipal;
import com.resolveai.conversation.repository.MessageRepository;
import com.resolveai.organization.entity.Organization;
import com.resolveai.organization.entity.SubscriptionTier;
import com.resolveai.ticket.dto.AssignTicketRequest;
import com.resolveai.ticket.dto.CreateTicketRequest;
import com.resolveai.ticket.dto.TicketDto;
import com.resolveai.ticket.entity.Ticket;
import com.resolveai.ticket.entity.TicketCategory;
import com.resolveai.ticket.entity.TicketPriority;
import com.resolveai.ticket.entity.TicketStatus;
import com.resolveai.ticket.repository.TicketRepository;
import com.resolveai.ticket.service.TicketService;
import com.resolveai.user.entity.Role;
import com.resolveai.user.entity.User;
import com.resolveai.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TicketServiceTest {

    @Mock
    private TicketRepository ticketRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private MessageRepository messageRepository;

    @Mock
    private AuditLogService auditLogService;

    @Mock
    private PasswordEncoder passwordEncoder;

    @InjectMocks
    private TicketService ticketService;

    private UUID orgId;
    private Organization testOrg;
    private User testCustomer;
    private User testAgent;
    private UserPrincipal adminPrincipal;
    private UserPrincipal customerPrincipal;

    @BeforeEach
    void setUp() {
        orgId = UUID.randomUUID();

        testOrg = Organization.builder()
                .id(orgId)
                .name("Acme Corp")
                .slug("acme-corp")
                .tier(SubscriptionTier.STARTER)
                .build();

        testCustomer = User.builder()
                .id(UUID.randomUUID())
                .organization(testOrg)
                .email("customer@hyperflow.io")
                .firstName("Sarah")
                .lastName("Jenkins")
                .role(Role.CUSTOMER)
                .isActive(true)
                .build();

        testAgent = User.builder()
                .id(UUID.randomUUID())
                .organization(testOrg)
                .email("marcus@acme.com")
                .firstName("Marcus")
                .lastName("Vance")
                .role(Role.AGENT)
                .department("Infrastructure & APIs")
                .isActive(true)
                .build();

        adminPrincipal = UserPrincipal.builder()
                .id(UUID.randomUUID())
                .email("admin@acme.com")
                .firstName("Admin")
                .lastName("User")
                .role(Role.ADMIN)
                .organizationId(orgId)
                .organizationName("Acme Corp")
                .active(true)
                .build();

        customerPrincipal = UserPrincipal.builder()
                .id(testCustomer.getId())
                .email(testCustomer.getEmail())
                .firstName(testCustomer.getFirstName())
                .lastName(testCustomer.getLastName())
                .role(Role.CUSTOMER)
                .organizationId(orgId)
                .organizationName("Acme Corp")
                .active(true)
                .build();
    }

    @Test
    void createTicketShouldSetOpenStatusAndSaveInitialMessage() {
        CreateTicketRequest request = CreateTicketRequest.builder()
                .title("Webhook 500 error on checkout")
                .description("Production outage blocking orders")
                .category(TicketCategory.TECHNICAL)
                .priority(TicketPriority.URGENT)
                .build();

        when(userRepository.findById(customerPrincipal.getId())).thenReturn(Optional.of(testCustomer));
        when(ticketRepository.count()).thenReturn(41L);
        when(ticketRepository.existsByTicketNumber(anyString())).thenReturn(false);

        Ticket savedTicket = Ticket.builder()
                .id(UUID.randomUUID())
                .organizationId(orgId)
                .ticketNumber("RES-1042")
                .title(request.getTitle())
                .description(request.getDescription())
                .status(TicketStatus.OPEN)
                .priority(TicketPriority.URGENT)
                .category(TicketCategory.TECHNICAL)
                .customer(testCustomer)
                .build();

        when(ticketRepository.save(any(Ticket.class))).thenReturn(savedTicket);

        TicketDto result = ticketService.createTicket(request, customerPrincipal);

        assertNotNull(result);
        assertEquals("RES-1042", result.getTicketNumber());
        assertEquals(TicketStatus.OPEN, result.getStatus());
        assertEquals(TicketPriority.URGENT, result.getPriority());
        verify(messageRepository).save(any());
        verify(auditLogService).logAction(any(), any(), any(), eq("TICKET"), any(), eq("CREATED"), any());
    }

    @Test
    void updateTicketStatusToResolvedShouldSetResolvedAtTimestamp() {
        UUID ticketId = UUID.randomUUID();
        Ticket existing = Ticket.builder()
                .id(ticketId)
                .organizationId(orgId)
                .ticketNumber("RES-1042")
                .title("Test Ticket")
                .description("Desc")
                .status(TicketStatus.IN_PROGRESS)
                .priority(TicketPriority.HIGH)
                .customer(testCustomer)
                .build();

        when(ticketRepository.findByOrganizationIdAndId(orgId, ticketId)).thenReturn(Optional.of(existing));
        when(ticketRepository.save(any(Ticket.class))).thenAnswer(i -> i.getArgument(0));

        TicketDto result = ticketService.updateTicketStatus(ticketId, TicketStatus.RESOLVED, adminPrincipal);

        assertNotNull(result);
        assertEquals(TicketStatus.RESOLVED, result.getStatus());
        assertNotNull(result.getResolvedAt());
        verify(auditLogService).logAction(any(), any(), any(), eq("TICKET"), any(), eq("STATUS_CHANGED"), any());
    }

    @Test
    void assignTicketShouldUpdateAgentAndTeam() {
        UUID ticketId = UUID.randomUUID();
        Ticket existing = Ticket.builder()
                .id(ticketId)
                .organizationId(orgId)
                .ticketNumber("RES-1042")
                .title("Test Ticket")
                .description("Desc")
                .status(TicketStatus.OPEN)
                .priority(TicketPriority.HIGH)
                .customer(testCustomer)
                .build();

        AssignTicketRequest request = AssignTicketRequest.builder()
                .assignedAgentId(testAgent.getId())
                .assignedTeam("Infrastructure & APIs")
                .build();

        when(ticketRepository.findByOrganizationIdAndId(orgId, ticketId)).thenReturn(Optional.of(existing));
        when(userRepository.findById(testAgent.getId())).thenReturn(Optional.of(testAgent));
        when(ticketRepository.save(any(Ticket.class))).thenAnswer(i -> i.getArgument(0));

        TicketDto result = ticketService.assignTicket(ticketId, request, adminPrincipal);

        assertNotNull(result);
        assertEquals(testAgent.getId(), result.getAssignedAgentId());
        assertEquals("Infrastructure & APIs", result.getAssignedTeam());
    }

    @Test
    void customerCannotViewOtherCustomerTicket() {
        UUID ticketId = UUID.randomUUID();
        User otherCustomer = User.builder()
                .id(UUID.randomUUID())
                .organization(testOrg)
                .email("other@other.com")
                .firstName("Other")
                .lastName("Customer")
                .role(Role.CUSTOMER)
                .build();

        Ticket ticket = Ticket.builder()
                .id(ticketId)
                .organizationId(orgId)
                .ticketNumber("RES-9999")
                .customer(otherCustomer)
                .build();

        when(ticketRepository.findByOrganizationIdAndId(orgId, ticketId)).thenReturn(Optional.of(ticket));

        assertThrows(ForbiddenException.class, () -> ticketService.getTicketById(ticketId, customerPrincipal));
    }
}
