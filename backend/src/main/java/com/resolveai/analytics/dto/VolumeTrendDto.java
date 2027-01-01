package com.resolveai.analytics.dto;

public record VolumeTrendDto(
    String date,
    String day,
    long incoming,
    long resolved
) {}
