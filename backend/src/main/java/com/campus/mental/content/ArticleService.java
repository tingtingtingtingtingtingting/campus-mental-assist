package com.campus.mental.content;

import com.campus.mental.common.api.PageQuery;
import com.campus.mental.common.api.PageResult;
import com.campus.mental.common.audit.AuditService;
import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
import com.campus.mental.security.AuthPrincipal;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.validation.Validator;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import static com.campus.mental.content.ContentRepository.*;
import static com.campus.mental.content.ContentRequests.*;

@Service
public class ArticleService {
    private static final String FROM = "FROM article a JOIN teacher t ON a.author_id=t.id";
    private static final String SELECT = """
            SELECT a.id,a.author_id authorId,t.name authorName,a.type,a.category,a.tags,a.featured,a.title,a.summary,
            a.cover_media_id coverMediaId,a.content,a.content_format contentFormat,a.status,a.published_at publishedAt,
            a.created_at createdAt,a.updated_at updatedAt,a.version,
            (SELECT COUNT(*) FROM article_view v WHERE v.article_id=a.id) viewCount,
            (SELECT COUNT(*) FROM content_interaction i WHERE i.target_type='ARTICLE' AND i.target_id=a.id AND i.kind='LIKE') likeCount,
            (SELECT COUNT(*) FROM content_interaction i WHERE i.target_type='ARTICLE' AND i.target_id=a.id AND i.kind='BOOKMARK') bookmarkCount,
            (SELECT COUNT(*) FROM article_comment c WHERE c.article_id=a.id AND c.status='VISIBLE') commentCount
            """;
    private static final String COMMENT_SELECT = """
            SELECT c.id,c.article_id articleId,c.student_id studentId,c.content,c.status,c.visibility_reason visibilityReason,
            c.created_at createdAt,c.updated_at updatedAt,c.version,COALESCE(NULLIF(s.nickname,''),'同学') authorDisplayName,
            s.avatar_media_id authorAvatar
            """;
    private static final String COMMENT_FROM = "FROM article_comment c JOIN student s ON s.id=c.student_id";
    private final ContentRepository repo;
    private final ContentSupport support;
    private final AuditService audit;
    private final ObjectMapper mapper;
    private final Validator validator;

    public ArticleService(ContentRepository repo, ContentSupport support, AuditService audit,
                          ObjectMapper mapper, Validator validator) {
        this.repo = repo;
        this.support = support;
        this.audit = audit;
        this.mapper = mapper;
        this.validator = validator;
    }

    public PageResult<Map<String,Object>> list(AuthPrincipal actor, boolean staff, PageQuery page,
             String type,String category,String tag,String keyword,String status,String sort,Boolean featured) {
        Filters filters = new Filters();
        if (staff) filters.add("a.author_id=?",actor.teacherId()).optional("a.status=?",status);
        else filters.add("a.status='PUBLISHED'");
        filters.optional("a.type=?",type).optional("a.category=?",category).optional("JSON_CONTAINS(a.tags,JSON_QUOTE(?))",tag);
        if (featured != null) filters.add("a.featured=?",featured);
        if (keyword != null && !keyword.isBlank()) {
            String pattern = "%" + keyword + "%";
            filters.add("(a.title LIKE ? OR a.summary LIKE ? OR CAST(a.tags AS CHAR) LIKE ?)",pattern,pattern,pattern);
        }
        String order = switch (sort == null ? "" : sort) {
            case "VIEW_DESC" -> "viewCount DESC,";
            case "LIKE_DESC" -> "likeCount DESC,";
            case "BOOKMARK_DESC" -> "bookmarkCount DESC,";
            default -> staff ? "a.updated_at DESC," : "";
        };
        var result = repo.page(SELECT,FROM,filters,order+"a.published_at DESC,a.id DESC",page);
        for (var row : result.items()) row.remove("content");
        return result;
    }

    public Map<String,Object> detail(AuthPrincipal actor,String id,boolean staff) {
        Map<String,Object> row = repo.one(SELECT+" "+FROM+" WHERE a.id=? AND "+(staff ? "a.author_id=?" : "a.status=?"),
                id,staff ? actor.teacherId() : "PUBLISHED");
        if (!staff) support.decorateInteraction(row,"ARTICLE",actor.studentId());
        return row;
    }

    public List<Map<String,Object>> featured(String type,int limit) {
        Filters filters = new Filters().add("a.status='PUBLISHED'").optional("a.type=?",type);
        PageQuery page = new PageQuery();
        page.setPageSize(limit);
        var result = repo.page(SELECT,FROM,filters,"a.featured DESC,viewCount DESC,a.published_at DESC,a.id DESC",page);
        result.items().forEach(row -> row.remove("content"));
        return result.items();
    }

    public List<Map<String,Object>> related(AuthPrincipal actor,String id,int limit) {
        var article = detail(actor,id,false);
        Filters filters = new Filters().add("a.status='PUBLISHED'").add("a.id<>?",id)
                .add("a.type=?",article.get("type")).add("a.category=?",article.get("category"));
        PageQuery page = new PageQuery();
        page.setPageSize(limit);
        var result = repo.page(SELECT,FROM,filters,"a.published_at DESC,a.id DESC",page);
        result.items().forEach(row -> row.remove("content"));
        return result.items();
    }

    @Transactional
    public Map<String,Object> create(AuthPrincipal actor,ArticleInput input) {
        support.requireMedia(actor,input.coverMediaId(),"ARTICLE_IMAGE");
        String id = id();
        repo.update("""
                INSERT INTO article(id,author_id,type,category,tags,featured,title,summary,cover_media_id,content,content_format,created_at,updated_at)
                VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)
                """,id,actor.teacherId(),input.type(),input.category(),repo.json(tags(input)),Boolean.TRUE.equals(input.featured()),
                input.title(),input.summary(),input.coverMediaId(),input.content(),input.contentFormat(),now(),now());
        references(id,input.coverMediaId());
        audit.record(actor,"CREATE","ARTICLE",id,null,"SUCCESS");
        return detail(actor,id,true);
    }

    @Transactional
    public Map<String,Object> edit(AuthPrincipal actor,String id,JsonNode patch) {
        var existing = detail(actor,id,true);
        ArticleInput input = merge(existing,patch);
        if ("PUBLISHED".equals(existing.get("status")) && input.content().isBlank())
            throw new BusinessException(ErrorCode.INVALID_ARGUMENT,"已发布文章正文不能为空",null);
        support.requireMedia(actor,input.coverMediaId(),"ARTICLE_IMAGE");
        repo.versionedUpdate("""
                UPDATE article SET type=?,category=?,tags=?,featured=?,title=?,summary=?,cover_media_id=?,content=?,
                content_format=?,updated_at=?,version=version+1 WHERE id=? AND author_id=? AND version=?
                """,input.type(),input.category(),repo.json(tags(input)),Boolean.TRUE.equals(input.featured()),input.title(),
                input.summary(),input.coverMediaId(),input.content(),input.contentFormat(),now(),id,actor.teacherId(),input.version());
        references(id,input.coverMediaId());
        audit.record(actor,"UPDATE","ARTICLE",id,null,"SUCCESS");
        return detail(actor,id,true);
    }

    private ArticleInput merge(Map<String,Object> existing,JsonNode patch) {
        if (!patch.isObject() || !patch.hasNonNull("version") || !patch.get("version").canConvertToLong())
            throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        ObjectNode merged = mapper.createObjectNode();
        for (String field : List.of("title","summary","category","type","tags","featured","coverMediaId","content","contentFormat","version")) {
            merged.set(field,patch.has(field) ? patch.get(field) : mapper.valueToTree(existing.get(field)));
        }
        ArticleInput result;
        try {
            result = mapper.treeToValue(merged,ArticleInput.class);
        } catch (Exception ex) {
            throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        }
        if (!validator.validate(result).isEmpty() || result.version() == null || result.version() < 1)
            throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        return result;
    }

    private List<String> tags(ArticleInput input) { return input.tags() == null ? List.of() : input.tags(); }
    private void references(String id,String cover) {
        support.replaceReferences("ARTICLE",id,cover == null ? List.of() : List.of(cover));
    }

    @Transactional
    public Map<String,Object> changeStatus(AuthPrincipal actor,String id,Change input,boolean publish) {
        var current = detail(actor,id,true);
        if (publish && ((String)current.get("content")).isBlank()) throw new BusinessException(ErrorCode.INVALID_ARGUMENT,"请填写正文",null);
        if (!publish) {
            ContentSupport.requireReason(input.reason());
            if (!"PUBLISHED".equals(current.get("status"))) throw new BusinessException(ErrorCode.INVALID_STATE);
        }
        String next = publish ? "PUBLISHED" : "OFFLINE";
        repo.versionedUpdate("""
                UPDATE article SET status=?,published_at=IF(?='PUBLISHED',COALESCE(published_at,?),published_at),
                updated_at=?,version=version+1 WHERE id=? AND author_id=? AND version=?
                """,next,next,now(),now(),id,actor.teacherId(),input.version());
        audit.record(actor,publish?"PUBLISH":"OFFLINE","ARTICLE",id,input.reason(),"SUCCESS");
        return detail(actor,id,true);
    }

    @Transactional
    public Map<String,Object> view(AuthPrincipal actor,String id,ViewInput input) {
        lockPublished(id);
        repo.update("INSERT INTO article_view(article_id,student_id,client_view_id,created_at) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE client_view_id=client_view_id",
                id,actor.studentId(),input.clientViewId(),now());
        return Map.of("viewCount",repo.count("SELECT COUNT(*) FROM article_view WHERE article_id=?",id));
    }

    @Transactional
    public Map<String,Object> interact(AuthPrincipal actor,String id,String kind,boolean enabled) {
        lockPublished(id);
        support.interact("ARTICLE",id,actor.studentId(),kind,enabled);
        return support.interaction("ARTICLE",id,actor.studentId());
    }

    public PageResult<Map<String,Object>> comments(AuthPrincipal actor,String id,boolean staff,String status,PageQuery page) {
        detail(actor,id,staff);
        Filters filters = new Filters().add("c.article_id=?",id);
        if (staff) filters.optional("c.status=?",status);
        else filters.add("c.status='VISIBLE'");
        var result = repo.page(COMMENT_SELECT,COMMENT_FROM,filters,"c.created_at DESC,c.id DESC",page);
        if (!staff) result.items().forEach(row -> publicComment(row,actor));
        return result;
    }

    @Transactional
    public Map<String,Object> comment(AuthPrincipal actor,String id,CommentInput input) {
        lockPublished(id);
        String commentId = id();
        repo.update("INSERT INTO article_comment(id,article_id,student_id,content,created_at,updated_at) VALUES(?,?,?,?,?,?)",
                commentId,id,actor.studentId(),input.content(),now(),now());
        return publicComment(commentDetail(commentId),actor);
    }

    private Map<String,Object> publicComment(Map<String,Object> row,AuthPrincipal actor) {
        boolean own = actor.studentId().equals(row.remove("studentId"));
        row.remove("visibilityReason");
        row.put("isOwn",own);
        row.put("canDelete",own);
        if (!own) row.remove("version");
        return row;
    }

    public Map<String,Object> commentDetail(String id) {
        return repo.one(COMMENT_SELECT+" "+COMMENT_FROM+" WHERE c.id=?",id);
    }

    @Transactional
    public void deleteComment(AuthPrincipal actor,String id,long version) {
        var row = commentDetail(id);
        if (!actor.studentId().equals(row.get("studentId"))) throw new BusinessException(ErrorCode.NOT_FOUND);
        support.moderate(actor,"article_comment","ARTICLE_COMMENT",id,version,"DELETED","作者删除",null);
    }

    @Transactional
    public Map<String,Object> moderateComment(AuthPrincipal actor,String id,Change input,boolean hide) {
        var row = commentDetail(id);
        detail(actor,(String)row.get("articleId"),true);
        support.moderate(actor,"article_comment","ARTICLE_COMMENT",id,input.version(),hide?"HIDDEN":"VISIBLE",input.reason(),input.reportId());
        return commentDetail(id);
    }

    private void lockPublished(String id) {
        repo.one("SELECT id FROM article WHERE id=? AND status='PUBLISHED' FOR UPDATE",id);
    }
}
