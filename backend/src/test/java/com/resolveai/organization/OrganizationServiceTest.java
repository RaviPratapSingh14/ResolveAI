package com.resolveai.organization;

import com.resolveai.audit.service.AuditLogService;
import com.resolveai.common.exception.ResourceNotFoundException;
import com.resolveai.common.security.UserPrincipal;
import com.resolveai.organization.dto.OrganizationDto;
import com.resolveai.organization.dto.UpdateOrganizationRequest;
import com.resolveai.organization.entity.Organization;
import com.resolveai.organization.entity.SubscriptionTier;
import com.resolveai.organization.repository.OrganizationRepository;
import com.resolveai.organization.service.OrganizationService;
import com.resolveai.user.entity.Role;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OrganizationServiceTest {

    @Mock
    private OrganizationRepository organizationRepository;

    @Mock
    private AuditLogService auditLogService;

    @InjectMocks
    private OrganizationService organizationService;

    private UUID orgId;
    private Organization org;
    private UserPrincipal adminPrincipal;

    @BeforeEach
    void setUp() {
        orgId = UUID.randomUUID();
        org = Organization.builder()
                .id(orgId)
                .name("Acme Corp")
                .slug("acme-corp")
                .tier(SubscriptionTier.STARTER)
                .build();

        adminPrincipal = UserPrincipal.builder()
                .id(UUID.randomUUID())
                .email("admin@acme.com")
                .firstName("Alex")
                .lastName("Rivera")
                .role(Role.ADMIN)
                .organizationId(orgId)
                .build();
    }

    @Test
    void getOrganizationShouldReturnOrganizationDto() {
        when(organizationRepository.findById(orgId)).thenReturn(Optional.of(org));

        OrganizationDto result = organizationService.getOrganization(orgId);

        assertNotNull(result);
        assertEquals("Acme Corp", result.getName());
        assertEquals(SubscriptionTier.STARTER, result.getTier());
    }

    @Test
    void updateOrganizationShouldUpdateNameAndTier() {
        when(organizationRepository.findById(orgId)).thenReturn(Optional.of(org));
        when(organizationRepository.save(any(Organization.class))).thenAnswer(i -> i.getArgument(0));

        UpdateOrganizationRequest request = UpdateOrganizationRequest.builder()
                .name("Acme Global Inc")
                .tier(SubscriptionTier.ENTERPRISE)
                .build();

        OrganizationDto result = organizationService.updateOrganization(orgId, request, adminPrincipal);

        assertNotNull(result);
        assertEquals("Acme Global Inc", result.getName());
        assertEquals(SubscriptionTier.ENTERPRISE, result.getTier());
        verify(organizationRepository).save(any(Organization.class));
        verify(auditLogService).logAction(any(), any(), any(), eq("ORGANIZATION"), any(), eq("UPDATED"), any());
    }

    @Test
    void getOrganizationShouldThrowWhenNotFound() {
        UUID unknownId = UUID.randomUUID();
        when(organizationRepository.findById(unknownId)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> organizationService.getOrganization(unknownId));
    }
}
