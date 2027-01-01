package com.resolveai.auth;

import com.resolveai.audit.service.AuditLogService;
import com.resolveai.auth.dto.AuthResponse;
import com.resolveai.auth.dto.LoginRequest;
import com.resolveai.auth.dto.RegisterRequest;
import com.resolveai.auth.service.AuthService;
import com.resolveai.common.exception.BadRequestException;
import com.resolveai.config.JwtTokenProvider;
import com.resolveai.organization.entity.Organization;
import com.resolveai.organization.entity.SubscriptionTier;
import com.resolveai.organization.repository.OrganizationRepository;
import com.resolveai.user.entity.Role;
import com.resolveai.user.entity.User;
import com.resolveai.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;
import org.mockito.ArgumentCaptor;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private OrganizationRepository organizationRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtTokenProvider tokenProvider;

    @Mock
    private AuditLogService auditLogService;

    @InjectMocks
    private AuthService authService;

    private Organization testOrg;
    private User testUser;

    @BeforeEach
    void setUp() {
        testOrg = Organization.builder()
                .id(UUID.randomUUID())
                .name("Acme Corp")
                .slug("acme-corp")
                .tier(SubscriptionTier.STARTER)
                .build();

        testUser = User.builder()
                .id(UUID.randomUUID())
                .organization(testOrg)
                .email("alex@acme.com")
                .passwordHash("hashedPassword123")
                .firstName("Alex")
                .lastName("Rivera")
                .role(Role.ADMIN)
                .isActive(true)
                .build();
    }

    @Test
    void registerShouldCreateOrganizationAndUserAndReturnToken() {
        RegisterRequest request = RegisterRequest.builder()
                .organizationName("Acme Corp")
                .firstName("Alex")
                .lastName("Rivera")
                .email("alex@acme.com")
                .password("Password123!")
                .build();

        when(userRepository.existsByEmail("alex@acme.com")).thenReturn(false);
        when(organizationRepository.existsBySlug("acme-corp")).thenReturn(false);
        when(organizationRepository.save(any(Organization.class))).thenReturn(testOrg);
        when(passwordEncoder.encode("Password123!")).thenReturn("hashedPassword123");
        when(userRepository.save(any(User.class))).thenReturn(testUser);
        when(tokenProvider.generateToken(any())).thenReturn("mock.jwt.token");
        when(tokenProvider.getExpirationMs()).thenReturn(86400000L);

        AuthResponse response = authService.register(request);

        assertNotNull(response);
        assertEquals("mock.jwt.token", response.getToken());
        assertEquals("alex@acme.com", response.getUser().getEmail());
        assertEquals(Role.ADMIN, response.getUser().getRole());
        verify(organizationRepository).save(any(Organization.class));
        verify(userRepository).save(any(User.class));
        verify(auditLogService).logAction(any(), any(), any(), anyString(), anyString(), anyString(), anyString());
    }

    @Test
    void registerAlwaysCreatesAnAdminEvenIfCallerSuppliesAnotherRole() {
        RegisterRequest request = RegisterRequest.builder()
                .organizationName("Acme Corp")
                .firstName("Alex")
                .lastName("Rivera")
                .email("alex@acme.com")
                .password("Password123!")
                .role(Role.CUSTOMER)
                .build();
        when(userRepository.existsByEmail("alex@acme.com")).thenReturn(false);
        when(organizationRepository.existsBySlug("acme-corp")).thenReturn(false);
        when(organizationRepository.save(any(Organization.class))).thenReturn(testOrg);
        when(passwordEncoder.encode("Password123!")).thenReturn("hashedPassword123");
        when(userRepository.save(any(User.class))).thenReturn(testUser);
        when(tokenProvider.generateToken(any())).thenReturn("mock.jwt.token");
        when(tokenProvider.getExpirationMs()).thenReturn(86400000L);

        authService.register(request);

        ArgumentCaptor<User> savedUser = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(savedUser.capture());
        assertEquals(Role.ADMIN, savedUser.getValue().getRole());
    }

    @Test
    void registerShouldThrowWhenEmailAlreadyExists() {
        RegisterRequest request = RegisterRequest.builder()
                .organizationName("Acme Corp")
                .firstName("Alex")
                .lastName("Rivera")
                .email("existing@acme.com")
                .password("Password123!")
                .build();

        when(userRepository.existsByEmail("existing@acme.com")).thenReturn(true);

        assertThrows(BadRequestException.class, () -> authService.register(request));
        verify(organizationRepository, never()).save(any());
        verify(userRepository, never()).save(any());
    }

    @Test
    void loginShouldSucceedWithValidCredentials() {
        LoginRequest request = LoginRequest.builder()
                .email("alex@acme.com")
                .password("Password123!")
                .build();

        when(userRepository.findByEmail("alex@acme.com")).thenReturn(Optional.of(testUser));
        when(passwordEncoder.matches("Password123!", "hashedPassword123")).thenReturn(true);
        when(tokenProvider.generateToken(any())).thenReturn("mock.jwt.token");
        when(tokenProvider.getExpirationMs()).thenReturn(86400000L);

        AuthResponse response = authService.login(request);

        assertNotNull(response);
        assertEquals("mock.jwt.token", response.getToken());
        assertEquals("Alex Rivera", response.getUser().getFullName());
    }

    @Test
    void loginShouldThrowWhenPasswordIsIncorrect() {
        LoginRequest request = LoginRequest.builder()
                .email("alex@acme.com")
                .password("WrongPassword!")
                .build();

        when(userRepository.findByEmail("alex@acme.com")).thenReturn(Optional.of(testUser));
        when(passwordEncoder.matches("WrongPassword!", "hashedPassword123")).thenReturn(false);

        assertThrows(BadCredentialsException.class, () -> authService.login(request));
    }
}
