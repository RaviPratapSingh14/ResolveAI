package com.resolveai.ai.service;

import com.resolveai.ai.dto.TicketAiStructure;
import com.resolveai.ticket.entity.Ticket;
import com.resolveai.ticket.entity.TicketCategory;
import com.resolveai.ticket.entity.TicketPriority;
import org.springframework.stereotype.Service;

import java.util.Locale;

@Service
public class RuleBasedAiFallbackService {

    public static final String FALLBACK_MODEL_NAME = "rule-based-fallback";

    public TicketAiStructure analyzeTicketFallback(Ticket ticket) {
        String combined = ((ticket.getTitle() != null ? ticket.getTitle() : "") + " " +
                (ticket.getDescription() != null ? ticket.getDescription() : "")).toLowerCase(Locale.ROOT);

        TicketCategory category = classifyCategory(combined, ticket.getCategory());
        String sentiment = detectSentiment(combined);
        PriorityDecision priorityDecision = recommendPriority(combined, category);
        String summary = buildSummary(ticket);
        String suggestedReply = buildSuggestedReply(ticket, category, "PROFESSIONAL");

        return new TicketAiStructure(
                summary,
                sentiment,
                priorityDecision.priority().name(),
                priorityDecision.rationale(),
                category.name(),
                suggestedReply
        );
    }

    public String suggestReplyFallback(Ticket ticket, String tone) {
        return buildSuggestedReply(ticket, ticket.getCategory(), tone);
    }

    public String chatFallback(String userMessage, boolean isStaff, String ticketSummaryContext, String reason) {
        StringBuilder sb = new StringBuilder();
        sb.append("I am currently responding in offline fallback mode (").append(reason).append("). ");
        if (ticketSummaryContext != null && !ticketSummaryContext.isBlank()) {
            sb.append("Based on the selected ticket context:\n\n").append(ticketSummaryContext).append("\n\n");
        }
        if (isStaff) {
            sb.append("Recommended next steps:\n")
                    .append("1. Verify current ticket priority and SLA urgency.\n")
                    .append("2. Review the latest customer message in the conversation thread.\n")
                    .append("3. Draft and manually approve your customer reply before sending.");
        } else {
            sb.append("You can review your ticket status and latest replies on the Tickets page, ")
                    .append("or add a follow-up message directly in your ticket thread for our support team.");
        }
        return sb.toString();
    }

    private TicketCategory classifyCategory(String text, TicketCategory fallback) {
        if (containsAny(text, "breach", "unauthorized", "hack", "sso", "oauth", "token", "security", "vulnerability", "2fa")) {
            return TicketCategory.SECURITY;
        }
        if (containsAny(text, "invoice", "billing", "refund", "charge", "payment", "subscription", "credit card", "stripe")) {
            return TicketCategory.BILLING;
        }
        if (containsAny(text, "login", "password", "account", "invite", "role", "permission", "locked out")) {
            return TicketCategory.ACCOUNT;
        }
        if (containsAny(text, "feature", "enhancement", "would love", "roadmap", "request", "dark mode", "export")) {
            return TicketCategory.FEATURE_REQUEST;
        }
        if (containsAny(text, "error", "bug", "crash", "500", "timeout", "webhook", "api", "latency", "down", "outage")) {
            return TicketCategory.TECHNICAL;
        }
        return fallback != null ? fallback : TicketCategory.GENERAL;
    }

    private String detectSentiment(String text) {
        if (containsAny(text, "thank", "great", "love", "awesome", "appreciate", "resolved", "happy")) {
            return "POSITIVE";
        }
        if (containsAny(text, "broken", "outage", "urgent", "unacceptable", "frustrated", "failing", "blocked", "angry", "loss", "down")) {
            return "NEGATIVE";
        }
        return "NEUTRAL";
    }

    private PriorityDecision recommendPriority(String text, TicketCategory category) {
        if (category == TicketCategory.SECURITY || containsAny(text, "production down", "outage", "breach", "urgent", "critical", "all users", "checkout failing")) {
            return new PriorityDecision(
                    TicketPriority.URGENT,
                    "Recommended URGENT because the description mentions critical production/security impact or immediate outage signals."
            );
        }
        if (containsAny(text, "error", "timeout", "blocked", "failing", "payment", "cannot access", "500")) {
            return new PriorityDecision(
                    TicketPriority.HIGH,
                    "Recommended HIGH because the issue blocks a core workflow or reports recurring service errors."
            );
        }
        if (category == TicketCategory.FEATURE_REQUEST || containsAny(text, "suggestion", "would be nice", "minor", "cosmetic")) {
            return new PriorityDecision(
                    TicketPriority.LOW,
                    "Recommended LOW because the ticket appears to be a non-blocking enhancement or minor inquiry."
            );
        }
        return new PriorityDecision(
                TicketPriority.MEDIUM,
                "Recommended MEDIUM based on standard operational impact without severe outage indicators."
        );
    }

    private String buildSummary(Ticket ticket) {
        String desc = ticket.getDescription() != null ? ticket.getDescription().trim() : "";
        String snippet = desc.length() > 180 ? desc.substring(0, 177) + "..." : desc;
        return ticket.getTitle() + (snippet.isEmpty() ? "" : " — " + snippet);
    }

    private String buildSuggestedReply(Ticket ticket, TicketCategory category, String tone) {
        String customerFirst = "there";
        if (ticket.getCustomer() != null && ticket.getCustomer().getFirstName() != null && !ticket.getCustomer().getFirstName().isBlank()) {
            customerFirst = ticket.getCustomer().getFirstName();
        }
        String empathy = "EMPATHETIC".equalsIgnoreCase(tone)
                ? "I completely understand how disruptive this issue has been for your team, and I appreciate your patience. "
                : "CONCISE".equalsIgnoreCase(tone)
                ? ""
                : "Thank you for reaching out to ResolveAI support. ";

        String action = switch (category != null ? category : TicketCategory.GENERAL) {
            case SECURITY -> "Our security and infrastructure specialists are reviewing your report as a top priority.";
            case BILLING -> "Our billing team is reviewing your account transactions and invoice records right away.";
            case TECHNICAL -> "Our engineering support team is investigating the logs and error details you shared.";
            case ACCOUNT -> "We are checking your workspace account configuration and access permissions now.";
            case FEATURE_REQUEST -> "We have logged your product feedback with our product team for review.";
            case GENERAL -> "We are reviewing your request and will share a detailed update shortly.";
        };

        return "Hi " + customerFirst + ",\n\n"
                + empathy
                + "Regarding ticket " + ticket.getTicketNumber() + " (\"" + ticket.getTitle() + "\"): "
                + action + "\n\n"
                + "Could you please confirm any recent configuration changes or timestamps if available? "
                + "We will follow up with an update as soon as our verification is complete.\n\n"
                + "Best regards,\nSupport Team";
    }

    private boolean containsAny(String haystack, String... needles) {
        for (String needle : needles) {
            if (haystack.contains(needle)) {
                return true;
            }
        }
        return false;
    }

    private record PriorityDecision(TicketPriority priority, String rationale) {}
}
