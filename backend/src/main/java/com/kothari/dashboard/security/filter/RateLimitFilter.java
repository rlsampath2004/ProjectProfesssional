package com.kothari.dashboard.security.filter;

import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Bucket4j Token Bucket Rate Limiting Filter.
 * Mitigates Brute-Force, Credential Stuffing, and Enumeration attacks across
 * all authentication surfaces (Login, MFA, Password Reset, and Session Refresh).
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private final Map<String, Bucket> authBuckets = new ConcurrentHashMap<>();
    private final Map<String, Bucket> generalBuckets = new ConcurrentHashMap<>();
    private final Map<String, Bucket> apiBuckets = new ConcurrentHashMap<>();

    private Bucket createAuthBucket() {
        // High-security tier: 10 attempts capacity, refills 10 tokens per 60 seconds
        Bandwidth limit = Bandwidth.builder()
                .capacity(10)
                .refillIntervally(10, Duration.ofSeconds(60))
                .build();
        return Bucket.builder().addLimit(limit).build();
    }

    private Bucket createGeneralBucket() {
        // Standard auth tier: 30 requests capacity, refills 30 tokens per 60 seconds
        Bandwidth limit = Bandwidth.builder()
                .capacity(30)
                .refillIntervally(30, Duration.ofSeconds(60))
                .build();
        return Bucket.builder().addLimit(limit).build();
    }

    private Bucket createApiBucket() {
        // General API rate limiting tier: 150 requests capacity, refills 150 tokens per 60 seconds
        Bandwidth limit = Bandwidth.builder()
                .capacity(150)
                .refillIntervally(150, Duration.ofSeconds(60))
                .build();
        return Bucket.builder().addLimit(limit).build();
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        // Bypass preflight CORS OPTIONS requests immediately
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            filterChain.doFilter(request, response);
            return;
        }

        String path = request.getRequestURI();

        // 1. Strict rate limiting for credential authentication and password reset endpoints
        if (path.startsWith("/api/auth/login") ||
            path.startsWith("/api/auth/mfa/verify") ||
            path.startsWith("/api/auth/forgot-password") ||
            path.startsWith("/api/auth/reset-password") ||
            path.startsWith("/api/auth/change-password")) {

            String clientIp = getClientIp(request);
            Bucket bucket = authBuckets.computeIfAbsent(clientIp, k -> createAuthBucket());

            if (!bucket.tryConsume(1)) {
                response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
                response.setContentType("application/json");
                response.setHeader("Retry-After", "60");
                response.getWriter().write("{\"success\":false,\"message\":\"Too many authentication attempts. Please wait 1 minute before retrying.\"}");
                return;
            }
        } 
        // 2. Standard rate limiting across all other auth endpoints (e.g. refresh, setup)
        else if (path.startsWith("/api/auth/")) {
            String clientIp = getClientIp(request);
            Bucket bucket = generalBuckets.computeIfAbsent(clientIp, k -> createGeneralBucket());

            if (!bucket.tryConsume(1)) {
                response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
                response.setContentType("application/json");
                response.setHeader("Retry-After", "60");
                response.getWriter().write("{\"success\":false,\"message\":\"Too many requests. Please wait 1 minute before retrying.\"}");
                return;
            }
        }
        // 3. Defense-in-depth API rate limiting across all resource endpoints
        else if (path.startsWith("/api/")) {
            String clientIp = getClientIp(request);
            Bucket bucket = apiBuckets.computeIfAbsent(clientIp, k -> createApiBucket());

            if (!bucket.tryConsume(1)) {
                response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
                response.setContentType("application/json");
                response.setHeader("Retry-After", "60");
                response.getWriter().write("{\"success\":false,\"message\":\"API request rate limit exceeded. Please wait 1 minute before retrying.\"}");
                return;
            }
        }

        filterChain.doFilter(request, response);
    }

    private String getClientIp(HttpServletRequest request) {
        String xfHeader = request.getHeader("X-Forwarded-For");
        if (xfHeader == null || xfHeader.isBlank()) {
            return request.getRemoteAddr() != null ? request.getRemoteAddr() : "127.0.0.1";
        }
        return xfHeader.split(",")[0].trim();
    }
}

