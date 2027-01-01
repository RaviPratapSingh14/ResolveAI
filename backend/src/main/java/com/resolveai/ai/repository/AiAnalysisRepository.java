package com.resolveai.ai.repository;

import com.resolveai.ai.entity.AiAnalysis;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface AiAnalysisRepository extends JpaRepository<AiAnalysis, UUID> {
    Optional<AiAnalysis> findTopByOrganizationIdAndTicketIdOrderByCreatedAtDesc(UUID organizationId, UUID ticketId);
    List<AiAnalysis> findByOrganizationIdAndTicketIdOrderByCreatedAtDesc(UUID organizationId, UUID ticketId);
}
