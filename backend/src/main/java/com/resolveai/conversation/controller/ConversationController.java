package com.resolveai.conversation.controller;

import com.resolveai.common.dto.ApiResponse;
import com.resolveai.common.security.SecurityUtils;
import com.resolveai.common.security.UserPrincipal;
import com.resolveai.conversation.dto.MessageDto;
import com.resolveai.conversation.dto.SendMessageRequest;
import com.resolveai.conversation.service.ConversationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/tickets/{ticketId}/messages")
@RequiredArgsConstructor
@Tag(name = "Conversation & Messaging", description = "Endpoints for ticket discussion threads, customer replies, and staff internal notes")
public class ConversationController {

    private final ConversationService conversationService;

    @GetMapping
    @Operation(summary = "Get ticket message thread", description = "Retrieves all conversation messages. Internal notes filtered out for customer role.")
    public ResponseEntity<ApiResponse<List<MessageDto>>> getMessages(@PathVariable UUID ticketId) {
        UserPrincipal principal = SecurityUtils.getCurrentUser();
        List<MessageDto> messages = conversationService.getMessages(ticketId, principal);
        return ResponseEntity.ok(ApiResponse.ok(messages, "Messages retrieved"));
    }

    @PostMapping
    @Operation(summary = "Add message or internal note", description = "Posts a customer reply, staff response, or private staff internal note")
    public ResponseEntity<ApiResponse<MessageDto>> addMessage(
            @PathVariable UUID ticketId,
            @Valid @RequestBody SendMessageRequest request) {

        UserPrincipal principal = SecurityUtils.getCurrentUser();
        MessageDto created = conversationService.addMessage(ticketId, request, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created(created, "Message sent successfully"));
    }
}
