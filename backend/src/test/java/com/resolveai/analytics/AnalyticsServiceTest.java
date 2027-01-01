package com.resolveai.analytics;

import com.resolveai.analytics.service.AnalyticsService;
import com.resolveai.common.context.OrgContextHolder;
import com.resolveai.ticket.repository.TicketRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AnalyticsServiceTest {
    private final TicketRepository ticketRepository = mock(TicketRepository.class);
    private final AnalyticsService service = new AnalyticsService(ticketRepository);

    @AfterEach
    void clearTenantContext() {
        OrgContextHolder.clear();
    }

    @Test
    void doesNotInventSatisfactionOrAiAutoResolutionMetrics() {
        UUID organizationId = UUID.randomUUID();
        OrgContextHolder.setOrgId(organizationId);
        when(ticketRepository.findByOrganizationIdAndResolvedAtIsNotNull(organizationId)).thenReturn(List.of());

        var stats = service.getDashboardStats();

        assertNull(stats.csatScore());
        assertEquals(0, stats.aiAutoResolvedPercent());
    }
}
