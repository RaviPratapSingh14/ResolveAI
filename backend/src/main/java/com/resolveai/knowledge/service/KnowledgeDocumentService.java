package com.resolveai.knowledge.service;

import com.resolveai.common.exception.ResourceNotFoundException;
import com.resolveai.common.exception.BadRequestException;
import com.resolveai.common.exception.ApiException;
import com.resolveai.common.security.UserPrincipal;
import com.resolveai.knowledge.dto.KnowledgeDocumentDto;
import com.resolveai.knowledge.entity.KnowledgeDocument;
import com.resolveai.knowledge.repository.KnowledgeDocumentRepository;
import org.springframework.transaction.annotation.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@Slf4j
@RequiredArgsConstructor
public class KnowledgeDocumentService {
    public static final long MAX_FILE_BYTES = 10L * 1024 * 1024;
    private static final int MAX_TEXT_CHARS = 2_000_000;
    private final KnowledgeDocumentRepository repository;
    private final KnowledgeIngestionWorker ingestionWorker;
    private final KnowledgeVectorService vectorService;

    @Value("${resolveai.knowledge.ingestion.enabled:false}")
    private boolean ingestionEnabled;

    public KnowledgeDocumentDto upload(MultipartFile file, UserPrincipal user) {
        if (file == null || file.isEmpty()) throw new BadRequestException("Select a non-empty document to upload");
        if (file.getSize() > MAX_FILE_BYTES) throw new BadRequestException("File size must be 10 MB or less");

        String fileName = cleanFileName(file.getOriginalFilename());
        String extension = extension(fileName);
        if (!List.of("txt", "pdf").contains(extension)) {
            throw new BadRequestException("Supported document formats are PDF and TXT");
        }
        if (!ingestionEnabled) {
            throw new ApiException("Knowledge ingestion is disabled until the embedding model migration is validated",
                    HttpStatus.SERVICE_UNAVAILABLE);
        }

        try {
            byte[] bytes = file.getBytes();
            String text = extension.equals("pdf") ? extractPdf(bytes) : decodeText(bytes);
            text = normalizeText(text);
            if (text.isBlank()) throw new BadRequestException("The document contains no extractable text");
            if (text.length() > MAX_TEXT_CHARS) throw new BadRequestException("Extracted text exceeds the 2 MB text limit");

            KnowledgeDocument document = repository.save(KnowledgeDocument.builder()
                    .organizationId(user.getOrganizationId())
                    .uploadedByUserId(user.getId())
                    .fileName(fileName)
                    .mediaType(extension.equals("pdf") ? "application/pdf" : "text/plain")
                    .sizeBytes(bytes.length)
                    .status(KnowledgeDocument.ProcessingStatus.PROCESSING)
                    .chunkCount(0)
                    .build());
            ingestionWorker.process(document.getId(), text);
            return KnowledgeDocumentDto.from(document);
        } catch (IOException ex) {
            log.info("Knowledge document extraction failed orgId={} type={}", user.getOrganizationId(), ex.getClass().getSimpleName());
            throw new BadRequestException("Could not read this document. Check the file and try again.");
        }
    }

    @Transactional
    public List<KnowledgeDocumentDto> list(UserPrincipal user, String query, String status) {
        String normalizedQuery = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        String normalizedStatus = status == null ? "" : status.trim().toUpperCase(Locale.ROOT);
        return repository.findByOrganizationIdOrderByCreatedAtDesc(user.getOrganizationId()).stream()
                .filter(doc -> normalizedQuery.isBlank() || doc.getFileName().toLowerCase(Locale.ROOT).contains(normalizedQuery))
                .filter(doc -> normalizedStatus.isBlank() || doc.getStatus().name().equals(normalizedStatus))
                .map(KnowledgeDocumentDto::from).toList();
    }

    @Transactional
    public void delete(UUID id, UserPrincipal user) {
        KnowledgeDocument document = repository.findByOrganizationIdAndId(user.getOrganizationId(), id)
                .orElseThrow(() -> new ResourceNotFoundException("KnowledgeDocument", "id", id));
        if (document.getStatus() == KnowledgeDocument.ProcessingStatus.PROCESSING) {
            throw new BadRequestException("Wait for document processing to finish before deleting it");
        }
        vectorService.deleteDocumentVectors(user.getOrganizationId(), id);
        repository.delete(document);
        log.info("Knowledge document deleted orgId={} documentId={}", user.getOrganizationId(), id);
    }

    private String extractPdf(byte[] bytes) throws IOException {
        if (bytes.length < 5 || bytes[0] != '%' || bytes[1] != 'P' || bytes[2] != 'D' || bytes[3] != 'F' || bytes[4] != '-') {
            throw new BadRequestException("This file does not appear to be a valid PDF");
        }
        try (var pdf = Loader.loadPDF(bytes)) {
            return new PDFTextStripper().getText(pdf);
        }
    }

    private String decodeText(byte[] bytes) {
        String text = new String(bytes, StandardCharsets.UTF_8);
        if (text.indexOf('\uFFFD') >= 0) throw new BadRequestException("TXT documents must be UTF-8 encoded");
        return text;
    }

    private String normalizeText(String text) {
        return Normalizer.normalize(text, Normalizer.Form.NFKC)
                .replaceAll("[\\p{Cc}&&[^\\r\\n\\t]]", " ")
                .replaceAll("[\\t ]+", " ")
                .replaceAll(" *\\r?\\n *", "\n")
                .trim();
    }

    private String cleanFileName(String original) {
        if (original == null || original.isBlank()) throw new BadRequestException("Document file name is required");
        String basename = original.replace('\\', '/');
        basename = basename.substring(basename.lastIndexOf('/') + 1);
        basename = basename.replaceAll("[\\p{Cntrl}]", "").trim();
        if (basename.length() > 200) basename = basename.substring(basename.length() - 200);
        return basename;
    }

    private String extension(String name) {
        int dot = name.lastIndexOf('.');
        return dot < 0 ? "" : name.substring(dot + 1).toLowerCase(Locale.ROOT);
    }
}
