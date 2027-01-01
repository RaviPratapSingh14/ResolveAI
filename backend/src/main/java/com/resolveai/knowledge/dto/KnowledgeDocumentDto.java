package com.resolveai.knowledge.dto;

import com.resolveai.knowledge.entity.KnowledgeDocument;
import lombok.Builder;

import java.time.Instant;
import java.util.UUID;

@Builder
public record KnowledgeDocumentDto(
        UUID id,
        String fileName,
        String mediaType,
        long sizeBytes,
        String status,
        int chunkCount,
        String errorMessage,
        Instant createdAt,
        Instant updatedAt
) {
    public static KnowledgeDocumentDto from(KnowledgeDocument doc) {
        return KnowledgeDocumentDto.builder()
                .id(doc.getId()).fileName(doc.getFileName()).mediaType(doc.getMediaType())
                .sizeBytes(doc.getSizeBytes()).status(doc.getStatus().name()).chunkCount(doc.getChunkCount())
                .errorMessage(doc.getErrorMessage()).createdAt(doc.getCreatedAt()).updatedAt(doc.getUpdatedAt()).build();
    }
}
