package com.campus.mental.consultation;

import com.campus.mental.common.api.*;
import com.campus.mental.common.exception.*;
import com.campus.mental.common.security.Secrets;
import com.campus.mental.security.AuthPrincipal;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;
import static com.campus.mental.consultation.ConsultationRepository.*;
import static com.campus.mental.consultation.ConsultationRequests.*;

@Service
public class BookingService {
    private static final String SELECT="""
            SELECT b.id,b.student_id studentId,b.teacher_id teacherId,b.slot_id slotId,b.contact_name contactName,b.contact_phone contactPhone,
                b.topic,b.expectation,b.preparation_notes preparationNotes,b.start_at startAt,b.end_at endAt,b.location,b.status,
                b.confirm_expires_at confirmExpiresAt,b.created_at createdAt,b.updated_at updatedAt,b.completed_at completedAt,b.version,
                s.name studentName,s.student_number studentNumber,s.college,s.grade,t.name teacherName,t.title teacherTitle,
                t.avatar_media_id teacherAvatar,
                (SELECT COUNT(*) FROM booking_rating r WHERE r.booking_id=b.id) ratingCount
            """;
    private static final String FROM="FROM booking b JOIN student s ON s.id=b.student_id JOIN teacher t ON t.id=b.teacher_id";
    private static final String PROPOSAL="""
            SELECT p.id,p.booking_id bookingId,p.original_slot_id originalSlotId,p.proposed_slot_id proposedSlotId,p.previous_booking_status previousBookingStatus,
                p.status,p.reason,p.expires_at expiresAt,p.created_at createdAt,p.responded_at respondedAt,
                s.start_at startAt,s.end_at endAt,s.location FROM reschedule_proposal p JOIN availability_slot s ON s.id=p.proposed_slot_id
            """;
    private final ConsultationRepository repo;
    private final ScheduleService schedule;
    private final BookingLifecycle lifecycle;
    private final SharingService sharing;
    private final FollowUpService followups;
    private final long confirmHours,proposalHours,cancelMinutes;

    public BookingService(ConsultationRepository repo,ScheduleService schedule,BookingLifecycle lifecycle,SharingService sharing,FollowUpService followups,
           @Value("${campus.consultation.confirm-hours:24}") long confirmHours,@Value("${campus.consultation.reschedule-hours:24}") long proposalHours,
           @Value("${campus.consultation.student-cancel-minutes:0}") long cancelMinutes){
        this.repo=repo;this.schedule=schedule;this.lifecycle=lifecycle;this.sharing=sharing;this.followups=followups;
        this.confirmHours=confirmHours;this.proposalHours=proposalHours;this.cancelMinutes=cancelMinutes;
    }

    private Map<String,Object> raw(AuthPrincipal actor,String id,boolean staff){
        return repo.one(SELECT+" "+FROM+" WHERE b.id=? AND "+(staff?"b.teacher_id=?":"b.student_id=?"),id,staff?actor.teacherId():actor.studentId());
    }
    private Map<String,Object> preparation(Map<String,Object> row){
        Map<String,Object> prep=new LinkedHashMap<>();
        prep.put("topic",row.get("topic"));prep.put("expectation",row.get("expectation"));prep.put("notes",row.get("preparationNotes"));
        return prep;
    }
    private Map<String,Object> view(Map<String,Object> row,boolean staff,boolean detail){
        Map<String,Object> teacher=new LinkedHashMap<>();
        teacher.put("id",row.get("teacherId"));teacher.put("name",row.remove("teacherName"));teacher.put("title",row.remove("teacherTitle"));
        teacher.put("avatarMediaId",row.remove("teacherAvatar"));row.put("teacher",teacher);
        Map<String,Object> student=new LinkedHashMap<>();
        student.put("id",row.get("studentId"));student.put("name",row.remove("studentName"));student.put("studentNumber",row.remove("studentNumber"));
        student.put("college",row.remove("college"));student.put("grade",row.remove("grade"));
        if(staff)row.put("student",student);
        boolean rated=((Number)row.remove("ratingCount")).longValue()>0;
        row.put("ratingSubmitted",rated);row.put("canRate",!staff&&"COMPLETED".equals(row.get("status"))&&!rated);
        row.put("preparation",preparation(row));
        if(staff&&!detail){row.remove("contactName");row.remove("contactPhone");}
        row.remove("expectation");row.remove("preparationNotes");
        return row;
    }
    @Transactional
    public PageResult<Map<String,Object>> list(AuthPrincipal actor,boolean staff,String keyword,String student,String status,LocalDate from,LocalDate to,PageQuery page){
        repo.lockSchedule();lifecycle.expireLocked();
        Filter filters=new Filter().add(staff?"b.teacher_id=?":"b.student_id=?",staff?actor.teacherId():actor.studentId()).optional("b.status=?",status);
        if(staff)filters.optional("b.student_id=?",student);
        if(staff&&keyword!=null&&!keyword.isBlank())filters.add("(s.name LIKE ? OR s.student_number LIKE ? OR b.topic LIKE ?)","%"+keyword+"%","%"+keyword+"%","%"+keyword+"%");
        var result=repo.page(SELECT,FROM,ConsultationDates.filter(filters,"b.start_at",from,to),"b.created_at DESC,b.id DESC",page);
        for(var row:result.items()){
            view(row,staff,false);
            row.put("availableActions",actions(row,staff));
            row.put("canCancel",actions(row,staff).contains("CANCEL"));
            if(!staff&&Boolean.TRUE.equals(row.get("ratingSubmitted"))){
                row.put("rating",repo.one("SELECT id,booking_id bookingId,stars,comment,created_at createdAt FROM booking_rating WHERE booking_id=?",row.get("id")));
            }
            if(!staff&&"RESCHEDULE_PROPOSED".equals(row.get("status"))){
                row.put("rescheduleProposal",pending((String)row.get("id")));
            }
        }
        return result;
    }
    @Transactional
    public Map<String,Object> detail(AuthPrincipal actor,String id,boolean staff){
        repo.lockSchedule();lifecycle.expireLocked();
        return detailLocked(actor,id,staff);
    }
    private Map<String,Object> detailLocked(AuthPrincipal actor,String id,boolean staff){
        var row=view(raw(actor,id,staff),staff,true);
        row.put("history",repo.list("SELECT id,from_status fromStatus,to_status toStatus,action,reason,created_at createdAt FROM booking_history WHERE booking_id=? ORDER BY created_at,id",id));
        row.put("rescheduleProposal",repo.optional(PROPOSAL+" WHERE p.booking_id=? ORDER BY p.created_at DESC,p.id DESC LIMIT 1",id).orElse(null));
        row.put("rating",repo.optional("SELECT id,booking_id bookingId,stars,comment,created_at createdAt FROM booking_rating WHERE booking_id=?",id).orElse(null));
        row.put("sharedArtifacts",sharing.artifacts(actor,id,staff));
        if(staff){
            row.put("consultationNote",repo.optional(ArchiveService.NOTE_SELECT+" FROM consultation_note WHERE booking_id=? AND teacher_id=?",id,actor.teacherId()).orElse(null));
            row.put("followUpCaseId",repo.optional("SELECT id FROM follow_up_case WHERE student_id=? AND teacher_id=? AND status='OPEN'",row.get("studentId"),actor.teacherId()).map(x->x.get("id")).orElse(null));
        }
        row.put("availableActions",actions(row,staff));
        row.put("canCancel",actions(row,staff).contains("CANCEL"));
        return row;
    }
    private List<String> actions(Map<String,Object> row,boolean staff){
        String status=(String)row.get("status");
        Instant start=(Instant)row.get("startAt"),end=(Instant)row.get("endAt"),now=Instant.now();
        List<String> result=new ArrayList<>();
        if(staff){
            if("PENDING".equals(status)&&start.isAfter(now))result.addAll(List.of("CONFIRM","DECLINE","RESCHEDULE"));
            if("CONFIRMED".equals(status)){
                if(start.isAfter(now))result.add("RESCHEDULE");
                else result.add("COMPLETE");
                if(!end.isAfter(now))result.add("NO_SHOW");
            }
            if(List.of("PENDING","CONFIRMED","RESCHEDULE_PROPOSED").contains(status))result.add("CANCEL");
        }else{
            if(List.of("PENDING","CONFIRMED","RESCHEDULE_PROPOSED").contains(status)&&start.isAfter(now.plusSeconds(cancelMinutes*60)))result.add("CANCEL");
            if("RESCHEDULE_PROPOSED".equals(status))result.add("RESPOND");
            if(Boolean.TRUE.equals(row.get("canRate")))result.add("RATE");
        }
        return result;
    }
    @Transactional
    public Map<String,Object> create(AuthPrincipal actor,BookingInput input,String key){
        repo.lockSchedule();lifecycle.expireLocked();
        String student=actor.studentId();
        if(key==null||key.isBlank())key=id();
        if(key.length()>128)throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        String hash=Secrets.sha256(repo.encode(input));
        var old=repo.optional("SELECT id,request_hash requestHash FROM booking WHERE student_id=? AND request_key=?",student,key);
        if(old.isPresent()){
            if(!hash.equals(old.get().get("requestHash")))throw new BusinessException(ErrorCode.IDEMPOTENCY_CONFLICT);
            return detailLocked(actor,(String)old.get().get("id"),false);
        }
        var slot=schedule.slot(input.slotId());
        String teacher=(String)slot.get("teacherId");
        schedule.requireTeacherAvailable(teacher);
        requireOpen(slot);
        Instant start=(Instant)slot.get("startAt"),end=(Instant)slot.get("endAt");
        ensureNoOverlap(student,start,end,null);
        Instant deadline=earlier(start,Instant.now().plus(Duration.ofHours(confirmHours)));
        String id=id();
        repo.update("""
                INSERT INTO booking(id,student_id,teacher_id,slot_id,active_slot_id,contact_name,contact_phone,topic,expectation,preparation_notes,
                start_at,end_at,location,status,confirm_expires_at,created_at,updated_at,request_key,request_hash)
                VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'PENDING',?,?,?,?,?)
                """,id,student,teacher,input.slotId(),input.slotId(),input.contactName(),input.contactPhone(),input.preparation().topic(),
                input.preparation().expectation(),input.preparation().notes(),ts(start),ts(end),slot.get("location"),ts(deadline),now(),now(),key,hash);
        lifecycle.slotState(input.slotId(),"HELD");
        lifecycle.history(id,null,"PENDING","SUBMIT",actor.accountId(),null);
        sharing.freeze(actor,id,teacher,input.sharedArtifacts());
        return detailLocked(actor,id,false);
    }
    private void requireOpen(Map<String,Object> slot){
        require("OPEN".equals(slot.get("status"))&&((Instant)slot.get("startAt")).isAfter(Instant.now()),"时段已不可预约，请重新选择");
    }
    private Instant earlier(Instant a,Instant b){return a.isBefore(b)?a:b;}
    private void ensureNoOverlap(String student,Instant start,Instant end,String excluded){
        String bookingSql="SELECT COUNT(*) FROM booking b WHERE b.student_id=? AND b.status IN ('PENDING','CONFIRMED','RESCHEDULE_PROPOSED') AND b.start_at<? AND b.end_at>?";
        String proposalSql="""
                SELECT COUNT(*) FROM reschedule_proposal p JOIN booking b ON b.id=p.booking_id JOIN availability_slot s ON s.id=p.proposed_slot_id
                WHERE b.student_id=? AND p.status='PENDING' AND s.start_at<? AND s.end_at>?
                """;
        long n=excluded==null?repo.count(bookingSql,student,ts(end),ts(start))+repo.count(proposalSql,student,ts(end),ts(start))
                :repo.count(bookingSql+" AND b.id<>?",student,ts(end),ts(start),excluded)+repo.count(proposalSql+" AND b.id<>?",student,ts(end),ts(start),excluded);
        require(n==0,"该学生已有重叠咨询预约");
    }
    @Transactional
    public Map<String,Object> act(AuthPrincipal actor,String id,boolean staff,String action,Action input){
        repo.lockSchedule();lifecycle.expireLocked();
        var booking=raw(actor,id,staff);version(booking,input.version());
        booking.put("canRate",false);
        require(actions(booking,staff).contains(action),"当前状态不允许该操作");
        String before=(String)booking.get("status"),slot=(String)booking.get("slotId"),reason=input.reason();
        switch(action){
            case "CONFIRM" -> {
                lifecycle.slotState(slot,"BOOKED");lifecycle.transition(id,before,"CONFIRMED",action,actor.accountId(),reason);
            }
            case "DECLINE","CANCEL","NO_SHOW" -> {
                if(staff&&!"NO_SHOW".equals(action)&&(reason==null||reason.isBlank()))throw new BusinessException(ErrorCode.INVALID_ARGUMENT,"请填写处理原因",null);
                if("RESCHEDULE_PROPOSED".equals(before)){
                    var proposal=pending(id);
                    lifecycle.finishProposal((String)proposal.get("id"),"CANCELLED");lifecycle.release((String)proposal.get("proposedSlotId"));
                }
                if("NO_SHOW".equals(action))lifecycle.slotState(slot,"EXPIRED");else lifecycle.release(slot);
                String next=switch(action){case "DECLINE"->"DECLINED";case "CANCEL"->"CANCELLED";default->"NO_SHOW";};
                lifecycle.transition(id,before,next,action,actor.accountId(),reason);
            }
            default -> throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        }
        return detailLocked(actor,id,staff);
    }
    private Map<String,Object> pending(String booking){
        return repo.one(PROPOSAL+" WHERE p.booking_id=? AND p.status='PENDING'",booking);
    }
    @Transactional
    public Map<String,Object> propose(AuthPrincipal actor,String id,ProposalInput input){
        repo.lockSchedule();lifecycle.expireLocked();
        var booking=raw(actor,id,true);version(booking,input.version());
        require(actions(booking,true).contains("RESCHEDULE"),"当前预约不可改约");
        var slot=schedule.ownSlot(actor,input.proposedSlotId());
        requireOpen(slot);
        Instant start=(Instant)slot.get("startAt"),end=(Instant)slot.get("endAt");
        ensureNoOverlap((String)booking.get("studentId"),start,end,id);
        Instant expires=earlier(earlier(start,(Instant)booking.get("startAt")),Instant.now().plus(Duration.ofHours(proposalHours)));
        if("PENDING".equals(booking.get("status")))expires=earlier(expires,(Instant)booking.get("confirmExpiresAt"));
        require(expires.isAfter(Instant.now()),"改约响应时间已过期");
        String pid=id();
        repo.update("""
                INSERT INTO reschedule_proposal(id,booking_id,original_slot_id,proposed_slot_id,active_booking_id,active_proposed_slot_id,previous_booking_status,status,reason,expires_at,created_at)
                VALUES(?,?,?,?,?,?,?,'PENDING',?,?,?)
                """,pid,id,booking.get("slotId"),input.proposedSlotId(),id,input.proposedSlotId(),booking.get("status"),input.reason(),ts(expires),now());
        lifecycle.slotState(input.proposedSlotId(),"HELD");
        lifecycle.transition(id,(String)booking.get("status"),"RESCHEDULE_PROPOSED","PROPOSE_RESCHEDULE",actor.accountId(),input.reason());
        return detailLocked(actor,id,true);
    }
    @Transactional
    public Map<String,Object> respond(AuthPrincipal actor,String id,ProposalResponse input){
        repo.lockSchedule();lifecycle.expireLocked();
        var booking=raw(actor,id,false);version(booking,input.version());
        require("RESCHEDULE_PROPOSED".equals(booking.get("status")),"改约提议已失效");
        var proposal=pending(id);
        require(input.proposalId().equals(proposal.get("id")),"改约提议已变更");
        String candidate=(String)proposal.get("proposedSlotId");
        if(input.accept()){
            var slot=schedule.slot(candidate);
            require("HELD".equals(slot.get("status"))&&((Instant)slot.get("startAt")).isAfter(Instant.now()),"候选时段已失效");
            ensureNoOverlap(actor.studentId(),(Instant)slot.get("startAt"),(Instant)slot.get("endAt"),id);
            lifecycle.release((String)booking.get("slotId"));
            repo.update("UPDATE booking SET slot_id=?,active_slot_id=?,start_at=?,end_at=?,location=? WHERE id=?",
                    candidate,candidate,ts((Instant)slot.get("startAt")),ts((Instant)slot.get("endAt")),slot.get("location"),id);
            lifecycle.slotState(candidate,"BOOKED");lifecycle.finishProposal(input.proposalId(),"ACCEPTED");
            lifecycle.transition(id,"RESCHEDULE_PROPOSED","CONFIRMED","ACCEPT_RESCHEDULE",actor.accountId(),null);
        }else{
            lifecycle.release(candidate);lifecycle.finishProposal(input.proposalId(),"REJECTED");
            lifecycle.transition(id,"RESCHEDULE_PROPOSED",(String)proposal.get("previousBookingStatus"),"REJECT_RESCHEDULE",actor.accountId(),null);
        }
        return detailLocked(actor,id,false);
    }
    @Transactional
    public Map<String,Object> rate(AuthPrincipal actor,String id,Rating input){
        repo.lockSchedule();lifecycle.expireLocked();
        var booking=raw(actor,id,false);
        require("COMPLETED".equals(booking.get("status")),"仅完成的咨询可评价");
        var prior=repo.optional("SELECT id,booking_id bookingId,stars,comment,created_at createdAt FROM booking_rating WHERE booking_id=?",id);
        if(prior.isPresent()){
            if(((Number)prior.get().get("stars")).intValue()==input.stars()&&Objects.equals(prior.get().get("comment"),input.comment()))return prior.get();
            throw new BusinessException(ErrorCode.INVALID_STATE,"该咨询已评价",null);
        }
        String rating=id();
        repo.update("INSERT INTO booking_rating(id,booking_id,student_id,stars,comment,created_at) VALUES(?,?,?,?,?,?)",
                rating,id,actor.studentId(),input.stars(),input.comment(),now());
        lifecycle.history(id,"COMPLETED","COMPLETED","RATE",actor.accountId(),null);
        return repo.one("SELECT id,booking_id bookingId,stars,comment,created_at createdAt FROM booking_rating WHERE id=?",rating);
    }
    @Transactional
    public Map<String,Object> complete(AuthPrincipal actor,String id,Completion input){
        repo.lockSchedule();lifecycle.expireLocked();
        var booking=raw(actor,id,true);version(booking,input.version());
        require(actions(booking,true).contains("COMPLETE"),"请在线下咨询开始并实际完成后记录");
        NoteInput note=input.consultationNote();
        if(note.consultedAt().isAfter(Instant.now())||note.consultedAt().isBefore((Instant)booking.get("startAt")))
            throw new BusinessException(ErrorCode.INVALID_ARGUMENT,"实际咨询时间必须位于预约开始后且不能晚于当前时间",null);
        String noteId=id(),student=(String)booking.get("studentId");
        repo.update("""
                INSERT INTO consultation_note(id,booking_id,student_id,teacher_id,consulted_at,topic_category,content,recommendation,created_at,updated_at)
                VALUES(?,?,?,?,?,?,?,?,?,?)
                """,noteId,id,student,actor.teacherId(),ts(note.consultedAt()),note.topicCategory(),note.content(),note.recommendation(),now(),now());
        lifecycle.slotState((String)booking.get("slotId"),"COMPLETED");
        repo.update("UPDATE booking SET completed_at=? WHERE id=?",now(),id);
        lifecycle.transition(id,"CONFIRMED","COMPLETED","COMPLETE",actor.accountId(),null);
        String caseId=null;
        if(input.followUpRequired()){
            var followup=followups.ensureCase(actor,student,id,"咨询完成后继续跟进");
            caseId=(String)followup.get("id");
            if(input.followUp()!=null)followups.createTaskLocked(actor,caseId,input.followUp().scheduledAt(),input.followUp().purpose());
        }
        var result=detailLocked(actor,id,true);result.put("noteId",noteId);result.put("followUpCaseId",caseId);
        return result;
    }
}
