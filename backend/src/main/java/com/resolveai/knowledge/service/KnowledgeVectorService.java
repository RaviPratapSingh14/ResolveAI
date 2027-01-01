package com.resolveai.knowledge.service;

import com.resolveai.knowledge.dto.KnowledgeAnswerDto;
import com.resolveai.knowledge.entity.KnowledgeDocument;
import com.resolveai.common.exception.ApiException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import com.resolveai.ai.service.AiGatewayException;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
@Slf4j
@RequiredArgsConstructor
public class KnowledgeVectorService {
    private static final int CHUNK_SIZE = 1400;
    private static final int OVERLAP = 180;
    private static final int MAX_RESULTS = 5;
    @Value("${resolveai.knowledge.ingestion.enabled:false}")
    private boolean ingestionEnabled;
    @Value("${resolveai.knowledge.search.enabled:false}")
    private boolean searchEnabled;
    @Value("${resolveai.rag.similarity-threshold:0.62}")
    private double similarityThreshold;
    private final ObjectProvider<VectorStore> vectorStoreProvider;

    public List<String> index(KnowledgeDocument source, String text) {
        if (!ingestionEnabled) {
            throw new ApiException("Knowledge ingestion is disabled until the embedding model migration is validated",
                    HttpStatus.SERVICE_UNAVAILABLE);
        }
        List<String> chunks = splitIntoChunks(text);
        List<Document> documents = new ArrayList<>(chunks.size());
        for (int i = 0; i < chunks.size(); i++) {
            Map<String, Object> metadata = new HashMap<>();
            metadata.put("organizationId", source.getOrganizationId().toString());
            metadata.put("documentId", source.getId().toString());
            metadata.put("fileName", source.getFileName());
            metadata.put("chunkIndex", i);
            documents.add(new Document(UUID.randomUUID().toString(), chunks.get(i), metadata));
        }
        try {
            vectorStore().add(documents);
        } catch (Exception ex) {
            log.warn("Knowledge vector indexing failed orgId={} documentId={} errorType={}",
                    source.getOrganizationId(), source.getId(), ex.getClass().getSimpleName());
            throw new AiGatewayException(AiGatewayException.Reason.UNAVAILABLE, ex);
        }
        return chunks;
    }

    public List<KnowledgeAnswerDto.Source> retrieve(UUID organizationId, String question) {
        return retrieveChunks(organizationId, question).stream().map(RetrievedChunk::source).toList();
    }

    public List<RetrievedChunk> retrieveChunks(UUID organizationId, String question) {
        if (!searchEnabled) {
            throw new ApiException("Knowledge search is disabled until the embedding model migration is validated",
                    HttpStatus.SERVICE_UNAVAILABLE);
        }
        String filter = "organizationId == '" + organizationId + "'";
        List<Document> matches;
        try {
            matches = vectorStore().similaritySearch(SearchRequest.builder()
                    .query(question)
                    .topK(MAX_RESULTS)
                    .similarityThreshold(similarityThreshold)
                    .filterExpression(filter)
                    .build());
        } catch (Exception ex) {
            log.warn("Knowledge retrieval failed orgId={} errorType={}", organizationId, ex.getClass().getSimpleName());
            throw new AiGatewayException(AiGatewayException.Reason.UNAVAILABLE, ex);
        }
        if (matches == null) return List.of();

        Map<String, RetrievedChunk> sources = new LinkedHashMap<>();
        for (Document match : matches) {
            Object documentId = match.getMetadata().get("documentId");
            Object fileName = match.getMetadata().get("fileName");
            if (documentId == null || fileName == null || match.getText() == null) continue;
            String id = documentId.toString();
            String excerpt = match.getText().replaceAll("\\s+", " ").trim();
            if (excerpt.length() > 360) excerpt = excerpt.substring(0, 360).stripTrailing() + "…";
            sources.putIfAbsent(id, new RetrievedChunk(
                    new KnowledgeAnswerDto.Source(id, fileName.toString(), excerpt), match.getText()));
        }
        return List.copyOf(sources.values());
    }

    public void deleteDocumentVectors(UUID organizationId, UUID documentId) {
        try {
            vectorStore().delete("organizationId == '" + organizationId + "' && documentId == '" + documentId + "'");
        } catch (Exception ex) {
            log.warn("Knowledge vector deletion failed orgId={} documentId={} errorType={}",
                    organizationId, documentId, ex.getClass().getSimpleName());
            throw new AiGatewayException(AiGatewayException.Reason.UNAVAILABLE, ex);
        }
    }

    private VectorStore vectorStore() {
        VectorStore store = vectorStoreProvider.getIfAvailable();
        if (store == null) throw new AiGatewayException(AiGatewayException.Reason.UNCONFIGURED);
        return store;
    }

    private List<String> splitIntoChunks(String text) {
        List<String> chunks = new ArrayList<>();
        int start = 0;
        while (start < text.length()) {
            int end = Math.min(start + CHUNK_SIZE, text.length());
            if (end < text.length()) {
                int boundary = text.lastIndexOf('\n', end);
                if (boundary < start + CHUNK_SIZE / 2) boundary = text.lastIndexOf(' ', end);
                if (boundary > start + CHUNK_SIZE / 2) end = boundary;
            }
            String chunk = text.substring(start, end).trim();
            if (!chunk.isBlank()) chunks.add(chunk);
            if (end >= text.length()) break;
            start = Math.max(start + 1, end - OVERLAP);
            while (start < text.length() && Character.isWhitespace(text.charAt(start))) start++;
        }
        return chunks;
    }

    public record RetrievedChunk(KnowledgeAnswerDto.Source source, String content) {}
}
