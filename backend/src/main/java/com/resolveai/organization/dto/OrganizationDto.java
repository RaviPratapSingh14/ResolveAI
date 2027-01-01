package com.resolveai.organization.dto;

import com.resolveai.organization.entity.Organization;
import com.resolveai.organization.entity.SubscriptionTier;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OrganizationDto {
    private UUID id;
    private String name;
    private String slug;
    private SubscriptionTier tier;
    private Instant createdAt;

    public static OrganizationDto from(Organization org) {
        return OrganizationDto.builder()
                .id(org.getId())
                .name(org.getName())
                .slug(org.getSlug())
                .tier(org.getTier())
                .createdAt(org.getCreatedAt())
                .build();
    }
}
