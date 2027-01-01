package com.resolveai.analytics.service;

import com.resolveai.analytics.dto.CategoryDistributionDto;
import com.resolveai.analytics.dto.DashboardStatsDto;
import com.resolveai.analytics.dto.VolumeTrendDto;
import com.resolveai.common.context.OrgContextHolder;
import com.resolveai.ticket.entity.TicketCategory;
import com.resolveai.ticket.entity.TicketPriority;
import com.resolveai.ticket.entity.TicketStatus;
import com.resolveai.ticket.repository.TicketRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.TextStyle;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AnalyticsService {

    private final TicketRepository ticketRepository;

    private static final Map<String, String> CATEGORY_COLORS = Map.of(
        "TECHNICAL", "#8B5CF6",
        "BILLING", "#3B82F6",
        "ACCOUNT", "#10B981",
        "FEATURE_REQUEST", "#F59E0B",
        "SECURITY", "#EF4444",
        "GENERAL", "#64748B"
    );

    public DashboardStatsDto getDashboardStats() {
        UUID orgId = OrgContextHolder.getRequiredOrgId();

        long total = ticketRepository.countByOrganizationId(orgId);
        long open = ticketRepository.countByOrganizationIdAndStatus(orgId, TicketStatus.OPEN);
        long inProgress = ticketRepository.countByOrganizationIdAndStatus(orgId, TicketStatus.IN_PROGRESS);
        long waiting = ticketRepository.countByOrganizationIdAndStatus(orgId, TicketStatus.WAITING_FOR_CUSTOMER);
        long resolved = ticketRepository.countByOrganizationIdAndStatus(orgId, TicketStatus.RESOLVED);
        long closed = ticketRepository.countByOrganizationIdAndStatus(orgId, TicketStatus.CLOSED);

        long urgent = ticketRepository.countByOrganizationIdAndPriority(orgId, TicketPriority.URGENT)
                    + ticketRepository.countByOrganizationIdAndPriority(orgId, TicketPriority.HIGH);

        long pending = inProgress + waiting;
        long totalResolved = resolved + closed;

        String avgTime = computeAvgResolutionTime(orgId);
        // No survey or AI-auto-resolution events are collected by the current application.
        // Keep the legacy response fields truthful instead of returning invented metrics.
        Double csat = null;
        int aiResolvedPercent = 0;

        return new DashboardStatsDto(
            total,
            open,
            pending,
            totalResolved,
            urgent,
            avgTime,
            csat,
            aiResolvedPercent
        );
    }

    private String computeAvgResolutionTime(UUID orgId) {
        var resolvedTickets = ticketRepository.findByOrganizationIdAndResolvedAtIsNotNull(orgId);
        if (resolvedTickets.isEmpty()) {
            return "—";
        }
        long totalMinutes = 0;
        int validCount = 0;
        for (var ticket : resolvedTickets) {
            if (ticket.getCreatedAt() != null && ticket.getResolvedAt() != null) {
                long mins = Math.max(1, Duration.between(ticket.getCreatedAt(), ticket.getResolvedAt()).toMinutes());
                totalMinutes += mins;
                validCount++;
            }
        }
        if (validCount == 0) {
            return "—";
        }
        long avgMinutes = totalMinutes / validCount;
        if (avgMinutes < 60) {
            return avgMinutes + " min";
        }
        double avgHours = Math.round((avgMinutes / 60.0) * 10.0) / 10.0;
        return avgHours + " hrs";
    }

    public List<VolumeTrendDto> getVolumeTrends(String timeframe) {
        int daysCount = "30d".equalsIgnoreCase(timeframe) ? 30 : 7;
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        LocalDate startDate = today.minusDays(daysCount - 1L);
        Instant since = startDate.atStartOfDay(ZoneOffset.UTC).toInstant();

        UUID orgId = OrgContextHolder.getRequiredOrgId();
        var createdTickets = ticketRepository.findByOrganizationIdAndCreatedAtGreaterThanEqual(orgId, since);
        var resolvedTickets = ticketRepository.findByOrganizationIdAndResolvedAtGreaterThanEqual(orgId, since);

        Map<LocalDate, Long> incomingByDay = new HashMap<>();
        for (var t : createdTickets) {
            if (t.getCreatedAt() != null) {
                LocalDate d = t.getCreatedAt().atZone(ZoneOffset.UTC).toLocalDate();
                incomingByDay.merge(d, 1L, Long::sum);
            }
        }

        Map<LocalDate, Long> resolvedByDay = new HashMap<>();
        for (var t : resolvedTickets) {
            if (t.getResolvedAt() != null) {
                LocalDate d = t.getResolvedAt().atZone(ZoneOffset.UTC).toLocalDate();
                resolvedByDay.merge(d, 1L, Long::sum);
            }
        }

        List<VolumeTrendDto> trends = new ArrayList<>();
        for (int i = daysCount - 1; i >= 0; i--) {
            LocalDate day = today.minusDays(i);
            String dayName = day.getDayOfWeek().getDisplayName(TextStyle.SHORT, Locale.ENGLISH);
            String dateLabel = day.getMonth().getDisplayName(TextStyle.SHORT, Locale.ENGLISH) + " " + day.getDayOfMonth();
            long incoming = incomingByDay.getOrDefault(day, 0L);
            long resolved = resolvedByDay.getOrDefault(day, 0L);
            trends.add(new VolumeTrendDto(dateLabel, dayName, incoming, resolved));
        }

        return trends;
    }

    public List<CategoryDistributionDto> getCategoryDistribution() {
        UUID orgId = OrgContextHolder.getRequiredOrgId();
        List<Object[]> rows = ticketRepository.countByCategoryGrouped(orgId);

        long total = 0;
        Map<String, Long> counts = new LinkedHashMap<>();
        for (Object[] row : rows) {
            TicketCategory cat = (TicketCategory) row[0];
            Long count = (Long) row[1];
            counts.put(cat.name(), count);
            total += count;
        }

        List<CategoryDistributionDto> distribution = new ArrayList<>();
        if (total == 0) {
            // Default breakdown placeholder when org has no tickets yet
            distribution.add(new CategoryDistributionDto("TECHNICAL", 0, 0.0, CATEGORY_COLORS.get("TECHNICAL")));
            distribution.add(new CategoryDistributionDto("BILLING", 0, 0.0, CATEGORY_COLORS.get("BILLING")));
            distribution.add(new CategoryDistributionDto("ACCOUNT", 0, 0.0, CATEGORY_COLORS.get("ACCOUNT")));
            return distribution;
        }

        for (Map.Entry<String, Long> entry : counts.entrySet()) {
            double pct = Math.round(((double) entry.getValue() / total) * 1000.0) / 10.0;
            String color = CATEGORY_COLORS.getOrDefault(entry.getKey(), "#8B5CF6");
            distribution.add(new CategoryDistributionDto(entry.getKey(), entry.getValue(), pct, color));
        }

        return distribution;
    }
}
