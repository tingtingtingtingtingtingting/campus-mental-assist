package com.campus.mental.consultation;

import com.campus.mental.support.NotificationService;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.util.*;
import static com.campus.mental.consultation.ConsultationRepository.*;

@Service
public class BookingLifecycle {
    private final ConsultationRepository repo;
    private final NotificationService notifications;
    public BookingLifecycle(ConsultationRepository repo,NotificationService notifications){
        this.repo=repo;
        this.notifications=notifications;
    }

    @Scheduled(fixedDelayString="${campus.consultation.expiry-check-ms:60000}")
    @Transactional
    public void expire(){
        repo.lockSchedule();
        expireLocked();
    }

    public void expireLocked(){
        Instant current=Instant.now();
        var proposals=repo.list("""
                SELECT p.id,p.booking_id bookingId,p.proposed_slot_id proposedSlotId,p.previous_booking_status previousStatus
                FROM reschedule_proposal p WHERE p.status='PENDING' AND p.expires_at<=?
                """,ts(current));
        for(var p:proposals){
            finishProposal((String)p.get("id"),"EXPIRED");
            release((String)p.get("proposedSlotId"));
            transition((String)p.get("bookingId"),"RESCHEDULE_PROPOSED",(String)p.get("previousStatus"),"RESCHEDULE_EXPIRED",null,"改约已超时");
        }
        var expired=repo.list("""
                SELECT id,slot_id slotId,status FROM booking
                WHERE status='PENDING' AND (confirm_expires_at<=? OR start_at<=?)
                """,ts(current),ts(current));
        for(var booking:expired){
            String id=(String)booking.get("id");
            release((String)booking.get("slotId"));
            transition(id,"PENDING","CANCELLED","CONFIRMATION_EXPIRED",null,"教师未在确认期限内处理");
        }
        repo.update("UPDATE availability_slot SET status='EXPIRED',updated_at=?,version=version+1 WHERE status='OPEN' AND start_at<=?",now(),ts(current));
    }

    public void slotState(String id,String state){
        repo.update("UPDATE availability_slot SET status=?,updated_at=?,version=version+1 WHERE id=?",state,now(),id);
    }

    public void release(String id){
        Map<String,Object> slot=repo.one("SELECT start_at startAt,status FROM availability_slot WHERE id=?",id);
        if("HELD".equals(slot.get("status"))||"BOOKED".equals(slot.get("status")))
            slotState(id,((Instant)slot.get("startAt")).isAfter(Instant.now())?"OPEN":"EXPIRED");
    }

    public void transition(String id,String from,String to,String action,String actor,String reason){
        boolean terminal=List.of("COMPLETED","CANCELLED","DECLINED","NO_SHOW").contains(to);
        repo.update("UPDATE booking SET status=?,active_slot_id=CASE WHEN ? THEN NULL ELSE slot_id END,updated_at=?,version=version+1 WHERE id=?",
                to,terminal,now(),id);
        history(id,from,to,action,actor,reason);
    }

    public void history(String id,String from,String to,String action,String actor,String reason){
        String historyId=id();
        repo.update("INSERT INTO booking_history(id,booking_id,from_status,to_status,action,actor_account_id,reason,created_at) VALUES(?,?,?,?,?,?,?,?)",
                historyId,id,from,to,action,actor,reason,now());
        var booking=repo.one("SELECT student_id studentId,teacher_id teacherId FROM booking WHERE id=?",id);
        String title=switch(action){
            case "SUBMIT"->"有新的咨询预约";
            case "CONFIRM"->"咨询预约已确认";
            case "DECLINE"->"咨询预约已拒绝";
            case "CANCEL","CONFIRMATION_EXPIRED"->"咨询预约已取消";
            case "PROPOSE_RESCHEDULE"->"有新的改约提议";
            case "ACCEPT_RESCHEDULE"->"改约已接受";
            case "REJECT_RESCHEDULE","RESCHEDULE_EXPIRED"->"改约提议已结束";
            case "COMPLETE"->"咨询已完成";
            case "RATE"->"咨询服务评价已提交";
            default->"咨询预约状态已更新";
        };
        String type=action.contains("RESCHEDULE")?"RESCHEDULE":"BOOKING";
        for(String account:List.of(notifications.studentAccount((String)booking.get("studentId")),
                notifications.teacherAccount((String)booking.get("teacherId")))){
            if(!Objects.equals(account,actor))notifications.publish(account,type,title,"请查看预约详情。",
                    "BOOKING",id,"BOOKING_HISTORY:"+historyId);
        }
    }

    public void finishProposal(String id,String state){
        repo.update("UPDATE reschedule_proposal SET status=?,active_booking_id=NULL,active_proposed_slot_id=NULL,responded_at=? WHERE id=? AND status='PENDING'",state,now(),id);
    }
}
