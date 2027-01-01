package com.resolveai.ticket.repository;

import com.resolveai.ticket.dto.TicketFilterCriteria;
import com.resolveai.ticket.entity.Ticket;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

public class TicketSpecification {

    public static Specification<Ticket> withFilter(UUID organizationId, TicketFilterCriteria criteria) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            // 1. Mandatory tenant isolation filter
            predicates.add(cb.equal(root.get("organizationId"), organizationId));

            if (criteria != null) {
                // 2. Free-text search filter
                if (criteria.getSearch() != null && !criteria.getSearch().isBlank()) {
                    String searchPattern = "%" + criteria.getSearch().trim().toLowerCase() + "%";
                    Predicate titleMatch = cb.like(cb.lower(root.get("title")), searchPattern);
                    Predicate numberMatch = cb.like(cb.lower(root.get("ticketNumber")), searchPattern);
                    predicates.add(cb.or(titleMatch, numberMatch));
                }

                // 3. Status filter
                if (criteria.getStatus() != null) {
                    predicates.add(cb.equal(root.get("status"), criteria.getStatus()));
                }

                // 4. Priority filter
                if (criteria.getPriority() != null) {
                    predicates.add(cb.equal(root.get("priority"), criteria.getPriority()));
                }

                // 5. Category filter
                if (criteria.getCategory() != null) {
                    predicates.add(cb.equal(root.get("category"), criteria.getCategory()));
                }

                // 6. Assigned agent filter
                if (criteria.getAssignedAgentId() != null) {
                    predicates.add(cb.equal(root.get("assignedAgent").get("id"), criteria.getAssignedAgentId()));
                }

                // 7. Customer filter
                if (criteria.getCustomerId() != null) {
                    predicates.add(cb.equal(root.get("customer").get("id"), criteria.getCustomerId()));
                }
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
