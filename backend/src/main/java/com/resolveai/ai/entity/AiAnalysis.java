package com.resolveai.ai.entity;

import com.resolveai.ticket.entity.Sentiment;
import com.resolveai.ticket.entity.TicketCategory;
import com.resolveai.ticket.entity.TicketPriority;
import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "ai_analyses", indexes = {
        @Index(name = "idx_ai_analyses_org_ticket", columnList = "organization_id, ticket_id, created_at DESC")
})
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@EntityListeners(AuditingEntityListener.class)
public class AiAnalysis {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "ticket_id", nullable = false)
    private UUID ticketId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String summary;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private Sentiment sentiment;

    @Enumerated(EnumType.STRING)
    @Column(name = "recommended_priority", nullable = false, length = 30)
    private TicketPriority recommendedPriority;

    @Column(name = "priority_rationale", nullable = false, columnDefinition = "TEXT")
    private String priorityRationale;

    @Enumerated(EnumType.STRING)
    @Column(name = "predicted_category", nullable = false, length = 30)
    private TicketCategory predictedCategory;

    @Column(name = "suggested_reply", nullable = false, columnDefinition = "TEXT")
    private String suggestedReply;

    @Column(name = "model_name", nullable = false, length = 100)
    private String modelName;

    @Column(name = "ai_generated", nullable = false)
    private boolean aiGenerated;

    @Column(name = "fallback_reason", length = 255)
    private String fallbackReason;

    @Column(name = "approved_by_user_id")
    private UUID approvedByUserId;

    @Column(name = "approved_at")
    private Instant approvedAt;

    @CreatedDate
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @LastModifiedDate
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
