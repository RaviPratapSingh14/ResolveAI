package com.resolveai.common.controller;

import com.resolveai.common.dto.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "System Health", description = "Endpoints for service health verification and uptime telemetry")
public class HealthController {

    @GetMapping("/ping")
    @Operation(summary = "Ping service", description = "Returns instant pong acknowledgment")
    public ResponseEntity<ApiResponse<String>> ping() {
        return ResponseEntity.ok(ApiResponse.ok("pong", "ResolveAI Service is responsive"));
    }

    @GetMapping("/health")
    @Operation(summary = "Service health check", description = "Returns system status, service name, and version")
    public ResponseEntity<ApiResponse<Map<String, Object>>> health() {
        Map<String, Object> status = Map.of(
                "status", "UP",
                "service", "resolveai-backend",
                "version", "1.0.0-SNAPSHOT",
                "environment", "active"
        );
        return ResponseEntity.ok(ApiResponse.ok(status, "System healthy"));
    }
}
