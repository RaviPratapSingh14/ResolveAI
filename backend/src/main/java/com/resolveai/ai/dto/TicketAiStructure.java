package com.resolveai.ai.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Structured JSON output contract requested from Google Gemini and validated before persistence.
 */
public record TicketAiStructure(
        @NotBlank(message = "Summary must not be blank")
        @Size(max = 1000, message = "Summary too long")
        String summary,

        @NotBlank(message = "Sentiment must not be blank")
        @Pattern(regexp = "POSITIVE|NEUTRAL|NEGATIVE", message = "Sentiment must be POSITIVE, NEUTRAL, or NEGATIVE")
        String sentiment,

        @NotBlank(message = "Recommended priority must not be blank")
        @Pattern(regexp = "LOW|MEDIUM|HIGH|URGENT", message = "Priority must be LOW, MEDIUM, HIGH, or URGENT")
        String recommendedPriority,

        @NotBlank(message = "Priority rationale must not be blank")
        @Size(max = 800, message = "Priority rationale too long")
        String priorityRationale,

        @NotBlank(message = "Predicted category must not be blank")
        @Pattern(regexp = "BILLING|TECHNICAL|ACCOUNT|SECURITY|FEATURE_REQUEST|GENERAL",
                message = "Invalid ticket category")
        String predictedCategory,

        @NotBlank(message = "Suggested reply must not be blank")
        @Size(max = 3500, message = "Suggested reply too long")
        String suggestedReply
) {
}
