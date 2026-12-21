package com.campus.mental.chat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;

@Component
public class ChatModelClient {
    private final ObjectMapper json;
    private final URI endpoint;
    private final String model;
    private final String apiKey;
    private final Duration timeout;
    private final HttpClient http;

    public ChatModelClient(ObjectMapper json,
                           @Value("${campus.chat.base-url}") String baseUrl,
                           @Value("${campus.chat.model}") String model,
                           @Value("${campus.chat.api-key:}") String apiKey,
                           @Value("${campus.chat.timeout-seconds:90}") long timeoutSeconds) {
        this.json = json;
        this.endpoint = URI.create(baseUrl.replaceAll("/+$", "") + "/chat/completions");
        this.model = model;
        this.apiKey = apiKey;
        this.timeout = Duration.ofSeconds(timeoutSeconds);
        this.http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    }

    public String modelName() {
        return model;
    }

    public String complete(List<Map<String, String>> messages, int maxTokens) {
        if (apiKey.isBlank()) {
            throw new ModelFailure("MODEL_NOT_CONFIGURED");
        }
        try {
            String payload = json.writeValueAsString(Map.of(
                    "model", model, "messages", messages, "stream", false,
                    "max_tokens", maxTokens, "temperature", 0.6));
            HttpRequest request = HttpRequest.newBuilder(endpoint)
                    .timeout(timeout)
                    .header("Authorization", "Bearer " + apiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(payload))
                    .build();
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                throw new ModelFailure(switch (response.statusCode()) {
                    case 401, 403 -> "MODEL_AUTH_FAILED";
                    case 402 -> "MODEL_BALANCE_REQUIRED";
                    case 429 -> "MODEL_RATE_LIMITED";
                    case 400, 404 -> "MODEL_REQUEST_REJECTED";
                    default -> "MODEL_UNAVAILABLE";
                });
            }
            JsonNode choice = json.readTree(response.body()).path("choices").path(0);
            String answer = choice.path("message").path("content").asText("").strip();
            if (answer.isBlank() || "length".equals(choice.path("finish_reason").asText())) {
                throw new ModelFailure("MODEL_INCOMPLETE_REPLY");
            }
            return answer;
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new ModelFailure("MODEL_INTERRUPTED");
        } catch (IOException exception) {
            throw new ModelFailure("MODEL_UNAVAILABLE");
        }
    }

    public static final class ModelFailure extends RuntimeException {
        private final String code;

        public ModelFailure(String code) {
            super(code);
            this.code = code;
        }

        public String code() {
            return code;
        }
    }
}
