package com.resolveai.audit.service;

import com.resolveai.audit.dto.AuditLogDto;
import com.resolveai.audit.entity.AuditLog;
import com.resolveai.audit.repository.AuditLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;

    @Transactional
    public AuditLog logAction(
            UUID organizationId,
            UUID userId,
            String userName,
            String entityName,
            String entityId,
            String action,
            String details) {

        AuditLog log = AuditLog.builder()
                .organizationId(organizationId)
                .userId(userId)
                .userName(userName)
                .entityName(entityName)
                .entityId(entityId)
                .action(action)
                .details(details)
                .timestamp(Instant.now())
                .build();

        return auditLogRepository.save(log);
    }

    @Transactional(readOnly = true)
    public List<AuditLogDto> getEntityAuditLogs(UUID organizationId, String entityName, String entityId) {
        return auditLogRepository.findByOrganizationIdAndEntityNameAndEntityIdOrderByTimestampDesc(
                        organizationId, entityName, entityId)
                .stream()
                .map(AuditLogDto::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public Page<AuditLogDto> getRecentAuditLogs(UUID organizationId, Pageable pageable) {
        return auditLogRepository.findByOrganizationIdOrderByTimestampDesc(organizationId, pageable)
                .map(AuditLogDto::from);
    }
}
