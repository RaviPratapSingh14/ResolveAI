package com.resolveai.config;

import com.resolveai.common.security.UserPrincipal;
import com.resolveai.organization.entity.Organization;
import com.resolveai.organization.entity.SubscriptionTier;
import com.resolveai.user.entity.Role;
import com.resolveai.user.entity.User;
import com.resolveai.user.repository.UserRepository;
import jakarta.servlet.ServletException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.mock.web.MockFilterChain;

import java.io.IOException;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class JwtAuthenticationFilterTest {
    private final JwtTokenProvider tokenProvider = mock(JwtTokenProvider.class);
    private final UserRepository userRepository = mock(UserRepository.class);
    private final JwtAuthenticationFilter filter = new JwtAuthenticationFilter(tokenProvider, userRepository);

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void authenticatesUsingCurrentAccountRoleAndOrganization() throws ServletException, IOException {
        UUID userId = UUID.randomUUID();
        Organization org = Organization.builder().id(UUID.randomUUID()).name("Current Org")
                .slug("current-org").tier(SubscriptionTier.STARTER).build();
        User account = User.builder().id(userId).organization(org).email("agent@example.test")
                .firstName("Current").lastName("Agent").role(Role.AGENT).isActive(true).build();
        when(tokenProvider.validateToken("valid-token")).thenReturn(true);
        when(tokenProvider.getUserIdFromToken("valid-token")).thenReturn(userId);
        when(userRepository.findByIdWithOrganization(userId)).thenReturn(Optional.of(account));

        filter.doFilter(request(), new MockHttpServletResponse(), new MockFilterChain());

        UserPrincipal principal = (UserPrincipal) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        assertEquals(Role.AGENT, principal.getRole());
        assertEquals(org.getId(), principal.getOrganizationId());
    }

    @Test
    void refusesTokensForDisabledAccounts() throws ServletException, IOException {
        UUID userId = UUID.randomUUID();
        User account = User.builder().id(userId).organization(Organization.builder().id(UUID.randomUUID()).build())
                .email("disabled@example.test").firstName("Disabled").lastName("User")
                .role(Role.ADMIN).isActive(false).build();
        when(tokenProvider.validateToken("valid-token")).thenReturn(true);
        when(tokenProvider.getUserIdFromToken("valid-token")).thenReturn(userId);
        when(userRepository.findByIdWithOrganization(userId)).thenReturn(Optional.of(account));

        filter.doFilter(request(), new MockHttpServletResponse(), new MockFilterChain());

        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }

    private MockHttpServletRequest request() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer valid-token");
        return request;
    }
}
