package com.kothari.dashboard.common.security;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.deser.std.StdScalarDeserializer;
import org.springframework.boot.jackson.JsonComponent;

import java.io.IOException;

/**
 * Global Jackson String Deserializer for XSS Protection.
 * Automatically strips dangerous script tags, iframes, DOM event handlers,
 * and malicious javascript: URIs from all incoming JSON request bodies.
 */
@JsonComponent
public class XssSanitizingDeserializer extends StdScalarDeserializer<String> {

    public XssSanitizingDeserializer() {
        super(String.class);
    }

    @Override
    public String deserialize(JsonParser parser, DeserializationContext context) throws IOException {
        String value = parser.getValueAsString();
        if (value == null) {
            return null;
        }
        return XssSanitizer.sanitize(value);
    }
}

