package com.campus.mental.consultation;

import com.campus.mental.common.api.*;
import com.campus.mental.common.exception.*;
import com.campus.mental.security.AuthPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.text.Normalizer;
import java.time.*;
import java.util.*;
import static com.campus.mental.consultation.ConsultationRepository.*;
import static com.campus.mental.consultation.ConsultationRequests.*;

@Service
public class ScheduleService {
    static final String SLOT_SELECT="""
            SELECT id,teacher_id teacherId,start_at startAt,end_at endAt,location,note,status,
                created_at createdAt,updated_at updatedAt,version
            """;
    private static final String TEACHER_SELECT="""
            SELECT t.id,t.name,t.title,t.experience_years experienceYears,t.avatar_media_id avatarMediaId,t.specialties,
                t.introduction,t.accepting_bookings acceptingBookings,
                (SELECT COUNT(*) FROM booking b WHERE b.teacher_id=t.id AND b.status='COMPLETED') completedBookingCount,
                (SELECT AVG(r.stars) FROM booking_rating r JOIN booking b ON b.id=r.booking_id WHERE b.teacher_id=t.id) ratingAverage,
                (SELECT COUNT(*) FROM booking_rating r JOIN booking b ON b.id=r.booking_id WHERE b.teacher_id=t.id) ratingCount
            """;
    private final ConsultationRepository repo;
    private final BookingLifecycle lifecycle;

    public ScheduleService(ConsultationRepository repo,BookingLifecycle lifecycle){this.repo=repo;this.lifecycle=lifecycle;}

    public Map<String,Object> slot(String id){return repo.one(SLOT_SELECT+" FROM availability_slot WHERE id=?",id);}
    public Map<String,Object> ownSlot(AuthPrincipal actor,String id){
        return repo.one(SLOT_SELECT+" FROM availability_slot WHERE id=? AND teacher_id=?",id,actor.teacherId());
    }
    public void requireTeacherAvailable(String teacher){
        repo.one("SELECT t.id FROM teacher t JOIN account a ON a.id=t.account_id WHERE t.id=? AND a.status='ACTIVE' AND t.accepting_bookings=TRUE",teacher);
    }
    public PageResult<Map<String,Object>> teachers(PageQuery page,String keyword,String specialty){
        Filter filter=new Filter().add("a.status='ACTIVE' AND t.accepting_bookings=TRUE");
        if(keyword!=null&&!keyword.isBlank())filter.add("(t.name LIKE ? OR t.title LIKE ?)","%"+keyword+"%","%"+keyword+"%");
        if(specialty!=null&&!specialty.isBlank())filter.add("t.specialties LIKE ?","%"+specialty+"%");
        return repo.page(TEACHER_SELECT,"FROM teacher t JOIN account a ON a.id=t.account_id",filter,"t.name,t.id",page);
    }
    @Transactional
    public List<Map<String, Object>> publicSlots(String teacher, LocalDate from, LocalDate to) {
        Filter filter = openSlots(teacher, from, to);
        requireTeacherAvailable(teacher);
        return repo.list(SLOT_SELECT + " FROM availability_slot s" + filter.sql()
                + " ORDER BY s.start_at,s.id", filter.values());
    }

    @Transactional
    public List<Map<String, Object>> findOpenSlots(String teacher, LocalDate from, LocalDate to) {
        Filter filter = openSlots(teacher, from, to);
        filter.add("a.status='ACTIVE' AND t.accepting_bookings=TRUE");
        return repo.list("""
                SELECT s.id, t.id teacherId, t.name teacherName, s.start_at startAt, s.end_at endAt, s.location
                FROM availability_slot s JOIN teacher t ON t.id=s.teacher_id JOIN account a ON a.id=t.account_id
                """ + filter.sql() + " ORDER BY s.start_at,s.id", filter.values());
    }

    private Filter openSlots(String teacher, LocalDate from, LocalDate to) {
        repo.lockSchedule();
        lifecycle.expireLocked();
        Filter filter = new Filter().add("s.status='OPEN' AND s.start_at>?", now()).optional("s.teacher_id=?", teacher);
        return ConsultationDates.filter(filter, "s.start_at", from, to);
    }

    @Transactional
    public PageResult<Map<String,Object>> staffSlots(AuthPrincipal actor,PageQuery page,LocalDate from,LocalDate to,String status){
        repo.lockSchedule();lifecycle.expireLocked();
        Filter filter=ConsultationDates.filter(new Filter().add("teacher_id=?",actor.teacherId()).optional("status=?",status),"start_at",from,to);
        return repo.page(SLOT_SELECT,"FROM availability_slot",filter,"start_at,id",page);
    }
    @Transactional
    public Map<String,Object> create(AuthPrincipal actor,SlotInput input){
        return createBatch(actor,List.of(input)).getFirst();
    }
    @Transactional
    public List<Map<String,Object>> createBatch(AuthPrincipal actor,List<SlotInput> inputs){
        repo.lockSchedule();lifecycle.expireLocked();
        requireTeacherAvailable(actor.teacherId());
        List<Map<String,Object>> result=new ArrayList<>();
        for(SlotInput input:inputs){
            validate(actor.teacherId(),input,null);
            String id=id();
            repo.update("""
                    INSERT INTO availability_slot(id,teacher_id,start_at,end_at,location,location_key,note,status,created_at,updated_at)
                    VALUES(?,?,?,?,?,?,?,'OPEN',?,?)
                    """,id,actor.teacherId(),ts(input.startAt()),ts(input.endAt()),input.location().trim(),locationKey(input.location()),input.note(),now(),now());
            result.add(slot(id));
        }
        return result;
    }
    private void validate(String teacher,SlotInput input,String excluded){
        if(!input.startAt().isAfter(Instant.now())||!input.endAt().isAfter(input.startAt())||input.location()==null||input.location().isBlank()
                ||input.location().length()>200|| input.note()!=null&&input.note().length()>500)
            throw new BusinessException(ErrorCode.INVALID_ARGUMENT,"请输入有效的未来起止时间和地点",null);
        String query="""
                SELECT COUNT(*) FROM availability_slot WHERE status IN ('OPEN','HELD','BOOKED')
                AND (teacher_id=? OR location_key=?) AND start_at<? AND end_at>?
                """;
        long conflicts=excluded==null?repo.count(query,teacher,locationKey(input.location()),ts(input.endAt()),ts(input.startAt()))
                :repo.count(query+" AND id<>?",teacher,locationKey(input.location()),ts(input.endAt()),ts(input.startAt()),excluded);
        require(conflicts==0,"时段与教师或咨询地点的现有安排冲突");
    }
    private String locationKey(String value){
        return Normalizer.normalize(value,Normalizer.Form.NFKC).replaceAll("[\\s\\p{Z}]+","").toLowerCase(Locale.ROOT);
    }
    @Transactional
    public Map<String,Object> patch(AuthPrincipal actor,String id,SlotPatch patch){
        return patchBatch(actor,List.of(new SlotPatch(id,patch.version(),patch.startAt(),patch.endAt(),patch.location(),patch.note()))).getFirst();
    }
    @Transactional
    public List<Map<String,Object>> patchBatch(AuthPrincipal actor,List<SlotPatch> patches){
        repo.lockSchedule();lifecycle.expireLocked();
        Set<String> ids=new HashSet<>();
        Map<String,SlotInput> next=new LinkedHashMap<>();
        for(SlotPatch patch:patches){
            if(!ids.add(patch.id()))throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
            var row=ownSlot(actor,patch.id());
            version(row,patch.version());
            require("OPEN".equals(row.get("status")),"仅空闲时段可编辑");
            next.put(patch.id(),new SlotInput(patch.startAt()==null?(Instant)row.get("startAt"):patch.startAt(),
                    patch.endAt()==null?(Instant)row.get("endAt"):patch.endAt(),patch.location()==null?(String)row.get("location"):patch.location(),
                    patch.note()==null?(String)row.get("note"):patch.note()));
        }
        // Temporarily exclude all edited rows while validating an atomic batch.
        for(String id:ids)repo.update("UPDATE availability_slot SET status='CLOSED' WHERE id=?",id);
        List<Map<String,Object>> result=new ArrayList<>();
        for(var entry:next.entrySet()){
            SlotInput input=entry.getValue();
            validate(actor.teacherId(),input,entry.getKey());
            repo.update("UPDATE availability_slot SET start_at=?,end_at=?,location=?,location_key=?,note=?,status='OPEN',updated_at=?,version=version+1 WHERE id=?",
                    ts(input.startAt()),ts(input.endAt()),input.location().trim(),locationKey(input.location()),input.note(),now(),entry.getKey());
            result.add(slot(entry.getKey()));
        }
        return result;
    }
    @Transactional
    public Map<String,Object> close(AuthPrincipal actor,String id,Action input){
        repo.lockSchedule();lifecycle.expireLocked();
        var row=ownSlot(actor,id);version(row,input.version());
        require("OPEN".equals(row.get("status")),"仅空闲时段可关闭");
        lifecycle.slotState(id,"CLOSED");
        return slot(id);
    }
}
