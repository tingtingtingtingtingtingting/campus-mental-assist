package com.campus.mental.agent;

import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
import com.campus.mental.consultation.ConsultationRepository;
import com.campus.mental.security.AuthPrincipal;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import static com.campus.mental.consultation.ConsultationRepository.id;
import static com.campus.mental.consultation.ConsultationRepository.now;

@Service
public class WorkspaceConversationService {
    private final ConsultationRepository repo;
    private final CampusAgent agent;
    private final ObjectMapper json;

    public WorkspaceConversationService(ConsultationRepository repo, CampusAgent agent, ObjectMapper json) {
        this.repo = repo;
        this.agent = agent;
        this.json = json;
    }

    public record SavedTurn(String question, AgentResult answer) {}
    public record Reply(String conversationId, String message, List<AgentResult.Card> cards, String section) {}

    public List<Map<String, Object>> conversations(AuthPrincipal actor) {
        return repo.list("""
                SELECT conversation_id conversationId, question title, updated_at updatedAt
                FROM (SELECT conversation_id, question,
                             MAX(created_at) OVER (PARTITION BY conversation_id) updated_at,
                             ROW_NUMBER() OVER (PARTITION BY conversation_id ORDER BY created_at, id) row_num
                      FROM workspace_agent_turn WHERE account_id=?) conversations
                WHERE row_num=1 ORDER BY updated_at DESC, conversation_id DESC
                """, actor.accountId());
    }

    public List<SavedTurn> turns(AuthPrincipal actor, String conversationId) {
        return read(actor, conversationId, false);
    }

    private List<SavedTurn> read(AuthPrincipal actor, String conversationId, boolean recent) {
        var rows = repo.list("""
                SELECT question, answer agentAnswer FROM workspace_agent_turn
                WHERE account_id=? AND conversation_id=? ORDER BY created_at DESC, id DESC
                """ + (recent ? " LIMIT 6" : ""), actor.accountId(), conversationId);
        if (rows.isEmpty()) throw new BusinessException(ErrorCode.NOT_FOUND);
        var turns = new ArrayList<SavedTurn>();
        for (var row : rows) {
            var answer = json.convertValue(row.get("agentAnswer"), AgentResult.class);
            turns.add(new SavedTurn((String) row.get("question"), answer));
        }
        Collections.reverse(turns);
        return turns;
    }

    public Reply ask(AuthPrincipal actor, AgentController.Question input) {
        String conversationId = input.conversationId();
        var history = input.history();
        if (conversationId == null || conversationId.isBlank()) {
            conversationId = id();
        } else {
            history = read(actor, conversationId, true).stream().map(this::context).toList();
        }
        AgentResult answer = agent.workspaceReply(actor, input.question(), history);
        repo.update("""
                INSERT INTO workspace_agent_turn(id, account_id, conversation_id, question, answer, created_at)
                VALUES(?,?,?,?,?,?)
                """, id(), actor.accountId(), conversationId, input.question(), repo.encode(answer), now());
        return new Reply(conversationId, answer.message(), answer.cards(), answer.section());
    }

    private AgentController.Turn context(SavedTurn turn) {
        var answer = turn.answer();
        String reply = answer.section() == null && answer.cards().isEmpty() ? answer.message() : null;
        if (reply != null && reply.length() > 2000) reply = reply.substring(0, 2000);
        return new AgentController.Turn(turn.question(), reply);
    }
}
