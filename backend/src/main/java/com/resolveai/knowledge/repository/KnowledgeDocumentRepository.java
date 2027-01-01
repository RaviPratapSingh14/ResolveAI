package com.resolveai.knowledge.repository;

import com.resolveai.knowledge.entity.KnowledgeDocument;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface KnowledgeDocumentRepository extends JpaRepository<KnowledgeDocument, UUID> {
    List<KnowledgeDocument> findByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);
    Optional<KnowledgeDocument> findByOrganizationIdAndId(UUID organizationId, UUID id);
}
