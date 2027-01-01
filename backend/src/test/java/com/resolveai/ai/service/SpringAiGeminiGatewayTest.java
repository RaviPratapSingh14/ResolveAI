package com.resolveai.ai.service;

import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.client.ChatClient.ChatClientRequestSpec;
import org.springframework.ai.chat.client.ChatClient.CallResponseSpec;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class SpringAiGeminiGatewayTest {
    @SuppressWarnings("unchecked")
    private final ObjectProvider<ChatClient.Builder> provider = mock(ObjectProvider.class);
    private final SpringAiGeminiGateway gateway = new SpringAiGeminiGateway(provider, mock(Validator.class));

    @Test
    void missingApiKeyUsesUnconfiguredStateAndFailsSafely() {
        ReflectionTestUtils.setField(gateway, "enabled", true);
        ReflectionTestUtils.setField(gateway, "apiKey", "unconfigured");

        assertFalse(gateway.isConfigured());
        AiGatewayException error = assertThrows(AiGatewayException.class,
                () -> gateway.generateText("system", "user"));
        assertEquals(AiGatewayException.Reason.UNCONFIGURED, error.getReason());
    }

    @Test
    void disabledIntegrationReportsDisabledError() {
        ReflectionTestUtils.setField(gateway, "enabled", false);
        ReflectionTestUtils.setField(gateway, "apiKey", "configured-test-key");

        assertFalse(gateway.isConfigured());
        AiGatewayException error = assertThrows(AiGatewayException.class,
                () -> gateway.generateText("system", "user"));
        assertEquals(AiGatewayException.Reason.DISABLED, error.getReason());
    }

    @Test
    void successfulGeminiResponseMarksProviderAvailable() {
        ChatClient.Builder builder = mock(ChatClient.Builder.class);
        ChatClient client = mock(ChatClient.class);
        ChatClientRequestSpec request = mock(ChatClientRequestSpec.class);
        CallResponseSpec response = mock(CallResponseSpec.class);
        when(provider.getIfAvailable()).thenReturn(builder);
        when(builder.build()).thenReturn(client);
        when(client.prompt()).thenReturn(request);
        when(request.system("system")).thenReturn(request);
        when(request.user("user")).thenReturn(request);
        when(request.call()).thenReturn(response);
        when(response.content()).thenReturn("Gemini answer");
        configureGateway();

        assertEquals("Gemini answer", gateway.generateText("system", "user"));
        assertTrue(gateway.isAvailable());
    }

    @Test
    void providerFailureMarksUnavailableAndReturnsSafeFailure() {
        ChatClient.Builder builder = mock(ChatClient.Builder.class);
        ChatClient client = mock(ChatClient.class);
        ChatClientRequestSpec request = mock(ChatClientRequestSpec.class);
        when(provider.getIfAvailable()).thenReturn(builder);
        when(builder.build()).thenReturn(client);
        when(client.prompt()).thenReturn(request);
        when(request.system("system")).thenReturn(request);
        when(request.user("user")).thenReturn(request);
        when(request.call()).thenThrow(new RuntimeException("provider request failed"));
        configureGateway();

        AiGatewayException error = assertThrows(AiGatewayException.class,
                () -> gateway.generateText("system", "user"));
        assertEquals(AiGatewayException.Reason.UNAVAILABLE, error.getReason());
        assertFalse(gateway.isAvailable());
        assertFalse(error.getMessage().contains("provider request failed"));
    }

    @Test
    void missingModelIsReportedAsModelAvailabilityFailure() {
        ChatClient.Builder builder = mock(ChatClient.Builder.class);
        ChatClient client = mock(ChatClient.class);
        ChatClientRequestSpec request = mock(ChatClientRequestSpec.class);
        when(provider.getIfAvailable()).thenReturn(builder);
        when(builder.build()).thenReturn(client);
        when(client.prompt()).thenReturn(request);
        when(request.system("system")).thenReturn(request);
        when(request.user("user")).thenReturn(request);
        when(request.call()).thenThrow(new RuntimeException("404 NOT_FOUND: model unavailable"));
        configureGateway();

        AiGatewayException error = assertThrows(AiGatewayException.class,
                () -> gateway.generateText("system", "user"));
        assertEquals(AiGatewayException.Reason.MODEL_UNAVAILABLE, error.getReason());
    }

    private void configureGateway() {
        ReflectionTestUtils.setField(gateway, "enabled", true);
        ReflectionTestUtils.setField(gateway, "apiKey", "configured-test-key");
        ReflectionTestUtils.setField(gateway, "modelName", "gemini-3.5-flash-lite");
        ReflectionTestUtils.setField(gateway, "timeoutSeconds", 5L);
    }
}
