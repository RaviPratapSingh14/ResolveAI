package com.resolveai.auth.controller;

import com.resolveai.auth.dto.AuthResponse;
import com.resolveai.auth.dto.LoginRequest;
import com.resolveai.auth.dto.RegisterRequest;
import com.resolveai.auth.service.AuthService;
import com.resolveai.common.dto.ApiResponse;
import com.resolveai.common.security.SecurityUtils;
import com.resolveai.common.security.UserPrincipal;
import com.resolveai.user.dto.UserDto;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
@Tag(name = "Authentication", description = "Endpoints for user registration, login, and session authentication")
public class AuthController {

    private final AuthService authService;

    @PostMapping("/register")
    @Operation(summary = "Register user and organization", description = "Creates a new organization workspace and initial administrator account")
    public ResponseEntity<ApiResponse<AuthResponse>> register(@Valid @RequestBody RegisterRequest request) {
        AuthResponse response = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created(response, "Organization and user account created successfully"));
    }

    @PostMapping("/login")
    @Operation(summary = "User login", description = "Authenticates user credentials and issues stateless JWT token")
    public ResponseEntity<ApiResponse<AuthResponse>> login(@Valid @RequestBody LoginRequest request) {
        AuthResponse response = authService.login(request);
        return ResponseEntity.ok(ApiResponse.ok(response, "Login successful"));
    }

    @GetMapping("/me")
    @Operation(summary = "Get current authenticated user", description = "Returns active user profile from security context")
    public ResponseEntity<ApiResponse<UserDto>> getCurrentUser() {
        UserPrincipal principal = SecurityUtils.getCurrentUser();
        UserDto userDto = authService.getCurrentUser(principal.getId());
        return ResponseEntity.ok(ApiResponse.ok(userDto, "Current user profile retrieved"));
    }
}
