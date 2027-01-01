package com.resolveai.organization.dto;

import com.resolveai.organization.entity.SubscriptionTier;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateOrganizationRequest {

    @Size(min = 2, max = 150, message = "Organization name must be between 2 and 150 characters")
    private String name;

    private SubscriptionTier tier;
}
