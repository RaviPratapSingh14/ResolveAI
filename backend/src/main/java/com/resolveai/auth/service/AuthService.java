package com.resolveai.auth.service;

import com.resolveai.audit.service.AuditLogService;
import com.resolveai.auth.dto.AuthResponse;
import com.resolveai.auth.dto.LoginRequest;
import com.resolveai.auth.dto.RegisterRequest;
import com.resolveai.common.exception.BadRequestException;
import com.resolveai.common.exception.ResourceNotFoundException;
import com.resolveai.common.security.UserPrincipal;
import com.resolveai.config.JwtTokenProvider;
import com.resolveai.organization.entity.Organization;
import com.resolveai.organization.entity.SubscriptionTier;
import com.resolveai.organization.repository.OrganizationRepository;
import com.resolveai.user.dto.UserDto;
import com.resolveai.user.entity.Role;
import com.resolveai.user.entity.User;
import com.resolveai.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final OrganizationRepository organizationRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider tokenProvider;
    private final AuditLogService auditLogService;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new BadRequestException("An account with this email already exists: " + request.getEmail());
        }

        // Generate organization slug
        String baseSlug = request.getOrganizationName()
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]", "-")
                .replaceAll("-+", "-")
                .replaceAll("^-|-$", "");
        if (baseSlug.isBlank()) {
            baseSlug = "org";
        }

        String slug = baseSlug;
        int counter = 1;
        while (organizationRepository.existsBySlug(slug)) {
            slug = baseSlug + "-" + counter++;
        }

        Organization organization = Organization.builder()
                .name(request.getOrganizationName())
                .slug(slug)
                .tier(SubscriptionTier.STARTER)
                .build();
        organization = organizationRepository.save(organization);

        User user = User.builder()
                .organization(organization)
                .email(request.getEmail().toLowerCase(Locale.ROOT).trim())
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .firstName(request.getFirstName().trim())
                .lastName(request.getLastName().trim())
                // Public registration creates the initial organization owner. Never accept a role
                // supplied by an unauthenticated caller.
                .role(Role.ADMIN)
                .isActive(true)
                .build();
        user = userRepository.save(user);

        UserPrincipal principal = UserPrincipal.create(user);
        String token = tokenProvider.generateToken(principal);

        auditLogService.logAction(
                organization.getId(),
                user.getId(),
                user.getFullName(),
                "USER",
                user.getId().toString(),
                "REGISTERED",
                "User registered and initialized organization " + organization.getName()
        );

        return AuthResponse.builder()
                .token(token)
                .tokenType("Bearer")
                .expiresIn(tokenProvider.getExpirationMs() / 1000)
                .user(UserDto.from(user))
                .build();
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        User user = userRepository.findByEmail(request.getEmail().toLowerCase(Locale.ROOT).trim())
                .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new BadCredentialsException("Invalid email or password");
        }

        if (!user.isActive()) {
            throw new BadCredentialsException("User account is inactive");
        }

        UserPrincipal principal = UserPrincipal.create(user);
        String token = tokenProvider.generateToken(principal);

        auditLogService.logAction(
                user.getOrganization().getId(),
                user.getId(),
                user.getFullName(),
                "USER",
                user.getId().toString(),
                "LOGIN",
                "User signed in successfully"
        );

        return AuthResponse.builder()
                .token(token)
                .tokenType("Bearer")
                .expiresIn(tokenProvider.getExpirationMs() / 1000)
                .user(UserDto.from(user))
                .build();
    }

    @Transactional(readOnly = true)
    public UserDto getCurrentUser(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        return UserDto.from(user);
    }
}
