package com.resolveai.analytics.dto;

public record CategoryDistributionDto(
    String category,
    long count,
    double percentage,
    String color
) {}
