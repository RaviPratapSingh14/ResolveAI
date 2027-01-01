package com.resolveai.ai.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;
import java.util.List;
import com.resolveai.knowledge.dto.KnowledgeAnswerDto;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AiAssistantChatResponse {
    private String reply;
    private String modelName;
    private boolean aiGenerated;
    private String fallbackReason;
    private TicketRef referencedTicket;
    private List<KnowledgeAnswerDto.Source> knowledgeSources;
    @Builder.Default
    private boolean requiresHumanApproval = true;
    private Instant timestamp;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TicketRef {
        private UUID id;
        private String ticketNumber;
        private String title;
    }
}
