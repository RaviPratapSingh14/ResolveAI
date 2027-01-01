package com.resolveai.config;

import com.resolveai.common.security.UserPrincipal;
import com.resolveai.user.entity.Role;
import org.junit.jupiter.api.Test;

import java.util.UUID;
import java.util.Date;
import java.nio.charset.StandardCharsets;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import static org.junit.jupiter.api.Assertions.*;

class JwtTokenProviderTest {

    @Test
    void refusesMissingOrWeakSigningKeys() {
        assertThrows(IllegalStateException.class, () -> new JwtTokenProvider("", 86_400_000));
        assertThrows(IllegalStateException.class, () -> new JwtTokenProvider("short", 86_400_000));
    }

    @Test
    void signsAndValidatesTokenWithOrganizationClaims() {
        JwtTokenProvider provider = new JwtTokenProvider("test-signing-key-at-least-32-bytes-long", 86_400_000);
        UUID userId = UUID.randomUUID();
        UUID organizationId = UUID.randomUUID();
        UserPrincipal principal = UserPrincipal.builder()
                .id(userId).organizationId(organizationId).organizationName("Acme")
                .email("agent@example.test").firstName("A").lastName("Agent")
                .role(Role.AGENT).active(true).build();

        String token = provider.generateToken(principal);

        assertTrue(provider.validateToken(token));
        assertEquals(userId, provider.getUserIdFromToken(token));
        assertEquals(organizationId, provider.getOrgIdFromToken(token));
        assertFalse(provider.validateToken(token + "tampered"));
    }

    @Test
    void rejectsUnreasonableTokenLifetime() {
        assertThrows(IllegalStateException.class, () -> new JwtTokenProvider("test-signing-key-at-least-32-bytes-long", 100));
    }

    @Test
    void rejectsExpiredTokens() {
        String secret = "test-signing-key-at-least-32-bytes-long";
        var key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        Date expiredAt = new Date(System.currentTimeMillis() - 60_000);
        String expiredToken = Jwts.builder().subject("agent@example.test")
                .issuedAt(new Date(expiredAt.getTime() - 60_000)).expiration(expiredAt).signWith(key).compact();
        JwtTokenProvider provider = new JwtTokenProvider(secret, 86_400_000);

        assertFalse(provider.validateToken(expiredToken));
    }
}
