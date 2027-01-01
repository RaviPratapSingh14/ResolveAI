package com.resolveai.ticket.service;

import com.resolveai.audit.service.AuditLogService;
import com.resolveai.common.exception.ForbiddenException;
import com.resolveai.common.exception.ResourceNotFoundException;
import com.resolveai.common.security.UserPrincipal;
import com.resolveai.conversation.entity.Message;
import com.resolveai.conversation.entity.MessageType;
import com.resolveai.conversation.repository.MessageRepository;
import com.resolveai.organization.entity.Organization;
import com.resolveai.organization.repository.OrganizationRepository;
import com.resolveai.ticket.dto.*;
import com.resolveai.ticket.entity.Sentiment;
import com.resolveai.ticket.entity.Ticket;
import com.resolveai.ticket.entity.TicketPriority;
import com.resolveai.ticket.entity.TicketStatus;
import com.resolveai.ticket.repository.TicketRepository;
import com.resolveai.ticket.repository.TicketSpecification;
import com.resolveai.user.entity.Role;
import com.resolveai.user.entity.User;
import com.resolveai.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class TicketService {

    private final TicketRepository ticketRepository;
    private final UserRepository userRepository;
    private final OrganizationRepository organizationRepository;
    private final MessageRepository messageRepository;
    private final AuditLogService auditLogService;
    private final PasswordEncoder passwordEncoder;

    @Transactional
    public TicketDto createTicket(CreateTicketRequest request, UserPrincipal principal) {
        UUID orgId = principal.getOrganizationId();

        // Determine customer
        User customer;
        if (principal.getRole() == Role.CUSTOMER) {
            customer = userRepository.findById(principal.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("User", "id", principal.getId()));
        } else if (request.getCustomerId() != null) {
            customer = userRepository.findById(request.getCustomerId())
                    .filter(u -> u.getOrganization().getId().equals(orgId))
                    .orElseThrow(() -> new ResourceNotFoundException("Customer", "id", request.getCustomerId()));
        } else if (request.getCustomerEmail() != null && !request.getCustomerEmail().isBlank()) {
            String email = request.getCustomerEmail().toLowerCase(Locale.ROOT).trim();
            customer = userRepository.findByOrganizationIdAndEmail(orgId, email)
                    .orElseGet(() -> {
                        Organization org = organizationRepository.findById(orgId)
                                .orElseThrow(() -> new ResourceNotFoundException("Organization", "id", orgId));
                        String name = request.getCustomerName() != null ? request.getCustomerName().trim() : "Customer";
                        String[] parts = name.split("\\s+", 2);
                        String first = parts[0];
                        String last = parts.length > 1 ? parts[1] : "User";

                        User newCust = User.builder()
                                .organization(org)
                                .email(email)
                                .firstName(first)
                                .lastName(last)
                                .role(Role.CUSTOMER)
                                .passwordHash(passwordEncoder.encode(UUID.randomUUID().toString()))
                                .isActive(true)
                                .build();
                        return userRepository.save(newCust);
                    });
        } else {
            customer = userRepository.findById(principal.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("User", "id", principal.getId()));
        }

        // Generate next ticket number
        long currentTotal = ticketRepository.count();
        String ticketNumber = "RES-" + (1001 + currentTotal);
        while (ticketRepository.existsByTicketNumber(ticketNumber)) {
            currentTotal++;
            ticketNumber = "RES-" + (1001 + currentTotal);
        }

        Ticket ticket = Ticket.builder()
                .organizationId(orgId)
                .ticketNumber(ticketNumber)
                .title(request.getTitle().trim())
                .description(request.getDescription().trim())
                .status(TicketStatus.OPEN)
                .priority(request.getPriority() != null ? request.getPriority() : TicketPriority.MEDIUM)
                .category(request.getCategory())
                .customer(customer)
                .sentiment(Sentiment.NEUTRAL)
                .build();

        ticket = ticketRepository.save(ticket);

        // Create the initial customer conversation message
        Message initialMessage = Message.builder()
                .ticketId(ticket.getId())
                .organizationId(orgId)
                .sender(customer)
                .messageType(MessageType.CUSTOMER_MESSAGE)
                .body(ticket.getDescription())
                .isInternal(false)
                .build();
        messageRepository.save(initialMessage);

        auditLogService.logAction(
                orgId,
                principal.getId(),
                principal.getFullName(),
                "TICKET",
                ticket.getId().toString(),
                "CREATED",
                "Created ticket " + ticket.getTicketNumber() + ": " + ticket.getTitle()
        );

        return TicketDto.from(ticket, 1);
    }

    @Transactional(readOnly = true)
    public Page<TicketDto> getTickets(TicketFilterCriteria criteria, Pageable pageable, UserPrincipal principal) {
        UUID orgId = principal.getOrganizationId();

        // Customer can only view their own tickets
        if (principal.getRole() == Role.CUSTOMER) {
            if (criteria == null) {
                criteria = new TicketFilterCriteria();
            }
            criteria.setCustomerId(principal.getId());
        }

        Page<Ticket> tickets = ticketRepository.findAll(TicketSpecification.withFilter(orgId, criteria), pageable);
        return tickets.map(t -> {
            long msgCount = messageRepository.countByTicketIdAndOrganizationId(t.getId(), orgId);
            return TicketDto.from(t, msgCount);
        });
    }

    @Transactional(readOnly = true)
    public TicketDto getTicketById(UUID ticketId, UserPrincipal principal) {
        UUID orgId = principal.getOrganizationId();
        Ticket ticket = ticketRepository.findByOrganizationIdAndId(orgId, ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket", "id", ticketId));

        if (principal.getRole() == Role.CUSTOMER && !ticket.getCustomer().getId().equals(principal.getId())) {
            throw new ForbiddenException("You do not have access to view this ticket");
        }

        long msgCount = messageRepository.countByTicketIdAndOrganizationId(ticket.getId(), orgId);
        return TicketDto.from(ticket, msgCount);
    }

    @Transactional(readOnly = true)
    public TicketDto getTicketByNumber(String ticketNumber, UserPrincipal principal) {
        UUID orgId = principal.getOrganizationId();
        Ticket ticket = ticketRepository.findByOrganizationIdAndTicketNumber(orgId, ticketNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket", "ticketNumber", ticketNumber));

        if (principal.getRole() == Role.CUSTOMER && !ticket.getCustomer().getId().equals(principal.getId())) {
            throw new ForbiddenException("You do not have access to view this ticket");
        }

        long msgCount = messageRepository.countByTicketIdAndOrganizationId(ticket.getId(), orgId);
        return TicketDto.from(ticket, msgCount);
    }

    @Transactional
    public TicketDto updateTicketStatus(UUID ticketId, TicketStatus newStatus, UserPrincipal principal) {
        UUID orgId = principal.getOrganizationId();
        Ticket ticket = ticketRepository.findByOrganizationIdAndId(orgId, ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket", "id", ticketId));

        TicketStatus oldStatus = ticket.getStatus();
        ticket.setStatus(newStatus);

        if (newStatus == TicketStatus.RESOLVED || newStatus == TicketStatus.CLOSED) {
            ticket.setResolvedAt(Instant.now());
        } else {
            ticket.setResolvedAt(null);
        }

        ticket = ticketRepository.save(ticket);

        auditLogService.logAction(
                orgId,
                principal.getId(),
                principal.getFullName(),
                "TICKET",
                ticket.getId().toString(),
                "STATUS_CHANGED",
                "Transitioned status from " + oldStatus.name() + " to " + newStatus.name()
        );

        long msgCount = messageRepository.countByTicketIdAndOrganizationId(ticket.getId(), orgId);
        return TicketDto.from(ticket, msgCount);
    }

    @Transactional
    public TicketDto updateTicketPriority(UUID ticketId, TicketPriority newPriority, UserPrincipal principal) {
        UUID orgId = principal.getOrganizationId();
        Ticket ticket = ticketRepository.findByOrganizationIdAndId(orgId, ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket", "id", ticketId));

        TicketPriority oldPriority = ticket.getPriority();
        ticket.setPriority(newPriority);
        ticket = ticketRepository.save(ticket);

        auditLogService.logAction(
                orgId,
                principal.getId(),
                principal.getFullName(),
                "TICKET",
                ticket.getId().toString(),
                "PRIORITY_CHANGED",
                "Changed priority from " + oldPriority.name() + " to " + newPriority.name()
        );

        long msgCount = messageRepository.countByTicketIdAndOrganizationId(ticket.getId(), orgId);
        return TicketDto.from(ticket, msgCount);
    }

    @Transactional
    public TicketDto assignTicket(UUID ticketId, AssignTicketRequest request, UserPrincipal principal) {
        UUID orgId = principal.getOrganizationId();
        Ticket ticket = ticketRepository.findByOrganizationIdAndId(orgId, ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket", "id", ticketId));

        User agent = null;
        if (request.getAssignedAgentId() != null) {
            agent = userRepository.findById(request.getAssignedAgentId())
                    .filter(u -> u.getOrganization().getId().equals(orgId))
                    .orElseThrow(() -> new ResourceNotFoundException("Agent", "id", request.getAssignedAgentId()));

            if (agent.getRole() == Role.CUSTOMER) {
                throw new ForbiddenException("Cannot assign ticket to a customer account");
            }
        }

        ticket.setAssignedAgent(agent);
        if (request.getAssignedTeam() != null) {
            ticket.setAssignedTeam(request.getAssignedTeam());
        } else if (agent != null && agent.getDepartment() != null) {
            ticket.setAssignedTeam(agent.getDepartment());
        }

        ticket = ticketRepository.save(ticket);

        auditLogService.logAction(
                orgId,
                principal.getId(),
                principal.getFullName(),
                "TICKET",
                ticket.getId().toString(),
                "ASSIGNED",
                "Assigned to " + (agent != null ? agent.getFullName() : "Unassigned")
        );

        long msgCount = messageRepository.countByTicketIdAndOrganizationId(ticket.getId(), orgId);
        return TicketDto.from(ticket, msgCount);
    }

    @Transactional
    public void deleteTicket(UUID ticketId, UserPrincipal principal) {
        UUID orgId = principal.getOrganizationId();
        Ticket ticket = ticketRepository.findByOrganizationIdAndId(orgId, ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket", "id", ticketId));

        ticketRepository.delete(ticket);

        auditLogService.logAction(
                orgId,
                principal.getId(),
                principal.getFullName(),
                "TICKET",
                ticketId.toString(),
                "DELETED",
                "Deleted ticket " + ticket.getTicketNumber()
        );
    }
}
