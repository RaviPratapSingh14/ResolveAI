package com.resolveai.knowledge.controller;

import com.resolveai.common.dto.ApiResponse;
import com.resolveai.common.security.SecurityUtils;
import com.resolveai.common.security.UserPrincipal;
import com.resolveai.knowledge.dto.KnowledgeAnswerDto;
import com.resolveai.knowledge.dto.KnowledgeDocumentDto;
import com.resolveai.knowledge.dto.KnowledgeQuestionRequest;
import com.resolveai.knowledge.service.KnowledgeDocumentService;
import com.resolveai.knowledge.service.KnowledgeRagService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/knowledge")
@RequiredArgsConstructor
public class KnowledgeController {
    private final KnowledgeDocumentService documentService;
    private final KnowledgeRagService ragService;

    @GetMapping("/documents")
    @PreAuthorize("hasAnyRole('ADMIN', 'AGENT')")
    public ResponseEntity<ApiResponse<List<KnowledgeDocumentDto>>> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String status) {
        return ResponseEntity.ok(ApiResponse.ok(documentService.list(currentUser(), q, status), "Knowledge documents retrieved"));
    }

    @PostMapping(value = "/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN', 'AGENT')")
    public ResponseEntity<ApiResponse<KnowledgeDocumentDto>> upload(@RequestParam("file") MultipartFile file) {
        KnowledgeDocumentDto document = documentService.upload(file, currentUser());
        return ResponseEntity.status(HttpStatus.ACCEPTED)
                .body(ApiResponse.ok(document, "Document accepted for processing"));
    }

    @DeleteMapping("/documents/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'AGENT')")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        documentService.delete(id, currentUser());
        return ResponseEntity.ok(ApiResponse.ok(null, "Knowledge document deleted"));
    }

    @PostMapping("/ask")
    @PreAuthorize("hasAnyRole('ADMIN', 'AGENT')")
    public ResponseEntity<ApiResponse<KnowledgeAnswerDto>> ask(@Valid @RequestBody KnowledgeQuestionRequest request) {
        KnowledgeAnswerDto answer = ragService.answer(request.question().trim(), currentUser());
        return ResponseEntity.ok(ApiResponse.ok(answer, "Knowledge answer generated"));
    }

    private UserPrincipal currentUser() {
        return SecurityUtils.getCurrentUser();
    }
}
