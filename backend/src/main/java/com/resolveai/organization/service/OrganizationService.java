package com.resolveai.organization.service;

import com.resolveai.audit.service.AuditLogService;
import com.resolveai.common.exception.ResourceNotFoundException;
import com.resolveai.common.security.UserPrincipal;
import com.resolveai.organization.dto.OrganizationDto;
import com.resolveai.organization.dto.UpdateOrganizationRequest;
import com.resolveai.organization.entity.Organization;
import com.resolveai.organization.repository.OrganizationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OrganizationService {

    private final OrganizationRepository organizationRepository;
    private final AuditLogService auditLogService;

    @Transactional(readOnly = true)
    public OrganizationDto getOrganization(UUID organizationId) {
        Organization organization = organizationRepository.findById(organizationId)
                .orElseThrow(() -> new ResourceNotFoundException("Organization", "id", organizationId));
        return OrganizationDto.from(organization);
    }

    @Transactional
    public OrganizationDto updateOrganization(
            UUID organizationId,
            UpdateOrganizationRequest request,
            UserPrincipal principal) {

        Organization organization = organizationRepository.findById(organizationId)
                .orElseThrow(() -> new ResourceNotFoundException("Organization", "id", organizationId));

        if (request.getName() != null && !request.getName().isBlank()) {
            organization.setName(request.getName().trim());
        }

        if (request.getTier() != null) {
            organization.setTier(request.getTier());
        }

        organization = organizationRepository.save(organization);

        auditLogService.logAction(
                organizationId,
                principal.getId(),
                principal.getFullName(),
                "ORGANIZATION",
                organizationId.toString(),
                "UPDATED",
                "Updated organization profile details"
        );

        return OrganizationDto.from(organization);
    }
}
