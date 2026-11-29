package com.kothari.dashboard.security.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

/**
 * Production Webhook Signature Verification Service.
 * Implements HMAC-SHA256 signature verification with constant-time byte comparison
 * to eliminate timing-attack vulnerabilities against webhook ingest endpoints.
 */
@Slf4j
@Service
public class WebhookSecurityService {

    private static final String HMAC_SHA256_ALGORITHM = "HmacSHA256";

    @Value("${app.security.webhook.secret:kd_prod_webhook_secret_key_change_in_prod}")
    private String defaultWebhookSecret;

    /**
     * Validates an incoming webhook request signature using the default secret.
     */
    public boolean verifySignature(byte[] payload, String receivedSignature) {
        return verifySignature(payload, receivedSignature, defaultWebhookSecret);
    }

    /**
     * Validates incoming webhook payload against an expected HMAC-SHA256 signature
     * using constant-time comparison (MessageDigest.isEqual).
     */
    public boolean verifySignature(byte[] payload, String receivedSignature, String secretKey) {
        if (payload == null || receivedSignature == null || receivedSignature.isBlank() || secretKey == null) {
            log.warn("Webhook verification rejected: Missing payload, signature, or secret key.");
            return false;
        }

        try {
            Mac mac = Mac.getInstance(HMAC_SHA256_ALGORITHM);
            SecretKeySpec secretKeySpec = new SecretKeySpec(secretKey.getBytes(StandardCharsets.UTF_8), HMAC_SHA256_ALGORITHM);
            mac.init(secretKeySpec);

            byte[] computedHash = mac.doFinal(payload);
            String computedHex = bytesToHex(computedHash);

            // Strip optional prefix such as 'sha256=' or 'v1='
            String cleanReceived = receivedSignature.trim();
            if (cleanReceived.startsWith("sha256=")) {
                cleanReceived = cleanReceived.substring(7);
            } else if (cleanReceived.startsWith("v1=")) {
                cleanReceived = cleanReceived.substring(3);
            }

            // Constant-time comparison to prevent timing attacks
            boolean isValid = MessageDigest.isEqual(
                    computedHex.getBytes(StandardCharsets.UTF_8),
                    cleanReceived.toLowerCase().getBytes(StandardCharsets.UTF_8)
            );

            if (!isValid) {
                log.warn("Webhook signature mismatch: Signature rejected.");
            }
            return isValid;
        } catch (NoSuchAlgorithmException | InvalidKeyException e) {
            log.error("Crypto error during webhook signature verification", e);
            return false;
        }
    }

    private String bytesToHex(byte[] bytes) {
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }
}

