package com.resolveai.analytics.controller;

import com.resolveai.analytics.dto.CategoryDistributionDto;
import com.resolveai.analytics.dto.DashboardStatsDto;
import com.resolveai.analytics.dto.VolumeTrendDto;
import com.resolveai.analytics.service.AnalyticsService;
import com.resolveai.common.dto.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/analytics")
@RequiredArgsConstructor
@Tag(name = "Analytics & Dashboard", description = "Endpoints for KPI metrics, volume trends, and category distribution")
@SecurityRequirement(name = "bearerAuth")
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    @GetMapping("/dashboard")
    @PreAuthorize("hasAnyRole('ADMIN', 'AGENT')")
    @Operation(summary = "Get dashboard KPI statistics for current organization")
    public ResponseEntity<ApiResponse<DashboardStatsDto>> getDashboardStats() {
        return ResponseEntity.ok(ApiResponse.ok(analyticsService.getDashboardStats()));
    }

    @GetMapping("/volume")
    @PreAuthorize("hasAnyRole('ADMIN', 'AGENT')")
    @Operation(summary = "Get ticket volume trend data for charts")
    public ResponseEntity<ApiResponse<List<VolumeTrendDto>>> getVolumeTrends(
            @RequestParam(defaultValue = "7d") String timeframe) {
        return ResponseEntity.ok(ApiResponse.ok(analyticsService.getVolumeTrends(timeframe)));
    }

    @GetMapping("/categories")
    @PreAuthorize("hasAnyRole('ADMIN', 'AGENT')")
    @Operation(summary = "Get ticket category distribution breakdown")
    public ResponseEntity<ApiResponse<List<CategoryDistributionDto>>> getCategoryDistribution() {
        return ResponseEntity.ok(ApiResponse.ok(analyticsService.getCategoryDistribution()));
    }
}
