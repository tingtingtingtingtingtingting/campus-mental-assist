package com.campus.mental.agent;

import java.util.List;

public record AgentResult(String message, List<Card> cards, String section) {
    public record Card(String kind, String id, String title, String detail, String teacherId) {}

    public static AgentResult text(String message) {
        return new AgentResult(message, List.of(), null);
    }
}
