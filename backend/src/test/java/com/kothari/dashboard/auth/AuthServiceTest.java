package com.kothari.dashboard.auth;

import com.kothari.dashboard.auth.dto.LoginRequest;
import com.kothari.dashboard.auth.dto.LoginResponse;
import com.kothari.dashboard.auth.dto.MfaVerifyRequest;
import com.kothari.dashboard.auth.entity.Role;
import com.kothari.dashboard.auth.entity.User;
import com.kothari.dashboard.auth.repository.MfaRecoveryCodeRepository;
import com.kothari.dashboard.auth.repository.PasswordResetTokenRepository;
import com.kothari.dashboard.auth.repository.RefreshTokenRepository;
import com.kothari.dashboard.auth.repository.UserRepository;
import com.kothari.dashboard.auth.service.MfaService;
import com.kothari.dashboard.auth.service.TokenService;
import com.kothari.dashboard.auth.service.impl.AuthServiceImpl;
import com.kothari.dashboard.security.service.SecurityEventService;
import io.jsonwebtoken.Claims;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.util.Pair;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("Authentication & Authorization Service Tests")
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private RefreshTokenRepository refreshTokenRepository;

    @Mock
    private PasswordResetTokenRepository passwordResetTokenRepository;

    @Mock
    private MfaRecoveryCodeRepository mfaRecoveryCodeRepository;

    @Mock
    private TokenService tokenService;

    @Mock
    private MfaService mfaService;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private SecurityEventService securityEventService;

    @InjectMocks
    private AuthServiceImpl authService;

    private User ownerUser;

    @BeforeEach
    void setUp() {
        ownerUser = User.builder()
                .username("admin")
                .email("admin@kothari.com")
                .passwordHash("$argon2id$hashedPassword")
                .role(Role.ROLE_OWNER)
                .mfaEnabled(false)
                .failedLoginAttempts(0)
                .tokenVersion(1)
                .build();
        ownerUser.setId(UUID.randomUUID());
    }

    @Test
    @DisplayName("Should login successfully without MFA when MFA is disabled")
    void shouldLoginSuccessfullyWithoutMfa() {
        when(userRepository.findByUsername("admin")).thenReturn(Optional.of(ownerUser));
        when(passwordEncoder.matches("ValidPassword@2026", ownerUser.getPasswordHash())).thenReturn(true);
        when(tokenService.generateAccessToken(any(User.class))).thenReturn("jwt-access-token-123");
        when(tokenService.generateSecureRefreshToken()).thenReturn("raw-refresh-token-456");
        when(tokenService.hashToken(anyString())).thenReturn("hashed-refresh-token-789");

        LoginRequest request = LoginRequest.builder()
                .username("admin")
                .password("ValidPassword@2026")
                .build();

        Pair<LoginResponse, String> result = authService.login(request, "127.0.0.1", "Mozilla/5.0");

        assertNotNull(result);
        LoginResponse response = result.getFirst();
        assertFalse(response.isMfaRequired());
        assertEquals("jwt-access-token-123", response.getAccessToken());
        assertEquals("raw-refresh-token-456", result.getSecond());
        assertEquals(0, ownerUser.getFailedLoginAttempts());
        verify(userRepository, atLeastOnce()).save(ownerUser);
    }

    @Test
    @DisplayName("Should require MFA tempToken when user has MFA enabled")
    void shouldRequireMfaWhenEnabled() {
        ownerUser.setMfaEnabled(true);
        when(userRepository.findByUsername("admin")).thenReturn(Optional.of(ownerUser));
        when(passwordEncoder.matches("ValidPassword@2026", ownerUser.getPasswordHash())).thenReturn(true);
        when(tokenService.generateTempMfaToken(ownerUser)).thenReturn("temp-mfa-token-abc");

        LoginRequest request = LoginRequest.builder()
                .username("admin")
                .password("ValidPassword@2026")
                .build();

        Pair<LoginResponse, String> result = authService.login(request, "127.0.0.1", "Mozilla/5.0");

        assertNotNull(result);
        LoginResponse response = result.getFirst();
        assertTrue(response.isMfaRequired());
        assertEquals("temp-mfa-token-abc", response.getTempToken());
        assertNull(response.getAccessToken());
        assertTrue(result.getSecond().isEmpty()); // No refresh token issued until MFA is confirmed
    }

    @Test
    @DisplayName("Should increment failed attempts counter on incorrect password")
    void shouldIncrementFailedAttemptsOnWrongPassword() {
        when(userRepository.findByUsername("admin")).thenReturn(Optional.of(ownerUser));
        when(passwordEncoder.matches("WrongPassword", ownerUser.getPasswordHash())).thenReturn(false);

        LoginRequest request = LoginRequest.builder()
                .username("admin")
                .password("WrongPassword")
                .build();

        BadCredentialsException ex = assertThrows(BadCredentialsException.class, 
                () -> authService.login(request, "127.0.0.1", "Mozilla/5.0"));

        assertEquals("Invalid username or password.", ex.getMessage());
        assertEquals(1, ownerUser.getFailedLoginAttempts());
        verify(userRepository).save(ownerUser);
    }

    @Test
    @DisplayName("Should lock account for 15 minutes after 5 consecutive failed attempts")
    void shouldLockAccountAfter5FailedAttempts() {
        ownerUser.setFailedLoginAttempts(4); // 5th attempt is next
        when(userRepository.findByUsername("admin")).thenReturn(Optional.of(ownerUser));
        when(passwordEncoder.matches("WrongPassword", ownerUser.getPasswordHash())).thenReturn(false);

        LoginRequest request = LoginRequest.builder()
                .username("admin")
                .password("WrongPassword")
                .build();

        assertThrows(BadCredentialsException.class, () -> authService.login(request, "127.0.0.1", "Mozilla/5.0"));

        assertEquals(5, ownerUser.getFailedLoginAttempts());
        assertNotNull(ownerUser.getLockoutUntil());
        assertTrue(ownerUser.isAccountLocked());
    }

    @Test
    @DisplayName("Should reject login if account is currently locked out")
    void shouldRejectLoginWhenAccountIsLocked() {
        ownerUser.setLockoutUntil(LocalDateTime.now().plusMinutes(10));
        when(userRepository.findByUsername("admin")).thenReturn(Optional.of(ownerUser));

        LoginRequest request = LoginRequest.builder()
                .username("admin")
                .password("CorrectPassword")
                .build();

        BadCredentialsException ex = assertThrows(BadCredentialsException.class, 
                () -> authService.login(request, "127.0.0.1", "Mozilla/5.0"));

        assertTrue(ex.getMessage().contains("Account is temporarily locked"));
        verify(passwordEncoder, never()).matches(anyString(), anyString());
    }

    @Test
    @DisplayName("Should mitigate username enumeration timing attack when user does not exist")
    void shouldExecuteConstantTimeDummyMatchWhenUserNotFound() {
        when(userRepository.findByUsername("unknownuser")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("unknownuser")).thenReturn(Optional.empty());

        LoginRequest request = LoginRequest.builder()
                .username("unknownuser")
                .password("AnyPassword")
                .build();

        BadCredentialsException ex = assertThrows(BadCredentialsException.class, 
                () -> authService.login(request, "127.0.0.1", "Mozilla/5.0"));

        assertEquals("Invalid username or password.", ex.getMessage());
        // Verify constant-time dummy match was invoked
        verify(passwordEncoder).matches(eq("dummyPasswordForConstantTimeCheck!"), anyString());
    }

    @Test
    @DisplayName("Should verify valid 6-digit TOTP code and issue authenticated session")
    void shouldVerifyValidTotpMfa() {
        ownerUser.setMfaSecret("JBSWY3DPEHPK3PXP");
        when(tokenService.validateToken("valid-temp-token")).thenReturn(true);
        
        Claims mockClaims = mock(Claims.class);
        when(mockClaims.get("type")).thenReturn("MFA_PENDING");
        when(mockClaims.getSubject()).thenReturn(ownerUser.getId().toString());
        when(tokenService.parseClaims("valid-temp-token")).thenReturn(mockClaims);

        when(userRepository.findById(ownerUser.getId())).thenReturn(Optional.of(ownerUser));
        when(mfaService.verifyTotpCode("JBSWY3DPEHPK3PXP", 123456)).thenReturn(true);
        when(tokenService.generateAccessToken(ownerUser)).thenReturn("jwt-access-token-mfa");
        when(tokenService.generateSecureRefreshToken()).thenReturn("refresh-mfa-token");
        when(tokenService.hashToken(anyString())).thenReturn("hashed-mfa-token");

        MfaVerifyRequest request = MfaVerifyRequest.builder()
                .tempToken("valid-temp-token")
                .totpCode("123456")
                .build();

        Pair<LoginResponse, String> result = authService.verifyMfa(request, "127.0.0.1", "Mozilla/5.0");

        assertNotNull(result);
        assertEquals("jwt-access-token-mfa", result.getFirst().getAccessToken());
        assertEquals("refresh-mfa-token", result.getSecond());
    }

    @Test
    @DisplayName("Should increment tokenVersion and revoke sessions when sign out all devices is triggered")
    void shouldRevokeAllSessionsOnLogoutAll() {
        when(userRepository.findById(ownerUser.getId())).thenReturn(Optional.of(ownerUser));

        int originalVersion = ownerUser.getTokenVersion();
        authService.logoutAllDevices(ownerUser.getId(), "127.0.0.1");

        assertEquals(originalVersion + 1, ownerUser.getTokenVersion());
        verify(refreshTokenRepository).revokeAllUserTokens(ownerUser);
        verify(userRepository).save(ownerUser);
    }
}
