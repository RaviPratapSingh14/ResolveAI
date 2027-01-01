package com.resolveai.knowledge.dto;

import java.util.List;

public record KnowledgeAnswerDto(String answer, List<Source> sources, boolean grounded) {
    public record Source(String documentId, String fileName, String excerpt) {}
}
