package com.resolveai.conversation.repository;

import com.resolveai.conversation.entity.Message;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface MessageRepository extends JpaRepository<Message, UUID> {
    List<Message> findByTicketIdAndOrganizationIdOrderByCreatedAtAsc(UUID ticketId, UUID organizationId);
    List<Message> findByTicketIdAndOrganizationIdAndIsInternalFalseOrderByCreatedAtAsc(UUID ticketId, UUID organizationId);
    long countByTicketIdAndOrganizationId(UUID ticketId, UUID organizationId);
}
