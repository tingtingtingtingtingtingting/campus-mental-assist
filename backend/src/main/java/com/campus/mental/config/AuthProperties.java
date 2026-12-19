package com.campus.mental.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "campus.auth")
public record AuthProperties(String jwtSecret, String issuer, long accessSeconds, long refreshSeconds,
                             boolean devAccountsEnabled, String bootstrapAdminPassword) {
}
