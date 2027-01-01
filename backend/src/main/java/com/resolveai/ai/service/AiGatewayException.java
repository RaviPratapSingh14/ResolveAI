package com.resolveai.ai.service;

import lombok.Getter;

@Getter
public class AiGatewayException extends RuntimeException {

    public enum Reason {
        UNCONFIGURED("Gemini API key is not configured"),
        DISABLED("Gemini AI integration is disabled"),
        RATE_LIMITED("Gemini API rate limit reached; please retry shortly"),
        TIMEOUT("Gemini API request timed out"),
        AUTH_ERROR("Gemini API authentication failed; verify backend configuration"),
        MODEL_UNAVAILABLE("The configured Gemini model is unavailable for this API key"),
        INVALID_OUTPUT("Gemini returned invalid structured output"),
        UNAVAILABLE("Gemini AI service is temporarily unavailable");

        private final String safeMessage;

        Reason(String safeMessage) {
            this.safeMessage = safeMessage;
        }

        public String getSafeMessage() {
            return safeMessage;
        }
    }

    private final Reason reason;

    public AiGatewayException(Reason reason) {
        super(reason.getSafeMessage());
        this.reason = reason;
    }

    public AiGatewayException(Reason reason, Throwable cause) {
        super(reason.getSafeMessage(), cause);
        this.reason = reason;
    }
}
