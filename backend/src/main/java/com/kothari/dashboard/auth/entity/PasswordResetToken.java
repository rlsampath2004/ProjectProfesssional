package com.kothari.dashboard.auth.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.kothari.dashboard.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.SQLRestriction;

import java.time.Instant;

/**
 * Ephemeral Password Reset Token Entity.
 * Cryptographically random 256-bit token is hashed with SHA-256 before storage
 * to protect against credential compromise if the database is exposed.
 * Strictly expires in 15 minutes and is single-use.
 */
@Entity
@Table(
    name = "password_reset_tokens",
    indexes = {
        @Index(name = "idx_pwd_reset_token_hash", columnList = "token_hash", unique = true),
        @Index(name = "idx_pwd_reset_user_id", columnList = "user_id")
    }
)
@SQLRestriction("is_deleted = false")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PasswordResetToken extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @JsonIgnore
    @Column(name = "token_hash", nullable = false, unique = true, length = 128)
    private String tokenHash;

    @Column(name = "expiry_date", nullable = false)
    private Instant expiryDate;

    @Column(name = "is_used", nullable = false)
    @Builder.Default
    private boolean used = false;

    @Column(name = "used_at")
    private Instant usedAt;

    @Column(name = "ip_address", length = 50)
    private String ipAddress;

    @Column(name = "user_agent", length = 255)
    private String userAgent;

    public boolean isExpired() {
        return expiryDate.isBefore(Instant.now());
    }
}

