package com.resolveai.ai.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertTrue;

class RuleBasedAiFallbackServiceTest {

    private final RuleBasedAiFallbackService fallback = new RuleBasedAiFallbackService();

    @Test
    void chatFallbackClearlyIdentifiesOfflineFallbackAndManualReplyApproval() {
        String reply = fallback.chatFallback("What should I tell the customer?", true, null,
                "Gemini API request timed out");

        assertTrue(reply.contains("offline fallback mode"));
        assertTrue(reply.contains("Gemini API request timed out"));
        assertTrue(reply.contains("manually approve your customer reply before sending"));
    }
}
