package com.resolveai.ai.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AiStatusDto {
    private boolean configured;
    private boolean enabled;
    private boolean available;
    private String modelName;
    private String mode;
}
