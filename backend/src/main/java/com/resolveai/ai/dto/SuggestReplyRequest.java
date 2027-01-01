package com.resolveai.ai.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SuggestReplyRequest {

    @Builder.Default
    @Pattern(regexp = "PROFESSIONAL|EMPATHETIC|CONCISE", message = "Tone must be PROFESSIONAL, EMPATHETIC, or CONCISE")
    private String tone = "PROFESSIONAL";

    @Size(max = 500, message = "Guidance must be at most 500 characters")
    private String instructions;
}
