package com.resolveai.knowledge.service;

import com.resolveai.common.exception.ApiException;
import com.resolveai.knowledge.entity.KnowledgeDocument;
import com.resolveai.knowledge.repository.KnowledgeDocumentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;

import java.util.UUID;

@Service
@Slf4j
@RequiredArgsConstructor
public class KnowledgeIngestionWorker {
    private final KnowledgeDocumentRepository repository;
    private final KnowledgeVectorService vectorService;

    @Value("${resolveai.knowledge.ingestion.enabled:false}")
    private boolean ingestionEnabled;

    @Async
    public void process(UUID id, String text) {
        if (!ingestionEnabled) {
            throw new ApiException("Knowledge ingestion is disabled until the embedding model migration is validated",
                    HttpStatus.SERVICE_UNAVAILABLE);
        }
        KnowledgeDocument document = repository.findById(id).orElse(null);
        if (document == null) return;
        try {
            var chunks = vectorService.index(document, text);
            document.setStatus(KnowledgeDocument.ProcessingStatus.READY);
            document.setChunkCount(chunks.size());
            document.setErrorMessage(null);
            repository.save(document);
            log.info("Knowledge document indexed orgId={} documentId={} chunks={}",
                    document.getOrganizationId(), id, chunks.size());
        } catch (Exception ex) {
            try {
                vectorService.deleteDocumentVectors(document.getOrganizationId(), id);
            } catch (Exception cleanupError) {
                log.warn("Failed to clean partial knowledge vectors documentId={}", id);
            }
            document.setStatus(KnowledgeDocument.ProcessingStatus.FAILED);
            document.setErrorMessage("Document processing failed. Check Gemini and pgvector configuration, then upload again.");
            repository.save(document);
            log.warn("Knowledge document indexing failed orgId={} documentId={} errorType={}",
                    document.getOrganizationId(), id, ex.getClass().getSimpleName());
        }
    }
}
