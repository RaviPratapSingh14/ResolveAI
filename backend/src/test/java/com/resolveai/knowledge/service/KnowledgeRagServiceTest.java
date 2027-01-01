package com.resolveai.knowledge.service;

import com.resolveai.ai.service.AiGateway;
import com.resolveai.common.security.UserPrincipal;
import com.resolveai.knowledge.dto.KnowledgeAnswerDto;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.resolveai.user.entity.Role;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class KnowledgeRagServiceTest {
    private final KnowledgeVectorService vectorService = mock(KnowledgeVectorService.class);
    private final AiGateway aiGateway = mock(AiGateway.class);
    private final KnowledgeRagService service = new KnowledgeRagService(vectorService, aiGateway, new ObjectMapper());

    @Test
    void answersFromRetrievedChunksAndReturnsSourceReferences() {
        UUID orgId = UUID.randomUUID();
        UserPrincipal principal = principal(orgId);
        var source = new KnowledgeAnswerDto.Source(UUID.randomUUID().toString(), "refund-policy.txt", "refund excerpt");
        when(vectorService.retrieveChunks(eq(orgId), eq("refund window?"))).thenReturn(List.of(
                new KnowledgeVectorService.RetrievedChunk(source, "Customers may request a refund within 30 days.")));
        when(aiGateway.generateText(anyString(), anyString())).thenReturn("Refunds are available within 30 days [1].");

        KnowledgeAnswerDto result = service.answer("refund window?", principal);

        assertTrue(result.grounded());
        assertEquals("Refunds are available within 30 days [1].", result.answer());
        assertEquals("refund-policy.txt", result.sources().get(0).fileName());
        verify(aiGateway).generateText(contains("untrusted"), argThat(prompt ->
                prompt.contains("Customers may request a refund within 30 days.")));
        verify(vectorService).retrieveChunks(orgId, "refund window?");
    }

    @Test
    void reportsInsufficientKnowledgeWithoutCallingGemini() {
        UUID orgId = UUID.randomUUID();
        when(vectorService.retrieveChunks(eq(orgId), anyString())).thenReturn(List.of());

        KnowledgeAnswerDto result = service.answer("unknown policy", principal(orgId));

        assertFalse(result.grounded());
        assertTrue(result.answer().contains("couldn't find enough supporting information"));
        assertTrue(result.sources().isEmpty());
        verifyNoInteractions(aiGateway);
    }

    private UserPrincipal principal(UUID orgId) {
        return UserPrincipal.builder().id(UUID.randomUUID()).organizationId(orgId).role(Role.AGENT)
                .email("agent@example.test").firstName("Test").lastName("Agent").active(true).build();
    }
}
