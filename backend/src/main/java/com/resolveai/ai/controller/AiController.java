package com.resolveai.ai.controller;

import com.resolveai.ai.dto.*;
import com.resolveai.ai.service.AiSupportService;
import com.resolveai.common.dto.ApiResponse;
import com.resolveai.common.security.SecurityUtils;
import com.resolveai.common.security.UserPrincipal;
import com.resolveai.ticket.dto.TicketDto;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/ai")
@RequiredArgsConstructor
@Tag(name = "AI Copilot & Triage", description = "Endpoints for Gemini-powered ticket triage, suggested replies, and streaming support assistant")
public class AiController {

    private final AiSupportService aiSupportService;

    @GetMapping("/status")
    @Operation(summary = "Get AI capability status", description = "Reports whether Gemini AI is configured and active or running in fallback mode")
    public ResponseEntity<ApiResponse<AiStatusDto>> getStatus() {
        return ResponseEntity.ok(ApiResponse.ok(aiSupportService.getStatus(), "AI status retrieved"));
    }

    @GetMapping("/tickets/{ticketId}/analysis")
    @PreAuthorize("hasAnyRole('ADMIN', 'AGENT')")
    @Operation(summary = "Get latest ticket AI analysis", description = "Retrieves the latest persisted AI triage analysis for a ticket")
    public ResponseEntity<ApiResponse<AiAnalysisDto>> getLatestAnalysis(@PathVariable UUID ticketId) {
        UserPrincipal principal = SecurityUtils.getCurrentUser();
        AiAnalysisDto analysis = aiSupportService.getLatestTicketAnalysis(ticketId, principal);
        return ResponseEntity.ok(ApiResponse.ok(analysis, "AI analysis retrieved"));
    }

    @PostMapping("/tickets/{ticketId}/analyze")
    @PreAuthorize("hasAnyRole('ADMIN', 'AGENT')")
    @Operation(summary = "Analyze ticket with Gemini AI", description = "Generates summary, sentiment, category, priority recommendation with rationale, and advisory reply draft")
    public ResponseEntity<ApiResponse<AiAnalysisDto>> analyzeTicket(@PathVariable UUID ticketId) {
        UserPrincipal principal = SecurityUtils.getCurrentUser();
        AiAnalysisDto analysis = aiSupportService.analyzeTicket(ticketId, principal);
        return ResponseEntity.ok(ApiResponse.ok(analysis, "AI ticket analysis completed"));
    }

    @PostMapping("/tickets/{ticketId}/suggest-reply")
    @PreAuthorize("hasAnyRole('ADMIN', 'AGENT')")
    @Operation(summary = "Generate suggested customer reply", description = "Drafts an advisory response for human agent review (never auto-sent)")
    public ResponseEntity<ApiResponse<AiAnalysisDto>> suggestReply(
            @PathVariable UUID ticketId,
            @Valid @RequestBody(required = false) SuggestReplyRequest request) {
        UserPrincipal principal = SecurityUtils.getCurrentUser();
        AiAnalysisDto analysis = aiSupportService.suggestReply(ticketId, request, principal);
        return ResponseEntity.ok(ApiResponse.ok(analysis, "Suggested customer reply generated"));
    }

    @PostMapping("/tickets/{ticketId}/apply-recommendations")
    @PreAuthorize("hasAnyRole('ADMIN', 'AGENT')")
    @Operation(summary = "Apply AI priority/category recommendations", description = "Explicit human-approved action to apply AI priority and/or category to the ticket")
    public ResponseEntity<ApiResponse<TicketDto>> applyRecommendations(
            @PathVariable UUID ticketId,
            @Valid @RequestBody(required = false) ApplyAiRecommendationsRequest request) {
        UserPrincipal principal = SecurityUtils.getCurrentUser();
        TicketDto updated = aiSupportService.applyRecommendations(ticketId, request, principal);
        return ResponseEntity.ok(ApiResponse.ok(updated, "AI recommendations applied after agent approval"));
    }

    @PostMapping("/assistant/chat")
    @Operation(summary = "AI assistant chat", description = "Sends a prompt to the ResolveAI assistant scoped strictly to the caller's organization and role")
    public ResponseEntity<ApiResponse<AiAssistantChatResponse>> chat(
            @Valid @RequestBody AiAssistantChatRequest request) {
        UserPrincipal principal = SecurityUtils.getCurrentUser();
        AiAssistantChatResponse response = aiSupportService.chat(request, principal);
        return ResponseEntity.ok(ApiResponse.ok(response, "AI assistant response generated"));
    }

    @PostMapping(value = "/assistant/chat/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    @Operation(summary = "Streaming AI assistant chat (SSE)", description = "Streams Gemini response chunks over Server-Sent Events with graceful fallback")
    public SseEmitter streamChat(@Valid @RequestBody AiAssistantChatRequest request) {
        UserPrincipal principal = SecurityUtils.getCurrentUser();
        return aiSupportService.streamChat(request, principal);
    }
}
