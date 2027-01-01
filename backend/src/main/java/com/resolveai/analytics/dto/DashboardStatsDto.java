package com.resolveai.analytics.dto;

public record DashboardStatsDto(
    long totalTickets,
    long openTickets,
    long pendingTickets,
    long resolvedTickets,
    long urgentTickets,
    String avgResolutionTime,
    Double csatScore,
    int aiAutoResolvedPercent
) {}
