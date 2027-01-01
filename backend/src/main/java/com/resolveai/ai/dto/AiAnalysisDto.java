package com.resolveai.ai.dto;

import com.resolveai.ai.entity.AiAnalysis;
import com.resolveai.ticket.entity.Sentiment;
import com.resolveai.ticket.entity.TicketCategory;
import com.resolveai.ticket.entity.TicketPriority;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AiAnalysisDto {
    private UUID id;
    private UUID ticketId;
    private String summary;
    private Sentiment sentiment;
    private TicketPriority recommendedPriority;
    private String priorityRationale;
    private TicketCategory predictedCategory;
    private String suggestedReply;
    private String modelName;
    private boolean aiGenerated;
    private String fallbackReason;
    private boolean requiresHumanApproval;
    private UUID approvedByUserId;
    private Instant approvedAt;
    private Instant createdAt;

    public static AiAnalysisDto from(AiAnalysis entity) {
        return AiAnalysisDto.builder()
                .id(entity.getId())
                .ticketId(entity.getTicketId())
                .summary(entity.getSummary())
                .sentiment(entity.getSentiment())
                .recommendedPriority(entity.getRecommendedPriority())
                .priorityRationale(entity.getPriorityRationale())
                .predictedCategory(entity.getPredictedCategory())
                .suggestedReply(entity.getSuggestedReply())
                .modelName(entity.getModelName())
                .aiGenerated(entity.isAiGenerated())
                .fallbackReason(entity.getFallbackReason())
                .requiresHumanApproval(true)
                .approvedByUserId(entity.getApprovedByUserId())
                .approvedAt(entity.getApprovedAt())
                .createdAt(entity.getCreatedAt())
                .build();
    }
}
