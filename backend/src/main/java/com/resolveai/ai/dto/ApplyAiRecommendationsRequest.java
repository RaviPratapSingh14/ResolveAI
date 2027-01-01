package com.resolveai.ai.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ApplyAiRecommendationsRequest {
    @Builder.Default
    private boolean applyPriority = true;

    @Builder.Default
    private boolean applyCategory = true;
}
