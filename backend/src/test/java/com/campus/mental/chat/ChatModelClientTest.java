package com.campus.mental.chat;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ChatModelClientTest {
    @Test
    void readsAssistantContentAndMapsProviderAuthFailure() throws Exception {
        ObjectMapper json = new ObjectMapper();
        AtomicReference<String> received = new AtomicReference<>();
        AtomicReference<String> authorization = new AtomicReference<>();
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/chat/completions", exchange -> {
            authorization.set(exchange.getRequestHeaders().getFirst("Authorization"));
            received.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            boolean authenticated = "Bearer synthetic-key".equals(authorization.get());
            byte[] response = (authenticated
                    ? "{\"choices\":[{\"message\":{\"content\":\"测试回复\",\"reasoning_content\":\"private reasoning\"},\"finish_reason\":\"stop\"}]}"
                    : "{}").getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(authenticated ? 200 : 401, response.length);
            try (var output = exchange.getResponseBody()) {
                output.write(response);
            }
        });
        server.start();
        try {
            String base = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
            var messages = List.of(Map.of("role", "system", "content", "test"),
                    Map.of("role", "user", "content", "hello"));
            var client = new ChatModelClient(json, base, "test-model", "synthetic-key", 5);
            assertThat(client.complete(messages, 100)).isEqualTo("测试回复");
            assertThat(json.readTree(received.get()).path("model").asText()).isEqualTo("test-model");
            assertThat(json.readTree(received.get()).path("messages").size()).isEqualTo(2);
            var rejected = new ChatModelClient(json, base, "test-model", "bad-key", 5);
            assertThatThrownBy(() -> rejected.complete(messages, 100))
                    .isInstanceOf(ChatModelClient.ModelFailure.class)
                    .hasMessage("MODEL_AUTH_FAILED");
        } finally {
            server.stop(0);
        }
    }
}
