package com.resolveai.common.context;

import java.util.UUID;

public final class OrgContextHolder {

    private static final ThreadLocal<UUID> CURRENT_ORG = new ThreadLocal<>();

    private OrgContextHolder() {
    }

    public static void setOrgId(UUID orgId) {
        CURRENT_ORG.set(orgId);
    }

    public static UUID getOrgId() {
        return CURRENT_ORG.get();
    }

    public static UUID getRequiredOrgId() {
        UUID orgId = CURRENT_ORG.get();
        if (orgId == null) {
            throw new IllegalStateException("Organization context is not available for this request");
        }
        return orgId;
    }

    public static void clear() {
        CURRENT_ORG.remove();
    }
}
