package com.resolveai.ticket.repository;

import com.resolveai.ticket.entity.Ticket;
import com.resolveai.ticket.entity.TicketCategory;
import com.resolveai.ticket.entity.TicketPriority;
import com.resolveai.ticket.entity.TicketStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TicketRepository extends JpaRepository<Ticket, UUID>, JpaSpecificationExecutor<Ticket> {
    Optional<Ticket> findByOrganizationIdAndTicketNumber(UUID organizationId, String ticketNumber);
    Optional<Ticket> findByOrganizationIdAndId(UUID organizationId, UUID id);
    boolean existsByTicketNumber(String ticketNumber);
    long countByOrganizationId(UUID organizationId);
    long countByOrganizationIdAndStatus(UUID organizationId, TicketStatus status);
    long countByOrganizationIdAndPriority(UUID organizationId, TicketPriority priority);
    long countByOrganizationIdAndCategory(UUID organizationId, TicketCategory category);

    @Query("SELECT t.category, COUNT(t) FROM Ticket t WHERE t.organizationId = :orgId GROUP BY t.category")
    List<Object[]> countByCategoryGrouped(@Param("orgId") UUID orgId);

    List<Ticket> findTop10ByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);
    List<Ticket> findByOrganizationIdAndCreatedAtGreaterThanEqual(UUID organizationId, Instant since);
    List<Ticket> findByOrganizationIdAndResolvedAtGreaterThanEqual(UUID organizationId, Instant since);
    List<Ticket> findByOrganizationIdAndResolvedAtIsNotNull(UUID organizationId);
}
