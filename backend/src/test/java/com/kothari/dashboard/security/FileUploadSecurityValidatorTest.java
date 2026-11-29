package com.kothari.dashboard.security;

import com.kothari.dashboard.security.service.FileUploadSecurityValidator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.test.util.ReflectionTestUtils;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("File Upload Security & Private Bucket Validator Tests")
class FileUploadSecurityValidatorTest {

    private FileUploadSecurityValidator validator;

    @TempDir
    Path tempBucketDir;

    @BeforeEach
    void setUp() {
        validator = new FileUploadSecurityValidator();
        ReflectionTestUtils.setField(validator, "privateBucketDir", tempBucketDir.toString());
    }

    @Test
    @DisplayName("Should accept valid PNG file with legitimate magic bytes")
    void shouldAcceptValidPng() {
        // PNG magic bytes: 89 50 4E 47
        byte[] validPng = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00};
        InputStream stream = new ByteArrayInputStream(validPng);

        assertDoesNotThrow(() -> validator.validateUpload("receipt.png", validPng.length, stream));
    }

    @Test
    @DisplayName("Should accept valid PDF file with legitimate magic bytes")
    void shouldAcceptValidPdf() {
        // PDF magic bytes: 25 50 44 46 (%PDF)
        byte[] validPdf = new byte[]{0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x37};
        InputStream stream = new ByteArrayInputStream(validPdf);

        assertDoesNotThrow(() -> validator.validateUpload("invoice.pdf", validPdf.length, stream));
    }

    @Test
    @DisplayName("Should reject MIME spoofing (executable renamed to .png)")
    void shouldRejectMimeSpoofing() {
        // MZ executable header spoofed as .png
        byte[] fakePng = new byte[]{0x4D, 0x5A, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00};
        InputStream stream = new ByteArrayInputStream(fakePng);

        SecurityException ex = assertThrows(SecurityException.class, 
                () -> validator.validateUpload("payload.png", fakePng.length, stream));
        assertTrue(ex.getMessage().contains("File signature does not match"));
    }

    @Test
    @DisplayName("Should reject dangerous executable file extensions")
    void shouldRejectDangerousExtensions() {
        byte[] content = "malicious script".getBytes();
        InputStream stream = new ByteArrayInputStream(content);

        SecurityException ex = assertThrows(SecurityException.class, 
                () -> validator.validateUpload("backdoor.exe", content.length, stream));
        assertTrue(ex.getMessage().contains("not permitted"));
    }

    @Test
    @DisplayName("Should reject path traversal in uploaded filename")
    void shouldRejectPathTraversal() {
        byte[] content = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x00, 0x00, 0x00, 0x00};
        InputStream stream = new ByteArrayInputStream(content);

        SecurityException ex = assertThrows(SecurityException.class, 
                () -> validator.validateUpload("../../../etc/shadow", content.length, stream));
        assertTrue(ex.getMessage().contains("Path traversal characters detected"));
    }

    @Test
    @DisplayName("Should reject empty zero-byte files")
    void shouldRejectEmptyFiles() {
        InputStream stream = new ByteArrayInputStream(new byte[0]);
        SecurityException ex = assertThrows(SecurityException.class, 
                () -> validator.validateUpload("empty.pdf", 0, stream));
        assertTrue(ex.getMessage().contains("File is empty"));
    }

    @Test
    @DisplayName("Should reject files exceeding 10MB limit")
    void shouldRejectOversizedFiles() {
        long oversized = 11 * 1024 * 1024; // 11 MB
        InputStream stream = new ByteArrayInputStream(new byte[8]);

        SecurityException ex = assertThrows(SecurityException.class, 
                () -> validator.validateUpload("large.pdf", oversized, stream));
        assertTrue(ex.getMessage().contains("File size exceeds"));
    }

    @Test
    @DisplayName("Should store uploads in isolated private bucket with UUID filename")
    void shouldSaveToPrivateBucketWithUuid() throws IOException {
        byte[] content = "report data content".getBytes();
        InputStream stream = new ByteArrayInputStream(content);

        Path savedPath = validator.saveToPrivateBucket("sales_data.csv", stream);

        assertNotNull(savedPath);
        assertTrue(Files.exists(savedPath));
        assertTrue(savedPath.startsWith(tempBucketDir));
        assertTrue(savedPath.getFileName().toString().endsWith(".csv"));
        assertNotEquals("sales_data.csv", savedPath.getFileName().toString());
    }
}
