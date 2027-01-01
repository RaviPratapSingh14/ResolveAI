package com.resolveai.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.resolveai.organization.entity.Organization;
import com.resolveai.organization.entity.SubscriptionTier;
import com.resolveai.organization.repository.OrganizationRepository;
import com.resolveai.knowledge.entity.KnowledgeDocument;
import com.resolveai.knowledge.repository.KnowledgeDocumentRepository;
import com.resolveai.user.entity.Role;
import com.resolveai.user.entity.User;
import com.resolveai.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;
import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class EndToEndApiIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private OrganizationRepository organizationRepository;

    @Autowired
    private KnowledgeDocumentRepository knowledgeDocumentRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    void fullWorkflowAndCustomerRbacIsolation() throws Exception {
        // 1. Register new Organization + Admin User
        String adminEmail = "admin-" + UUID.randomUUID().toString().substring(0, 8) + "@acme.com";
        MvcResult regResult = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "firstName", "Alex",
                                "lastName", "Rivera",
                                "email", adminEmail,
                                "password", "Password123!",
                                "organizationName", "Acme Corp",
                                "role", "CUSTOMER"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.token").isNotEmpty())
                .andExpect(jsonPath("$.data.user.role").value("ADMIN"))
                .andExpect(jsonPath("$.data.user.organizationName").value("Acme Corp"))
                .andReturn();

        JsonNode regJson = objectMapper.readTree(regResult.getResponse().getContentAsString());
        String adminToken = regJson.path("data").path("token").asText();
        UUID orgId = UUID.fromString(regJson.path("data").path("user").path("organizationId").asText());

        // 2. Login via POST /api/v1/auth/login
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", adminEmail,
                                "password", "Password123!"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.token").isNotEmpty())
                .andExpect(jsonPath("$.data.user.email").value(adminEmail));

        // 3. Create Support Agent via POST /api/v1/users/agents
        String agentEmail = "agent-" + UUID.randomUUID().toString().substring(0, 8) + "@acme.com";
        MvcResult agentResult = mockMvc.perform(post("/api/v1/users/agents")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "firstName", "Elena",
                                "lastName", "Vance",
                                "email", agentEmail,
                                "password", "AgentPass123!",
                                "role", "AGENT",
                                "department", "Infrastructure"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.role").value("AGENT"))
                .andReturn();

        String agentId = objectMapper.readTree(agentResult.getResponse().getContentAsString())
                .path("data").path("id").asText();

        // 4. Verify GET /api/v1/users/agents returns a JSON array (not a Page object)
        mockMvc.perform(get("/api/v1/users/agents")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isArray())
                .andExpect(jsonPath("$.data.length()").value(greaterThanOrEqualTo(2)));

        // 5. Create Customer Ticket on behalf of customer & verify Ticket Number lookup
        String customerEmail = "cust-" + UUID.randomUUID().toString().substring(0, 8) + "@client.io";
        MvcResult ticketResult = mockMvc.perform(post("/api/v1/tickets")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Webhook timeout in production",
                                "description", "Orders are timing out at checkout webhook delivery.",
                                "category", "TECHNICAL",
                                "priority", "URGENT",
                                "customerName", "Sarah Jenkins",
                                "customerEmail", customerEmail
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.ticketNumber").isNotEmpty())
                .andExpect(jsonPath("$.data.priority").value("URGENT"))
                .andReturn();

        JsonNode ticketNode = objectMapper.readTree(ticketResult.getResponse().getContentAsString()).path("data");
        String ticketId = ticketNode.path("id").asText();
        String ticketNumber = ticketNode.path("ticketNumber").asText();

        // 6. Get Ticket by ticketNumber
        mockMvc.perform(get("/api/v1/tickets/" + ticketNumber)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(ticketId));

        // 7. Assign Ticket using assignedAgentId field (matches AssignTicketRequest)
        mockMvc.perform(post("/api/v1/tickets/" + ticketId + "/assign")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "assignedAgentId", agentId
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.assignedAgentId").value(agentId))
                .andExpect(jsonPath("$.data.assignedAgentName").value("Elena Vance"));

        // 8. Send Public Reply & Internal Note (verifying isInternal JSON contract)
        mockMvc.perform(post("/api/v1/tickets/" + ticketId + "/messages")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "body", "Public update: our infra team is investigating.",
                                "isInternal", false
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.isInternal").value(false));

        mockMvc.perform(post("/api/v1/tickets/" + ticketId + "/messages")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "body", "Internal debug note: webhook worker pod OOMKilled.",
                                "isInternal", true
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.isInternal").value(true));

        // 9. Update Ticket Status to RESOLVED
        mockMvc.perform(patch("/api/v1/tickets/" + ticketId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "RESOLVED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("RESOLVED"));

        // 10. Verify Analytics Dashboard, Volume & Categories endpoints work for Staff
        mockMvc.perform(get("/api/v1/analytics/dashboard")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalTickets").value(greaterThanOrEqualTo(1)))
                .andExpect(jsonPath("$.data.resolvedTickets").value(greaterThanOrEqualTo(1)));

        mockMvc.perform(get("/api/v1/analytics/volume?timeframe=30d")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isArray())
                .andExpect(jsonPath("$.data.length()").value(30));

        mockMvc.perform(get("/api/v1/analytics/categories")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isArray());

        // 11. Verify Audit Logs retrieved for Staff
        mockMvc.perform(get("/api/v1/tickets/" + ticketId + "/audit-logs")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isArray())
                .andExpect(jsonPath("$.data.length()").value(greaterThanOrEqualTo(3)));

        // 12. Provision Customer Login & Verify Customer RBAC Isolation
        Organization org = organizationRepository.findById(orgId).orElseThrow();
        User customerUser = userRepository.findByOrganizationIdAndEmail(orgId, customerEmail).orElseThrow();
        customerUser.setPasswordHash(passwordEncoder.encode("CustPass123!"));
        userRepository.save(customerUser);

        MvcResult custLoginRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", customerEmail,
                                "password", "CustPass123!"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String customerToken = objectMapper.readTree(custLoginRes.getResponse().getContentAsString())
                .path("data").path("token").asText();
        assertNotNull(customerToken);

        mockMvc.perform(get("/api/v1/knowledge/documents"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/knowledge/documents")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/knowledge/documents")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/knowledge/ask")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("question", "refund policy?"))))
                .andExpect(status().isForbidden());

        Organization otherOrganization = organizationRepository.save(Organization.builder()
                .name("Other Org")
                .slug("other-" + UUID.randomUUID().toString().substring(0, 8))
                .tier(SubscriptionTier.STARTER)
                .build());
        KnowledgeDocument ownKnowledge = knowledgeDocumentRepository.save(KnowledgeDocument.builder()
                .organizationId(orgId).uploadedByUserId(UUID.fromString(
                        objectMapper.readTree(regResult.getResponse().getContentAsString()).path("data").path("user").path("id").asText()))
                .fileName("own-policy.txt").mediaType("text/plain").sizeBytes(30)
                .status(KnowledgeDocument.ProcessingStatus.READY).chunkCount(1).build());
        KnowledgeDocument otherKnowledge = knowledgeDocumentRepository.save(KnowledgeDocument.builder()
                .organizationId(otherOrganization.getId()).uploadedByUserId(UUID.randomUUID())
                .fileName("private-other-policy.txt").mediaType("text/plain").sizeBytes(30)
                .status(KnowledgeDocument.ProcessingStatus.READY).chunkCount(1).build());
        mockMvc.perform(get("/api/v1/knowledge/documents")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].fileName").value("own-policy.txt"));
        mockMvc.perform(delete("/api/v1/knowledge/documents/" + otherKnowledge.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNotFound());

        // Customer CANNOT access staff-only endpoints
        mockMvc.perform(get("/api/v1/analytics/dashboard").header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/analytics/volume").header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/users").header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/users/agents").header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/users/" + agentId).header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/v1/users/" + agentId)
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("firstName", "Changed"))))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/tickets/" + ticketId + "/audit-logs").header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/v1/tickets/" + ticketId + "/status")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "OPEN"))))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/tickets/" + ticketId + "/assign")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("assignedAgentId", agentId))))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/v1/organizations/current")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Hacked"))))
                .andExpect(status().isForbidden());

        // Customer CAN view their own ticket & messages, and internal notes MUST be filtered out!
        mockMvc.perform(get("/api/v1/tickets/" + ticketNumber)
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/tickets/" + ticketId + "/messages")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[*].isInternal", everyItem(is(false))))
                .andExpect(jsonPath("$.data.length()").value(2)); // initial message + public reply (internal note hidden)

        // Another customer in the same org CANNOT view Sarah's ticket
        User otherCustomer = User.builder()
                .organization(org)
                .email("other-" + UUID.randomUUID().toString().substring(0, 8) + "@client.io")
                .firstName("Other")
                .lastName("User")
                .role(Role.CUSTOMER)
                .passwordHash(passwordEncoder.encode("OtherPass123!"))
                .isActive(true)
                .build();
        userRepository.save(otherCustomer);

        MvcResult otherLoginRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", otherCustomer.getEmail(),
                                "password", "OtherPass123!"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String otherCustomerToken = objectMapper.readTree(otherLoginRes.getResponse().getContentAsString())
                .path("data").path("token").asText();

        mockMvc.perform(get("/api/v1/tickets/" + ticketNumber)
                        .header("Authorization", "Bearer " + otherCustomerToken))
                .andExpect(status().isForbidden());
    }
}
