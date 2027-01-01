package com.resolveai.user.repository;

import com.resolveai.user.entity.Role;
import com.resolveai.user.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID> {
    @Query("select u from User u join fetch u.organization where u.id = :id")
    Optional<User> findByIdWithOrganization(@Param("id") UUID id);

    Optional<User> findByEmail(String email);
    Optional<User> findByOrganizationIdAndEmail(UUID organizationId, String email);
    boolean existsByEmail(String email);
    boolean existsByOrganizationIdAndEmail(UUID organizationId, String email);
    List<User> findByOrganizationIdAndRole(UUID organizationId, Role role);
    Page<User> findByOrganizationId(UUID organizationId, Pageable pageable);
}
