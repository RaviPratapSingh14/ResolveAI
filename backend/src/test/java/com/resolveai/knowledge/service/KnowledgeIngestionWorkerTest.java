package com.resolveai.knowledge.service;

import com.resolveai.common.exception.ApiException;
import com.resolveai.knowledge.repository.KnowledgeDocumentRepository;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class KnowledgeIngestionWorkerTest {
    private final KnowledgeDocumentRepository repository = mock(KnowledgeDocumentRepository.class);
    private final KnowledgeVectorService vectorService = mock(KnowledgeVectorService.class);

    @Test
    void refusesProcessingBeforeReadingOrModifyingDocumentWhenIngestionIsDisabled() {
        KnowledgeIngestionWorker worker = new KnowledgeIngestionWorker(repository, vectorService);

        ApiException exception = assertThrows(ApiException.class,
                () -> worker.process(UUID.randomUUID(), "document text"));

        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, exception.getStatus());
        verifyNoInteractions(repository, vectorService);
    }
}
