package com.resolveai.user.service;

import com.resolveai.audit.service.AuditLogService;
import com.resolveai.common.exception.BadRequestException;
import com.resolveai.common.exception.ResourceNotFoundException;
import com.resolveai.common.security.UserPrincipal;
import com.resolveai.organization.entity.Organization;
import com.resolveai.organization.repository.OrganizationRepository;
import com.resolveai.user.dto.CreateAgentRequest;
import com.resolveai.user.dto.UpdateUserRequest;
import com.resolveai.user.dto.UserDto;
import com.resolveai.user.entity.Role;
import com.resolveai.user.entity.User;
import com.resolveai.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final OrganizationRepository organizationRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogService auditLogService;

    @Transactional(readOnly = true)
    public Page<UserDto> getUsersByOrg(UUID organizationId, Pageable pageable) {
        return userRepository.findByOrganizationId(organizationId, pageable)
                .map(UserDto::from);
    }

    @Transactional(readOnly = true)
    public List<UserDto> getAgentsByOrg(UUID organizationId) {
        List<User> agents = userRepository.findByOrganizationIdAndRole(organizationId, Role.AGENT);
        List<User> admins = userRepository.findByOrganizationIdAndRole(organizationId, Role.ADMIN);
        agents.addAll(admins);
        return agents.stream().map(UserDto::from).toList();
    }

    @Transactional(readOnly = true)
    public UserDto getUserById(UUID organizationId, UUID userId) {
        User user = userRepository.findById(userId)
                .filter(u -> u.getOrganization().getId().equals(organizationId))
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        return UserDto.from(user);
    }

    @Transactional
    public UserDto createAgent(UUID organizationId, CreateAgentRequest request, UserPrincipal principal) {
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new BadRequestException("An account with this email already exists: " + request.getEmail());
        }

        Organization org = organizationRepository.findById(organizationId)
                .orElseThrow(() -> new ResourceNotFoundException("Organization", "id", organizationId));

        Role role = request.getRole() != null ? request.getRole() : Role.AGENT;

        User user = User.builder()
                .organization(org)
                .email(request.getEmail().toLowerCase(Locale.ROOT).trim())
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .firstName(request.getFirstName().trim())
                .lastName(request.getLastName().trim())
                .role(role)
                .department(request.getDepartment())
                .isActive(true)
                .build();
        user = userRepository.save(user);

        auditLogService.logAction(
                organizationId,
                principal.getId(),
                principal.getFullName(),
                "USER",
                user.getId().toString(),
                "AGENT_CREATED",
                "Created new " + role.name() + " account for " + user.getFullName()
        );

        return UserDto.from(user);
    }

    @Transactional
    public UserDto updateUser(UUID organizationId, UUID userId, UpdateUserRequest request, UserPrincipal principal) {
        User user = userRepository.findById(userId)
                .filter(u -> u.getOrganization().getId().equals(organizationId))
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        if (request.getFirstName() != null && !request.getFirstName().isBlank()) {
            user.setFirstName(request.getFirstName().trim());
        }
        if (request.getLastName() != null && !request.getLastName().isBlank()) {
            user.setLastName(request.getLastName().trim());
        }
        if (request.getDepartment() != null) {
            user.setDepartment(request.getDepartment());
        }
        if (request.getAvatarUrl() != null) {
            user.setAvatarUrl(request.getAvatarUrl());
        }
        if (request.getRole() != null && principal.getRole() == Role.ADMIN) {
            user.setRole(request.getRole());
        }
        if (request.getActive() != null && principal.getRole() == Role.ADMIN) {
            user.setActive(request.getActive());
        }

        user = userRepository.save(user);

        auditLogService.logAction(
                organizationId,
                principal.getId(),
                principal.getFullName(),
                "USER",
                user.getId().toString(),
                "UPDATED",
                "Updated user account profile"
        );

        return UserDto.from(user);
    }
}
