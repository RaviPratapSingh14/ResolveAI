package com.resolveai.ai.service;

import com.resolveai.ai.dto.TicketAiStructure;
import reactor.core.publisher.Flux;

public interface AiGateway {

    boolean isEnabled();

    boolean isConfigured();

    /** True only after a recent successful call to the configured provider. */
    boolean isAvailable();

    String getModelName();

    TicketAiStructure analyzeTicket(String systemPrompt, String userPrompt);

    String generateText(String systemPrompt, String userPrompt);

    Flux<String> streamText(String systemPrompt, String userPrompt);
}
