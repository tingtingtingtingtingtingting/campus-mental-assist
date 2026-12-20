package com.campus.mental.content;

import com.campus.mental.support.NotificationService;
import com.campus.mental.common.api.PageQuery;
import com.campus.mental.common.api.PageResult;
import com.campus.mental.common.audit.AuditService;
import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
import com.campus.mental.security.AuthPrincipal;
import com.campus.mental.user.Role;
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
public class TreeService {
    private static final String FROM = "FROM tree_post p JOIN student s ON p.student_id=s.id";
    private static final String SELECT = """
            SELECT p.id,p.student_id studentId,p.content,p.tags,p.voice_media_id voiceMediaId,p.anonymous,p.status,
            p.visibility_reason visibilityReason,p.created_at createdAt,p.updated_at updatedAt,p.version,
            s.name authorName,COALESCE(NULLIF(s.nickname,''),'同学') authorDisplayName,s.avatar_media_id authorAvatar,
            (SELECT COUNT(*) FROM tree_reply r WHERE r.post_id=p.id AND r.status='VISIBLE') replyCount,
            (SELECT duration_ms FROM media WHERE id=p.voice_media_id) voiceDurationMs
            """;
    private static final String REPLY_FROM = "FROM tree_reply r JOIN student s ON r.student_id=s.id JOIN tree_post p ON p.id=r.post_id";
    private static final String REPLY_SELECT = """
            SELECT r.id,r.post_id postId,r.student_id studentId,r.content,r.status,r.visibility_reason visibilityReason,
            r.created_at createdAt,r.updated_at updatedAt,r.version,COALESCE(NULLIF(s.nickname,''),'同学') authorDisplayName,
            s.avatar_media_id authorAvatar,s.name authorName,p.student_id postStudentId,p.anonymous postAnonymous
            """;
    private final ContentRepository repo;
    private final ContentSupport support;
    private final AuditService audit;
    private final ObjectMapper mapper;
    private final Validator validator;
    private final NotificationService notifications;

    public TreeService(ContentRepository repo,ContentSupport support,AuditService audit,ObjectMapper mapper,Validator validator,NotificationService notifications) {
        this.repo=repo;
        this.support=support;
        this.audit=audit;
        this.mapper=mapper;
        this.validator=validator;
        this.notifications=notifications;
    }

    public PageResult<Map<String,Object>> list(AuthPrincipal actor,PageQuery page,boolean mine,String tag,String keyword,String status) {
        boolean admin=actor.role()==Role.ADMIN;
        Filters filters=new Filters();
        if (admin) filters.optional("p.status=?",status);
        else if (mine) filters.add("p.student_id=?",actor.studentId());
        else filters.add("p.status='VISIBLE'");
        filters.optional("JSON_CONTAINS(p.tags,JSON_QUOTE(?))",tag);
        if(keyword!=null&&!keyword.isBlank()) filters.add("(p.content LIKE ? OR CAST(p.tags AS CHAR) LIKE ?)","%"+keyword+"%","%"+keyword+"%");
        var result=repo.page(SELECT,FROM,filters,"p.created_at DESC,p.id DESC",page);
        result.items().forEach(row -> decorate(actor,row));
        return result;
    }

    private Map<String,Object> raw(String id) {
        return repo.one(SELECT+" "+FROM+" WHERE p.id=?",id);
    }

    public Map<String,Object> detail(AuthPrincipal actor,String id) {
        var row=raw(id);
        boolean admin=actor.role()==Role.ADMIN;
        if (!admin && !Objects.equals(actor.studentId(),row.get("studentId")) && !"VISIBLE".equals(row.get("status")))
            throw new BusinessException(ErrorCode.NOT_FOUND);
        if (admin) {
            audit.record(actor,"READ","TREE_POST",id,"内容审核","SUCCESS");
            row.put("moderationHistory",repo.list("""
                    SELECT m.id,m.target_type targetType,m.target_id targetId,m.action,m.reason,m.created_at createdAt,
                    a.account actor FROM moderation_action m JOIN account a ON a.id=m.actor_account_id
                    WHERE (m.target_type='TREE_POST' AND m.target_id=?) OR
                    (m.target_type='TREE_REPLY' AND m.target_id IN (SELECT id FROM tree_reply WHERE post_id=?))
                    ORDER BY m.created_at DESC
                    """,id,id));
        }
        return decorate(actor,row);
    }

    private Map<String,Object> decorate(AuthPrincipal actor,Map<String,Object> row) {
        String id=(String)row.get("id");
        boolean admin=actor.role()==Role.ADMIN;
        boolean own=Objects.equals(actor.studentId(),row.get("studentId"));
        row.put("images",repo.list("SELECT media_id mediaId FROM tree_post_media WHERE post_id=? ORDER BY position",id));
        support.decorateInteraction(row,"TREE_POST",actor.studentId());
        if(admin) {
            row.put("reportCount",repo.count("""
                    SELECT COUNT(*) FROM content_report WHERE (target_type='TREE_POST' AND target_id=?)
                    OR (target_type='TREE_REPLY' AND target_id IN (SELECT id FROM tree_reply WHERE post_id=?))
                    """,id,id));
        } else {
            row.put("isOwn",own);
            row.remove("authorName");
            row.remove("studentId");
            if (Boolean.TRUE.equals(row.get("anonymous")) || Integer.valueOf(1).equals(row.get("anonymous"))) {
                row.put("authorDisplayName","匿名同学");
                row.remove("authorAvatar");
            }
            if(!own) {
                row.remove("visibilityReason");
                row.remove("version");
                row.remove("status");
                row.remove("voiceMediaId");
                row.remove("voiceDurationMs");
            } else {
                row.put("emotionStatus","PENDING_MODEL");
            }
        }
        if(admin) { row.remove("voiceMediaId"); row.remove("voiceDurationMs"); }
        return row;
    }

    @Transactional
    public Map<String,Object> create(AuthPrincipal actor,TreeInput input) {
        validateMedia(actor,input);
        String id=id();
        repo.update("INSERT INTO tree_post(id,student_id,content,tags,voice_media_id,anonymous,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)",
                id,actor.studentId(),input.content(),repo.json(tags(input)),input.voiceMediaId(),input.anonymous(),now(),now());
        saveMedia(id,input);
        return detail(actor,id);
    }

    @Transactional
    public Map<String,Object> edit(AuthPrincipal actor,String id,JsonNode patch) {
        var current=raw(id);
        if(!actor.studentId().equals(current.get("studentId"))) throw new BusinessException(ErrorCode.NOT_FOUND);
        if("DELETED".equals(current.get("status"))) throw new BusinessException(ErrorCode.INVALID_STATE);
        if(!patch.isObject() || !patch.hasNonNull("version")) throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        ObjectNode node=mapper.createObjectNode();
        for(String field:List.of("content","tags","voiceMediaId","anonymous","version"))
            node.set(field,patch.has(field)?patch.get(field):mapper.valueToTree(current.get(field)));
        node.set("imageMediaIds",patch.has("imageMediaIds")?patch.get("imageMediaIds"):mapper.valueToTree(
                repo.list("SELECT media_id mediaId FROM tree_post_media WHERE post_id=? ORDER BY position",id)
                        .stream().map(x -> x.get("mediaId")).toList()));
        TreeInput input;
        try { input=mapper.treeToValue(node,TreeInput.class); }
        catch(Exception ex){throw new BusinessException(ErrorCode.INVALID_ARGUMENT);}
        if(!validator.validate(input).isEmpty() || input.version()==null || input.version()<1)
            throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        validateMedia(actor,input);
        repo.versionedUpdate("""
                UPDATE tree_post SET content=?,tags=?,voice_media_id=?,anonymous=?,updated_at=?,version=version+1
                WHERE id=? AND student_id=? AND version=? AND status<>'DELETED'
                """,input.content(),repo.json(tags(input)),input.voiceMediaId(),input.anonymous(),now(),id,actor.studentId(),input.version());
        saveMedia(id,input);
        return detail(actor,id);
    }

    private List<String> tags(TreeInput input){return input.tags()==null?List.of():input.tags();}
    private List<String> images(TreeInput input){return input.imageMediaIds()==null?List.of():input.imageMediaIds();}
    private void validateMedia(AuthPrincipal actor,TreeInput input) {
        if(input.content().isBlank() && input.voiceMediaId()==null && images(input).isEmpty())
            throw new BusinessException(ErrorCode.INVALID_ARGUMENT,"请填写倾诉内容或添加媒体",null);
        for(String image:images(input)) support.requireMedia(actor,image,"TREE_IMAGE");
        support.requireMedia(actor,input.voiceMediaId(),"TREE_VOICE");
    }
    private void saveMedia(String id,TreeInput input){
        repo.update("DELETE FROM tree_post_media WHERE post_id=?",id);
        List<String> all=new ArrayList<>(new LinkedHashSet<>(images(input)));
        for(int i=0;i<all.size();i++) repo.update("INSERT INTO tree_post_media(post_id,media_id,position) VALUES(?,?,?)",id,all.get(i),i);
        if(input.voiceMediaId()!=null) all.add(input.voiceMediaId());
        support.replaceReferences("TREE_POST",id,all);
    }

    @Transactional
    public void delete(AuthPrincipal actor,String id,long version) {
        if(!actor.studentId().equals(raw(id).get("studentId"))) throw new BusinessException(ErrorCode.NOT_FOUND);
        support.moderate(actor,"tree_post","TREE_POST",id,version,"DELETED","作者删除",null);
    }

    private void lockVisible(String id) {
        repo.one("SELECT id FROM tree_post WHERE id=? AND status='VISIBLE' FOR UPDATE",id);
    }

    @Transactional
    public Map<String,Object> interact(AuthPrincipal actor,String id,String kind,boolean enabled) {
        lockVisible(id);
        support.interact("TREE_POST",id,actor.studentId(),kind,enabled);
        var result=support.interaction("TREE_POST",id,actor.studentId());
        result.put("replyCount",repo.count("SELECT COUNT(*) FROM tree_reply WHERE post_id=? AND status='VISIBLE'",id));
        return result;
    }

    public PageResult<Map<String,Object>> replies(AuthPrincipal actor,String id,String status,PageQuery page) {
        boolean admin=actor.role()==Role.ADMIN;
        var parent=raw(id);
        if(!admin && !"VISIBLE".equals(parent.get("status"))) throw new BusinessException(ErrorCode.NOT_FOUND);
        Filters filters=new Filters().add("r.post_id=?",id);
        if(admin) filters.optional("r.status=?",status);
        else filters.add("r.status='VISIBLE'");
        var result=repo.page(REPLY_SELECT,REPLY_FROM,filters,"r.created_at ASC,r.id ASC",page);
        result.items().forEach(row -> decorateReply(actor,row));
        return result;
    }

    private Map<String,Object> decorateReply(AuthPrincipal actor,Map<String,Object> row) {
        boolean admin=actor.role()==Role.ADMIN;
        String owner=(String)row.remove("postStudentId");
        Object anonymous=row.remove("postAnonymous");
        if(!admin) {
            boolean own=Objects.equals(actor.studentId(),row.remove("studentId"));
            row.remove("authorName");
            row.remove("visibilityReason");
            // Replies in anonymous threads omit identifiable student information.
            if(Boolean.TRUE.equals(anonymous) || Integer.valueOf(1).equals(anonymous)) {
                row.put("authorDisplayName","匿名同学");
                row.remove("authorAvatar");
            }
            row.put("isOwn",own);
            boolean canDelete=own || actor.studentId().equals(owner);
            row.put("canDelete",canDelete);
            if(!canDelete) row.remove("version");
        }
        return row;
    }

    public Map<String,Object> replyDetail(String id) {return repo.one(REPLY_SELECT+" "+REPLY_FROM+" WHERE r.id=?",id);}

    @Transactional
    public Map<String,Object> reply(AuthPrincipal actor,String id,CommentInput input) {
        lockVisible(id);
        String replyId=id();
        repo.update("INSERT INTO tree_reply(id,post_id,student_id,content,created_at,updated_at) VALUES(?,?,?,?,?,?)",
                replyId,id,actor.studentId(),input.content(),now(),now());
        String owner=(String)repo.one("SELECT student_id studentId FROM tree_post WHERE id=?",id).get("studentId");
        if(!owner.equals(actor.studentId()))notifications.publish(notifications.studentAccount(owner),"TREE_REPLY","你的树洞收到新回复",
                "请查看树洞详情。","TREE_POST",id,"TREE_REPLY:"+replyId);
        return decorateReply(actor,replyDetail(replyId));
    }

    @Transactional
    public void deleteReply(AuthPrincipal actor,String id,long version) {
        var row=replyDetail(id);
        if(!actor.studentId().equals(row.get("studentId")) && !actor.studentId().equals(row.get("postStudentId")))
            throw new BusinessException(ErrorCode.NOT_FOUND);
        support.moderate(actor,"tree_reply","TREE_REPLY",id,version,"DELETED","回复作者或帖子作者删除",null);
    }

    @Transactional
    public Map<String,Object> moderate(AuthPrincipal actor,String id,Change input,boolean hide,boolean reply) {
        String next=hide?"HIDDEN":"VISIBLE";
        support.moderate(actor,reply?"tree_reply":"tree_post",reply?"TREE_REPLY":"TREE_POST",id,input.version(),next,input.reason(),input.reportId());
        return reply?decorateReply(actor,replyDetail(id)):detail(actor,id);
    }
}
