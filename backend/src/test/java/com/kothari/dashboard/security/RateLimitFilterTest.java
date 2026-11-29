package com.kothari.dashboard.security;

import com.kothari.dashboard.security.filter.RateLimitFilter;
import jakarta.servlet.ServletException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.io.IOException;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("Rate Limiting Filter & OPTIONS Preflight Bypass Tests")
class RateLimitFilterTest {

    private RateLimitFilter rateLimitFilter;

    @BeforeEach
    void setUp() {
        rateLimitFilter = new RateLimitFilter();
    }

    @Test
    @DisplayName("Should immediately bypass HTTP OPTIONS preflight requests without rate limiting")
    void shouldBypassOptionsPreflightRequests() throws ServletException, IOException {
        MockHttpServletRequest request = new MockHttpServletRequest("OPTIONS", "/api/assets");
        request.setRemoteAddr("192.168.1.100");

        // Dispatch 20 OPTIONS requests rapidly using fresh chain & response per request
        for (int i = 0; i < 20; i++) {
            MockHttpServletResponse response = new MockHttpServletResponse();
            rateLimitFilter.doFilter(request, response, new MockFilterChain());
            assertEquals(200, response.getStatus());
        }
    }

    @Test
    @DisplayName("Should allow requests within rate limit capacity")
    void shouldAllowRequestsUnderRateLimit() throws ServletException, IOException {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/auth/login");
        request.setRemoteAddr("10.0.0.1");
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain filterChain = new MockFilterChain();

        rateLimitFilter.doFilter(request, response, filterChain);
        assertEquals(200, response.getStatus());
    }

    @Test
    @DisplayName("Should enforce 429 Too Many Requests when auth rate limit capacity (10) is exceeded")
    void shouldBlockWhenRateLimitExceeded() throws ServletException, IOException {
        String clientIp = "10.0.0.2";

        // Consume all 10 tokens allocated for auth tier
        for (int i = 0; i < 10; i++) {
            MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/auth/login");
            req.setRemoteAddr(clientIp);
            MockHttpServletResponse res = new MockHttpServletResponse();
            rateLimitFilter.doFilter(req, res, new MockFilterChain());
            assertEquals(200, res.getStatus());
        }

        // The 11th request must be rejected with HTTP 429
        MockHttpServletRequest rejectedReq = new MockHttpServletRequest("POST", "/api/auth/login");
        rejectedReq.setRemoteAddr(clientIp);
        MockHttpServletResponse rejectedRes = new MockHttpServletResponse();
        rateLimitFilter.doFilter(rejectedReq, rejectedRes, new MockFilterChain());

        assertEquals(429, rejectedRes.getStatus());
        assertEquals("60", rejectedRes.getHeader("Retry-After"));
        assertTrue(rejectedRes.getContentAsString().contains("Too many authentication attempts"));
    }
}
