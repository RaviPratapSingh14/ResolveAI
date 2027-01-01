package com.resolveai.knowledge.service;

import com.resolveai.common.exception.ApiException;
import com.resolveai.knowledge.entity.KnowledgeDocument;
import org.junit.jupiter.api.Test;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import java.lang.reflect.Proxy;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class KnowledgeVectorServiceTest {
    @SuppressWarnings("unchecked")
    private final ObjectProvider<VectorStore> provider = mock(ObjectProvider.class);
    private final AtomicReference<SearchRequest> lastSearch = new AtomicReference<>();
    private final AtomicReference<List<Document>> indexed = new AtomicReference<>(List.of());
    private List<Document> searchResults = List.of();

    private KnowledgeVectorService service() {
        VectorStore vectorStore = (VectorStore) Proxy.newProxyInstance(
                VectorStore.class.getClassLoader(), new Class<?>[]{VectorStore.class}, (proxy, method, args) -> {
                    if (method.getName().equals("similaritySearch") && args != null && args[0] instanceof SearchRequest request) {
                        lastSearch.set(request);
                        return searchResults;
                    }
                    if (method.getName().equals("add") && args != null && args[0] instanceof List<?> list) {
                        indexed.set(new ArrayList<>((List<Document>) list));
                        return null;
                    }
                    return null;
                });
        when(provider.getIfAvailable()).thenReturn(vectorStore);
        KnowledgeVectorService service = new KnowledgeVectorService(provider);
        ReflectionTestUtils.setField(service, "ingestionEnabled", true);
        ReflectionTestUtils.setField(service, "searchEnabled", true);
        ReflectionTestUtils.setField(service, "similarityThreshold", 0.62);
        return service;
    }

    @Test
    void refusesSearchWhenEmbeddingMigrationIsNotValidated() {
        KnowledgeVectorService disabledService = new KnowledgeVectorService(provider);

        ApiException exception = assertThrows(ApiException.class,
                () -> disabledService.retrieveChunks(UUID.randomUUID(), "refund policy"));

        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, exception.getStatus());
        verifyNoInteractions(provider);
    }

    @Test
    void refusesIndexingWhenIngestionIsDisabled() {
        KnowledgeVectorService disabledService = new KnowledgeVectorService(provider);
        KnowledgeDocument source = KnowledgeDocument.builder()
                .id(UUID.randomUUID())
                .organizationId(UUID.randomUUID())
                .fileName("policy.txt")
                .build();

        ApiException exception = assertThrows(ApiException.class,
                () -> disabledService.index(source, "policy text"));

        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, exception.getStatus());
        verifyNoInteractions(provider);
    }

    @Test
    void similaritySearchAlwaysFiltersByOrganizationAndReturnsSourceMetadata() {
        UUID organizationId = UUID.randomUUID();
        UUID documentId = UUID.randomUUID();
        searchResults = List.of(new Document("vector-1", "Refunds are available within 30 days.", Map.of(
                "organizationId", organizationId.toString(),
                "documentId", documentId.toString(),
                "fileName", "refund-policy.txt")));

        var chunks = service().retrieveChunks(organizationId, "When can customers request a refund?");

        assertEquals(1, chunks.size());
        assertEquals(documentId.toString(), chunks.get(0).source().documentId());
        assertEquals("refund-policy.txt", chunks.get(0).source().fileName());
        assertEquals("Refunds are available within 30 days.", chunks.get(0).content());
        assertNotNull(lastSearch.get());
        assertEquals("When can customers request a refund?", lastSearch.get().getQuery());
        assertEquals(5, lastSearch.get().getTopK());
        assertEquals(0.62, lastSearch.get().getSimilarityThreshold());
        assertTrue(lastSearch.get().hasFilterExpression());
        assertTrue(lastSearch.get().toString().contains(organizationId.toString()));
    }

    @Test
    void chunksTextWithOverlapAndStoresTenantMetadata() {
        UUID organizationId = UUID.randomUUID();
        UUID documentId = UUID.randomUUID();
        KnowledgeDocument source = KnowledgeDocument.builder()
                .id(documentId).organizationId(organizationId).fileName("manual.txt").build();
        String content = "paragraph ".repeat(300);

        List<String> chunks = service().index(source, content);

        assertTrue(chunks.size() > 1);
        assertEquals(chunks.size(), indexed.get().size());
        assertTrue(indexed.get().stream().allMatch(document ->
                organizationId.toString().equals(document.getMetadata().get("organizationId"))
                        && documentId.toString().equals(document.getMetadata().get("documentId"))));
    }
}
