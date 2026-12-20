package com.campus.mental.support;

import com.campus.mental.common.audit.AuditService;
import com.campus.mental.common.exception.*;
import com.campus.mental.security.AuthPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
import static com.campus.mental.support.SupportRepository.*;
import static com.campus.mental.support.SupportRequests.*;

@Service
public class EmergencySettingsService {
    private final SupportRepository repo;
    private final AuditService audit;
    public EmergencySettingsService(SupportRepository repo,AuditService audit){this.repo=repo;this.audit=audit;}

    private static final String SELECT="""
            SELECT ack_timeout_seconds ackTimeoutSeconds,public_contacts publicContacts,backup_contacts backupContacts,
                channels,service_description serviceDescription,version FROM emergency_settings WHERE id=1
            """;

    public List<Map<String,Object>> receivers(){
        return repo.list("""
                SELECT t.id,t.name,t.account_id accountId FROM teacher t JOIN account a ON a.id=t.account_id
                WHERE t.emergency_receiver=TRUE AND a.status='ACTIVE' ORDER BY t.name,t.id
                """);
    }
    public boolean isReceiver(String teacher){
        return repo.count("""
                SELECT COUNT(*) FROM teacher t JOIN account a ON a.id=t.account_id
                WHERE t.id=? AND t.emergency_receiver=TRUE AND a.status='ACTIVE'
                """,teacher)>0;
    }
    public Map<String,Object> settings(){
        var row=repo.one(SELECT);
        row.put("receiverCount",receivers().size());
        row.put("openRequestCount",repo.count("SELECT COUNT(*) FROM emergency_request WHERE status<>'CLOSED'"));
        row.put("overdueRequestCount",repo.count("SELECT COUNT(*) FROM emergency_request WHERE status='WAITING_ACK' AND escalated_at IS NOT NULL"));
        return row;
    }
    public Map<String,Object> publicOptions(){
        var row=repo.one(SELECT);
        return Map.of("publicContacts",row.get("publicContacts"),"serviceDescription",row.get("serviceDescription"),
                "requestEnabled",!receivers().isEmpty());
    }
    public long timeout(){return ((Number)repo.one(SELECT).get("ackTimeoutSeconds")).longValue();}

    @Transactional
    public Map<String,Object> update(AuthPrincipal actor,Settings input){
        var old=repo.one(SELECT+" FOR UPDATE");
        version(old,input.version());
        if(input.channels()!=null){
            if(input.channels().size()!=1||!"IN_APP".equals(input.channels().getFirst().type())||!input.channels().getFirst().enabled())
                throw new BusinessException(ErrorCode.INVALID_ARGUMENT,"当前可用通知渠道为站内消息，须保持启用",null);
        }
        validateContacts(input.publicContacts());
        validateContacts(input.backupContacts());
        repo.update("""
                UPDATE emergency_settings SET ack_timeout_seconds=?,public_contacts=?,backup_contacts=?,channels=?,
                    service_description=?,version=version+1 WHERE id=1
                """,input.ackTimeoutSeconds()==null?old.get("ackTimeoutSeconds"):input.ackTimeoutSeconds(),
                repo.encode(input.publicContacts()==null?old.get("publicContacts"):input.publicContacts()),
                repo.encode(input.backupContacts()==null?old.get("backupContacts"):input.backupContacts()),
                repo.encode(input.channels()==null?old.get("channels"):input.channels()),
                input.serviceDescription()==null?old.get("serviceDescription"):input.serviceDescription());
        audit.record(actor,"UPDATE","EMERGENCY_SETTINGS","1",null,"SUCCESS");
        return settings();
    }
    private void validateContacts(List<Contact> contacts){
        if(contacts==null)return;
        Set<String> ids=new HashSet<>();
        for(Contact contact:contacts){
            if(!ids.add(contact.id())||contact.phone()!=null&&!contact.phone().isBlank()&&!contact.phone().matches("[+0-9() -]{3,32}"))
                throw new BusinessException(ErrorCode.INVALID_ARGUMENT,"联系方式编号或电话号码无效",null);
        }
    }
}
