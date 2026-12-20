package com.campus.mental.content;

import com.campus.mental.common.api.PageQuery;
import com.campus.mental.common.api.PageResult;
import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
import com.campus.mental.security.AuthPrincipal;
import com.campus.mental.user.Role;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import static com.campus.mental.content.ContentRepository.*;
import static com.campus.mental.content.ContentRequests.*;

@Service
public class ReportService {
    private static final String SELECT = """
            SELECT r.id,r.target_type targetType,r.target_id targetId,r.reason,r.description,r.status,
            r.created_at createdAt,r.handled_at handledAt,r.version,r.resolution_reason resolutionReason,
            h.account handlerName,COALESCE(p.content,tr.content,c.content) targetSummary,
            COALESCE(p.id,tr.post_id) postId,c.article_id articleId
            """;
    private static final String FROM = """
            FROM content_report r LEFT JOIN account h ON r.handler_account_id=h.id
            LEFT JOIN tree_post p ON r.target_type='TREE_POST' AND p.id=r.target_id
            LEFT JOIN tree_reply tr ON r.target_type='TREE_REPLY' AND tr.id=r.target_id
            LEFT JOIN article_comment c ON r.target_type='ARTICLE_COMMENT' AND c.id=r.target_id
            LEFT JOIN article a ON a.id=c.article_id
            """;
    private final ContentRepository repo;
    private final ContentSupport support;
    private final ArticleService articles;
    private final TreeService trees;

    public ReportService(ContentRepository repo,ContentSupport support,ArticleService articles,TreeService trees) {
        this.repo=repo;
        this.support=support;
        this.articles=articles;
        this.trees=trees;
    }

    @Transactional
    public Map<String,Object> create(AuthPrincipal actor,ReportInput input) {
        String visible=switch(input.targetType()) {
            case "TREE_POST" -> "SELECT id FROM tree_post WHERE id=? AND status='VISIBLE' FOR UPDATE";
            case "TREE_REPLY" -> "SELECT r.id FROM tree_reply r JOIN tree_post p ON p.id=r.post_id WHERE r.id=? AND r.status='VISIBLE' AND p.status='VISIBLE' FOR UPDATE";
            case "ARTICLE_COMMENT" -> "SELECT c.id FROM article_comment c JOIN article a ON a.id=c.article_id WHERE c.id=? AND c.status='VISIBLE' AND a.status='PUBLISHED' FOR UPDATE";
            default -> throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        };
        repo.one(visible,input.targetId());
        var old=repo.list("SELECT id,status FROM content_report WHERE reporter_student_id=? AND target_type=? AND target_id=? AND status IN ('PENDING','PROCESSING')",
                actor.studentId(),input.targetType(),input.targetId());
        if(!old.isEmpty()) return old.getFirst();
        String id=id();
        repo.update("INSERT INTO content_report(id,reporter_student_id,target_type,target_id,reason,description,created_at) VALUES(?,?,?,?,?,?,?)",
                id,actor.studentId(),input.targetType(),input.targetId(),input.reason(),input.description(),now());
        return Map.of("id",id,"status","PENDING");
    }

    private Filters scope(AuthPrincipal actor) {
        return actor.role()==Role.ADMIN
                ? new Filters().add("r.target_type IN ('TREE_POST','TREE_REPLY')")
                : new Filters().add("r.target_type='ARTICLE_COMMENT' AND a.author_id=?",actor.teacherId());
    }

    public PageResult<Map<String,Object>> list(AuthPrincipal actor,PageQuery page,String type,String status,String articleId,String postId) {
        Filters filters=scope(actor).optional("r.target_type=?",type).optional("r.status=?",status)
                .optional("c.article_id=?",articleId);
        if(postId!=null&&!postId.isBlank()) filters.add("(p.id=? OR tr.post_id=?)",postId,postId);
        return repo.page(SELECT,FROM,filters,"r.created_at DESC,r.id DESC",page);
    }

    private Map<String,Object> detail(AuthPrincipal actor,String id) {
        Filters filters=scope(actor).add("r.id=?",id);
        PageQuery page=new PageQuery(); page.setPageSize(1);
        return repo.page(SELECT,FROM,filters,"r.created_at DESC",page).items().stream().findFirst()
                .orElseThrow(()->new BusinessException(ErrorCode.NOT_FOUND));
    }

    @Transactional
    public Map<String,Object> resolve(AuthPrincipal actor,String id,Resolve input) {
        var row=detail(actor,id);
        var locked=repo.one("SELECT status,version FROM content_report WHERE id=? FOR UPDATE",id);
        if(!List.of("PENDING","PROCESSING").contains(locked.get("status")))
            throw new BusinessException(ErrorCode.INVALID_STATE);
        if(!Objects.equals(((Number)locked.get("version")).longValue(),input.version()))
            throw new BusinessException(ErrorCode.VERSION_CONFLICT);
        String type=(String)row.get("targetType"), target=(String)row.get("targetId");
        if(input.moderationAction()!=null) {
            boolean hide="HIDE".equals(input.moderationAction());
            String table=switch(type){case "ARTICLE_COMMENT"->"article_comment";case "TREE_REPLY"->"tree_reply";default->"tree_post";};
            long version=((Number)repo.one("SELECT version FROM "+table+" WHERE id=?",target).get("version")).longValue();
            Change change=new Change(version,input.reason(),id);
            if("ARTICLE_COMMENT".equals(type)) articles.moderateComment(actor,target,change,hide);
            else trees.moderate(actor,target,change,hide,"TREE_REPLY".equals(type));
        }
        repo.versionedUpdate("UPDATE content_report SET status=?,handled_at=?,handler_account_id=?,resolution_reason=?,version=version+1 WHERE id=? AND version=?",
                input.result(),now(),actor.accountId(),input.reason(),id,input.version());
        support.logModeration(actor,type,target,id,input.result(),input.reason());
        return detail(actor,id);
    }

    public PageResult<Map<String,Object>> bookmarks(AuthPrincipal actor,PageQuery page,String type) {
        Filters filters=new Filters().add("student_id=? AND kind='BOOKMARK'",actor.studentId()).optional("target_type=?",type);
        var result=repo.page("SELECT id,target_id targetId,target_type type,created_at createdAt","FROM content_interaction",filters,"created_at DESC,id DESC",page);
        for(var row:result.items()) {
            try {
                String target=(String)row.get("targetId");
                var item="ARTICLE".equals(row.get("type"))?articles.detail(actor,target,false):trees.detail(actor,target);
                if("TREE_POST".equals(row.get("type")) && item.containsKey("status") && !"VISIBLE".equals(item.get("status")))
                    throw new BusinessException(ErrorCode.NOT_FOUND);
                row.put("available",true);
                row.put("targetSummary",item);
            } catch(BusinessException ex) {
                if(ex.getErrorCode()!=ErrorCode.NOT_FOUND) throw ex;
                row.put("available",false);
            }
        }
        return result;
    }
}
