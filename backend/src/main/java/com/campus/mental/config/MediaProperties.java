package com.campus.mental.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import java.nio.file.Path;

@ConfigurationProperties(prefix = "campus.media")
public record MediaProperties(Path storageDirectory, long ticketSeconds) {}
