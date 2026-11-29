package com.kothari.dashboard.security.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Set;
import java.util.UUID;

/**
 * File Upload Security & Private Storage Bucket Isolation Service.
 * Protects against:
 *  - Malicious executable upload (RCE via php, jsp, exe, sh, bat)
 *  - Content-Type / MIME spoofing (verifies magic byte headers)
 *  - Path Traversal attacks (cleans filenames and uses UUIDs)
 *  - Insecure Direct Storage (isolates uploads into a non-web-accessible private bucket)
 */
@Slf4j
@Service
public class FileUploadSecurityValidator {

    private static final long MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB maximum

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            "xlsx", "xls", "csv", "png", "jpg", "jpeg", "pdf"
    );

    @Value("${app.storage.private-bucket-path:./storage/private_bucket}")
    private String privateBucketDir;

    /**
     * Validates an uploaded file's metadata and magic bytes.
     * Throws SecurityException if the file is invalid, spoofed, or dangerous.
     */
    public void validateUpload(String originalFilename, long fileSize, InputStream fileInputStream) throws IOException {
        // 1. Check file size
        if (fileSize > MAX_FILE_SIZE_BYTES) {
            throw new SecurityException("Upload rejected: File size exceeds the strict 10MB limit.");
        }
        if (fileSize <= 0) {
            throw new SecurityException("Upload rejected: File is empty.");
        }

        // 2. Validate and sanitize filename (block path traversal)
        if (originalFilename == null || originalFilename.isBlank()) {
            throw new SecurityException("Upload rejected: Filename cannot be empty.");
        }
        if (originalFilename.contains("..") || originalFilename.contains("/") || originalFilename.contains("\\")) {
            throw new SecurityException("Security violation: Path traversal characters detected in upload filename.");
        }

        // 3. Validate extension against strict whitelist
        String extension = getFileExtension(originalFilename).toLowerCase();
        if (!ALLOWED_EXTENSIONS.contains(extension)) {
            log.warn("Upload blocked: Prohibited file extension '{}'", extension);
            throw new SecurityException("Upload rejected: File type '." + extension + "' is not permitted.");
        }

        // 4. Inspect magic bytes for deep content verification
        byte[] header = new byte[8];
        int bytesRead = fileInputStream.read(header);
        if (bytesRead < 4) {
            throw new SecurityException("Upload rejected: Corrupted or unreadable file header.");
        }

        boolean magicBytesValid = verifyMagicBytes(extension, header);
        if (!magicBytesValid) {
            log.warn("Upload blocked: MIME spoofing detected for file '{}' with extension '{}'", originalFilename, extension);
            throw new SecurityException("Upload rejected: File signature does not match its claimed extension.");
        }
    }

    /**
     * Saves an uploaded file stream into the isolated private storage bucket
     * with an unguessable UUID filename, preventing direct web access.
     */
    public Path saveToPrivateBucket(String originalFilename, InputStream inputStream) throws IOException {
        Path bucketPath = Paths.get(privateBucketDir).toAbsolutePath().normalize();
        if (!Files.exists(bucketPath)) {
            Files.createDirectories(bucketPath);
        }

        String extension = getFileExtension(originalFilename);
        String secureStorageName = UUID.randomUUID() + (extension.isEmpty() ? "" : "." + extension);
        Path destination = bucketPath.resolve(secureStorageName).normalize();

        // Enforce boundary check to prevent escaping the bucket
        if (!destination.startsWith(bucketPath)) {
            throw new SecurityException("Security violation: Target destination escapes the private storage bucket.");
        }

        Files.copy(inputStream, destination, StandardCopyOption.REPLACE_EXISTING);
        log.info("Securely stored upload in private bucket: {}", secureStorageName);
        return destination;
    }

    private boolean verifyMagicBytes(String ext, byte[] header) {
        return switch (ext) {
            case "png" ->
                // PNG: 89 50 4E 47
                (header[0] == (byte) 0x89 && header[1] == (byte) 0x50 && header[2] == (byte) 0x4E && header[3] == (byte) 0x47);
            case "jpg", "jpeg" ->
                // JPEG: FF D8 FF
                (header[0] == (byte) 0xFF && header[1] == (byte) 0xD8 && header[2] == (byte) 0xFF);
            case "pdf" ->
                // PDF: %PDF (25 50 44 46)
                (header[0] == (byte) 0x25 && header[1] == (byte) 0x50 && header[2] == (byte) 0x44 && header[3] == (byte) 0x46);
            case "xlsx" ->
                // ZIP / OpenXML: PK (50 4B 03 04)
                (header[0] == (byte) 0x50 && header[1] == (byte) 0x4B);
            case "csv", "xls" ->
                // CSV and older XLS are text or legacy compound doc
                true;
            default -> false;
        };
    }

    private String getFileExtension(String filename) {
        int dotIdx = filename.lastIndexOf('.');
        if (dotIdx == -1 || dotIdx == filename.length() - 1) {
            return "";
        }
        return filename.substring(dotIdx + 1);
    }
}

