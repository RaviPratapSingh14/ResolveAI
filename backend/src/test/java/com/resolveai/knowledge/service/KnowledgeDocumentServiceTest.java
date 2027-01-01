package com.resolveai.knowledge.service;

import com.resolveai.common.exception.BadRequestException;
import com.resolveai.common.exception.ApiException;
import com.resolveai.common.security.UserPrincipal;
import com.resolveai.knowledge.entity.KnowledgeDocument;
import com.resolveai.knowledge.repository.KnowledgeDocumentRepository;
import com.resolveai.user.entity.Role;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class KnowledgeDocumentServiceTest {
    @Mock KnowledgeDocumentRepository repository;
    @Mock KnowledgeIngestionWorker ingestionWorker;
    @Mock KnowledgeVectorService vectorService;

    @Test
    void rejectsUnsupportedFileTypesBeforePersistence() {
        KnowledgeDocumentService service = new KnowledgeDocumentService(repository, ingestionWorker, vectorService);
        MockMultipartFile file = new MockMultipartFile("file", "guide.docx", "application/octet-stream", "content".getBytes());

        assertThrows(BadRequestException.class, () -> service.upload(file, principal()));
        verifyNoInteractions(repository, ingestionWorker);
    }

    @Test
    void rejectsOversizedUploadsBeforeReadingOrPersisting() {
        KnowledgeDocumentService service = new KnowledgeDocumentService(repository, ingestionWorker, vectorService);
        byte[] tooLarge = new byte[(int) KnowledgeDocumentService.MAX_FILE_BYTES + 1];
        MockMultipartFile file = new MockMultipartFile("file", "guide.txt", "text/plain", tooLarge);

        assertThrows(BadRequestException.class, () -> service.upload(file, principal()));
        verifyNoInteractions(repository, ingestionWorker);
    }

    @Test
    void acceptsUtf8TextAndQueuesIndexing() {
        UUID documentId = UUID.randomUUID();
        when(repository.save(any(KnowledgeDocument.class))).thenAnswer(invocation -> {
            KnowledgeDocument document = invocation.getArgument(0);
            document.setId(documentId);
            document.setCreatedAt(Instant.now());
            document.setUpdatedAt(Instant.now());
            return document;
        });
        KnowledgeDocumentService service = new KnowledgeDocumentService(repository, ingestionWorker, vectorService);
        ReflectionTestUtils.setField(service, "ingestionEnabled", true);
        MockMultipartFile file = new MockMultipartFile("file", "support.txt", "text/plain", "Return policy details".getBytes());

        var result = service.upload(file, principal());

        assertEquals(documentId, result.id());
        assertEquals("PROCESSING", result.status());
        verify(ingestionWorker).process(documentId, "Return policy details");
    }

    @Test
    void rejectsValidUploadsWhileEmbeddingIngestionIsDisabled() {
        KnowledgeDocumentService service = new KnowledgeDocumentService(repository, ingestionWorker, vectorService);
        MockMultipartFile file = new MockMultipartFile("file", "support.txt", "text/plain", "Return policy details".getBytes());

        ApiException exception = assertThrows(ApiException.class, () -> service.upload(file, principal()));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, exception.getStatus());
        verifyNoInteractions(repository, ingestionWorker);
        verifyNoInteractions(vectorService);
    }

    private UserPrincipal principal() {
        return UserPrincipal.builder().id(UUID.randomUUID()).organizationId(UUID.randomUUID()).role(Role.ADMIN)
                .email("admin@example.test").firstName("Test").lastName("Admin").active(true).build();
    }
}
