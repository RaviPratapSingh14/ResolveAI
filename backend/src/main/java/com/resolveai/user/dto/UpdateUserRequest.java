package com.resolveai.user.dto;

import com.resolveai.user.entity.Role;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateUserRequest {
    private String firstName;
    private String lastName;
    private String department;
    private String avatarUrl;
    private Role role;
    private Boolean active;
}
