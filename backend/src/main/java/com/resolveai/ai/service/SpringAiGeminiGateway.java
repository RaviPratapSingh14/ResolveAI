package com.resolveai.ai.service;

import com.resolveai.ai.dto.TicketAiStructure;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import reactor.core.publisher.Flux;

import java.time.Duration;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicBoolean;

@Slf4j
@Component
public class SpringAiGeminiGateway implements AiGateway {

    private final ObjectProvider<ChatClient.Builder> chatClientBuilderProvider;
    private final Validator validator;

    @Value("${resolveai.ai.gemini.enabled:true}")
    private boolean enabled;

    @Value("${resolveai.ai.gemini.model:gemini-2.5-flash}")
    private String modelName;

    @Value("${resolveai.ai.gemini.timeout-seconds:25}")
    private long timeoutSeconds;

    @Value("${spring.ai.google.genai.api-key:unconfigured}")
    private String apiKey;

    private final AtomicLong lastSuccessAt = new AtomicLong();
    private final AtomicBoolean lastCallFailed = new AtomicBoolean(true);
    private static final long AVAILABILITY_TTL_MILLIS = Duration.ofMinutes(5).toMillis();

    public SpringAiGeminiGateway(
            ObjectProvider<ChatClient.Builder> chatClientBuilderProvider,
            Validator validator) {
        this.chatClientBuilderProvider = chatClientBuilderProvider;
        this.validator = validator;
    }

    @Override
    public boolean isEnabled() {
        return enabled;
    }

    @Override
    public boolean isConfigured() {
        if (!enabled || apiKey == null) {
            return false;
        }
        String trimmed = apiKey.trim();
        return !trimmed.isEmpty()
                && !trimmed.equalsIgnoreCase("unconfigured")
                && !trimmed.equalsIgnoreCase("mock-key")
                && chatClientBuilderProvider.getIfAvailable() != null;
    }

    @Override
    public String getModelName() {
        return modelName;
    }

    @Override
    public boolean isAvailable() {
        long lastSuccess = lastSuccessAt.get();
        return isConfigured() && !lastCallFailed.get() && lastSuccess > 0
                && System.currentTimeMillis() - lastSuccess <= AVAILABILITY_TTL_MILLIS;
    }

    @Override
    public TicketAiStructure analyzeTicket(String systemPrompt, String userPrompt) {
        ChatClient client = requireReadyClient();
        long start = System.currentTimeMillis();
        try {
            TicketAiStructure result = CompletableFuture.supplyAsync(() ->
                    client.prompt()
                            .system(systemPrompt)
                            .user(userPrompt)
                            .call()
                            .entity(TicketAiStructure.class)
            ).get(timeoutSeconds, TimeUnit.SECONDS);

            if (result == null) {
                throw new AiGatewayException(AiGatewayException.Reason.INVALID_OUTPUT);
            }

            Set<ConstraintViolation<TicketAiStructure>> violations = validator.validate(result);
            if (!violations.isEmpty()) {
                log.warn("Gemini structured triage validation failed ({} violations)", violations.size());
                throw new AiGatewayException(AiGatewayException.Reason.INVALID_OUTPUT);
            }

            log.info("Gemini structured triage succeeded in {}ms using model={}",
                    System.currentTimeMillis() - start, modelName);
            recordSuccess();
            return result;
        } catch (AiGatewayException ex) {
            recordFailure();
            throw ex;
        } catch (TimeoutException ex) {
            recordFailure();
            log.warn("Gemini structured triage timed out after {}s", timeoutSeconds);
            throw new AiGatewayException(AiGatewayException.Reason.TIMEOUT, ex);
        } catch (InterruptedException ex) {
            recordFailure();
            Thread.currentThread().interrupt();
            throw new AiGatewayException(AiGatewayException.Reason.UNAVAILABLE, ex);
        } catch (ExecutionException ex) {
            recordFailure();
            throw mapThrowable(ex.getCause() != null ? ex.getCause() : ex, "structured_triage");
        } catch (Exception ex) {
            recordFailure();
            throw mapThrowable(ex, "structured_triage");
        }
    }

    @Override
    public String generateText(String systemPrompt, String userPrompt) {
        ChatClient client = requireReadyClient();
        long start = System.currentTimeMillis();
        try {
            String content = CompletableFuture.supplyAsync(() ->
                    client.prompt()
                            .system(systemPrompt)
                            .user(userPrompt)
                            .call()
                            .content()
            ).get(timeoutSeconds, TimeUnit.SECONDS);

            if (content == null || content.isBlank()) {
                throw new AiGatewayException(AiGatewayException.Reason.INVALID_OUTPUT);
            }

            log.info("Gemini text generation succeeded in {}ms using model={}",
                    System.currentTimeMillis() - start, modelName);
            recordSuccess();
            return content.trim();
        } catch (AiGatewayException ex) {
            recordFailure();
            throw ex;
        } catch (TimeoutException ex) {
            recordFailure();
            log.warn("Gemini text generation timed out after {}s", timeoutSeconds);
            throw new AiGatewayException(AiGatewayException.Reason.TIMEOUT, ex);
        } catch (InterruptedException ex) {
            recordFailure();
            Thread.currentThread().interrupt();
            throw new AiGatewayException(AiGatewayException.Reason.UNAVAILABLE, ex);
        } catch (ExecutionException ex) {
            recordFailure();
            throw mapThrowable(ex.getCause() != null ? ex.getCause() : ex, "text_generation");
        } catch (Exception ex) {
            recordFailure();
            throw mapThrowable(ex, "text_generation");
        }
    }

    @Override
    public Flux<String> streamText(String systemPrompt, String userPrompt) {
        ChatClient client = requireReadyClient();
        return client.prompt()
                .system(systemPrompt)
                .user(userPrompt)
                .stream()
                .content()
                .timeout(Duration.ofSeconds(timeoutSeconds))
                .doOnComplete(this::recordSuccess)
                .doOnError(err -> recordFailure())
                .onErrorMap(err -> err instanceof AiGatewayException
                        ? err
                        : mapThrowable(err, "stream_chat"));
    }

    private void recordSuccess() {
        lastSuccessAt.set(System.currentTimeMillis());
        lastCallFailed.set(false);
    }

    private void recordFailure() {
        lastCallFailed.set(true);
    }

    private ChatClient requireReadyClient() {
        if (!enabled) {
            throw new AiGatewayException(AiGatewayException.Reason.DISABLED);
        }
        if (!isConfigured()) {
            throw new AiGatewayException(AiGatewayException.Reason.UNCONFIGURED);
        }
        ChatClient.Builder builder = chatClientBuilderProvider.getIfAvailable();
        if (builder == null) {
            throw new AiGatewayException(AiGatewayException.Reason.UNCONFIGURED);
        }
        return builder.build();
    }

    private AiGatewayException mapThrowable(Throwable ex, String operation) {
        if (ex instanceof AiGatewayException age) {
            return age;
        }
        String msg = throwableChainMessage(ex);
        String className = ex.getClass().getSimpleName();

        AiGatewayException.Reason reason;
        if (ex instanceof TimeoutException || msg.contains("timeout") || msg.contains("timed out")) {
            reason = AiGatewayException.Reason.TIMEOUT;
        } else if (msg.contains("429") || msg.contains("rate limit") || msg.contains("resource_exhausted") || msg.contains("quota")) {
            reason = AiGatewayException.Reason.RATE_LIMITED;
        } else if (msg.contains("401") || msg.contains("403") || msg.contains("api_key") || msg.contains("permission_denied") || msg.contains("unauthorized")) {
            reason = AiGatewayException.Reason.AUTH_ERROR;
        } else if (msg.contains("404") || msg.contains("model not found") || msg.contains("unsupported model") || msg.contains("invalid model")) {
            reason = AiGatewayException.Reason.MODEL_UNAVAILABLE;
        } else if (msg.contains("json") || msg.contains("deserialize") || msg.contains("parse")) {
            reason = AiGatewayException.Reason.INVALID_OUTPUT;
        } else {
            reason = AiGatewayException.Reason.UNAVAILABLE;
        }

        // Never log raw exception message if it might echo credentials or request payloads
        log.warn("Gemini {} failed with reason={} errorType={}", operation, reason, className);
        return new AiGatewayException(reason, ex);
    }

    private String throwableChainMessage(Throwable ex) {
        StringBuilder message = new StringBuilder();
        for (Throwable current = ex; current != null && current != current.getCause(); current = current.getCause()) {
            if (current.getMessage() != null) message.append(' ').append(current.getMessage().toLowerCase());
        }
        return message.toString();
    }
}
