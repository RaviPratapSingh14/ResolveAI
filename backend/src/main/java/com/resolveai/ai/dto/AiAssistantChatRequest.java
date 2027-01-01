package com.resolveai.ai.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AiAssistantChatRequest {

    @NotBlank(message = "Message is required")
    @Size(max = 2000, message = "Message must be at most 2000 characters")
    private String message;

    private UUID ticketId;

    @Valid
    @Size(max = 12, message = "Conversation history is limited to 12 recent turns")
    private List<ChatTurn> history;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ChatTurn {
        @NotBlank
        @Pattern(regexp = "user|assistant", message = "Role must be user or assistant")
        private String role;

        @NotBlank
        @Size(max = 2000)
        private String content;
    }
}
