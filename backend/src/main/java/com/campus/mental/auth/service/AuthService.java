package com.campus.mental.auth.service;

import com.campus.mental.auth.dto.AuthRequests;
import com.campus.mental.auth.dto.AuthRequests.ClientType;
import com.campus.mental.auth.dto.SessionRecord;
import com.campus.mental.auth.repository.LoginAttemptRepository;
import com.campus.mental.auth.repository.SessionRepository;
import com.campus.mental.auth.vo.LoginResult;
import com.campus.mental.common.audit.AuditService;
import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
import com.campus.mental.common.security.Passwords;
import com.campus.mental.common.security.Secrets;
import com.campus.mental.config.AuthProperties;
import com.campus.mental.security.AuthPrincipal;
import com.campus.mental.security.TokenService;
import com.campus.mental.user.Role;
import com.campus.mental.user.dto.Person;
import com.campus.mental.user.repository.PeopleRepository;
import com.campus.mental.user.vo.ProfileView;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

@Service
public class AuthService {
    private final PeopleRepository people;
    private final SessionRepository sessions;
    private final LoginAttemptRepository attempts;
    private final PasswordEncoder passwords;
    private final TokenService tokens;
    private final AuditService audit;
    private final AuthProperties properties;
    private final String dummyHash;

    public AuthService(PeopleRepository people, SessionRepository sessions, LoginAttemptRepository attempts,
                       PasswordEncoder passwords, TokenService tokens, AuditService audit, AuthProperties properties) {
        this.people = people;
        this.sessions = sessions;
        this.attempts = attempts;
        this.passwords = passwords;
        this.tokens = tokens;
        this.audit = audit;
        this.properties = properties;
        dummyHash = passwords.encode(Secrets.randomToken());
    }

    @Transactional(noRollbackFor = BusinessException.class)
    public LoginResult login(AuthRequests.Login input) {
        Instant now = Instant.now();
        String account = input.account().trim();
        String key = Secrets.sha256(account);
        var attempt = attempts.lock(key, now);
        if (attempt.blockedAt(now)) throw new BusinessException(ErrorCode.RATE_LIMITED);
        Person person = people.findByAccount(account).map(p -> people.lockAccount(p.accountId())).orElse(null);
        String hash = person == null ? dummyHash : person.passwordHash();
        if (!Passwords.canVerify(input.password()) || !passwords.matches(input.password(), hash) || person == null) {
            attempts.fail(key, attempt, now);
            throw new BusinessException(ErrorCode.INVALID_CREDENTIALS);
        }
        if (!"ACTIVE".equals(person.status())) throw new BusinessException(ErrorCode.ACCOUNT_DISABLED);
        validateClient(person, input.clientType());
        attempts.clear(key, now);
        String refresh = Secrets.randomToken();
        SessionRecord record = new SessionRecord(UUID.randomUUID().toString(), person.accountId(),
                Secrets.sha256(refresh), person.credentialVersion(), input.clientType(),
                now.plusSeconds(properties.refreshSeconds()), null);
        sessions.insert(record, now);
        people.updateLoginTime(person.accountId(), now);
        audit.record(AuthPrincipal.from(person, record.id()), "LOGIN", "ACCOUNT", person.accountId(), null, "SUCCESS");
        return result(people.requireAccount(person.accountId()), record, refresh, now);
    }

    @Transactional
    public LoginResult refresh(AuthRequests.Refresh input) {
        Instant now = Instant.now();
        String hash = Secrets.sha256(input.refreshToken());
        SessionRecord found = sessions.findByRefreshHash(hash).orElseThrow(AuthService::invalidSession);
        Person person = people.lockAccount(found.accountId());
        SessionRecord current = sessions.find(found.id(), true).orElseThrow(AuthService::invalidSession);
        if (!hash.equals(current.refreshTokenHash()) || current.clientType() != input.clientType()) {
            throw invalidSession();
        }
        validateSession(person, current, now);
        validateClient(person, current.clientType());
        String next = Secrets.randomToken();
        sessions.rotate(current.id(), Secrets.sha256(next));
        return result(person, current, next, now);
    }

    @Transactional(readOnly = true)
    public AuthPrincipal authenticate(String token) {
        Jwt jwt = tokens.decode(token, "access");
        Person person = people.findByAccountId(jwt.getSubject()).orElseThrow(AuthService::invalidSession);
        String sid = jwt.getClaimAsString("sid");
        if (sid == null) throw invalidSession();
        SessionRecord record = sessions.find(sid, false).orElseThrow(AuthService::invalidSession);
        if (!record.accountId().equals(person.accountId()) ||
                !Long.toString(person.credentialVersion()).equals(jwt.getClaimAsString("cv"))) {
            throw invalidSession();
        }
        validateSession(person, record, Instant.now());
        validateClient(person, record.clientType());
        return AuthPrincipal.from(person, record.id());
    }

    @Transactional
    public void logout(AuthPrincipal actor) {
        people.lockAccount(actor.accountId());
        sessions.revoke(actor.sessionId(), Instant.now());
        audit.record(actor, "LOGOUT", "ACCOUNT", actor.accountId(), null, "SUCCESS");
    }

    @Transactional
    public void changePassword(AuthPrincipal actor, AuthRequests.ChangePassword input) {
        Person person = people.lockAccount(actor.accountId());
        SessionRecord session = sessions.find(actor.sessionId(), true).orElseThrow(AuthService::invalidSession);
        validateSession(person, session, Instant.now());
        if (!Passwords.canVerify(input.currentPassword()) || !passwords.matches(input.currentPassword(), person.passwordHash())) {
            throw new BusinessException(ErrorCode.INVALID_CREDENTIALS);
        }
        Passwords.validateNew(input.newPassword());
        if (passwords.matches(input.newPassword(), person.passwordHash())) {
            throw new BusinessException(ErrorCode.INVALID_ARGUMENT, "新密码不能与原密码相同", null);
        }
        people.updatePassword(person.accountId(), passwords.encode(input.newPassword()));
        people.revokeSessions(person.accountId(), Instant.now());
        audit.record(actor, "CHANGE_PASSWORD", "ACCOUNT", person.accountId(), null, "SUCCESS");
    }

    private LoginResult result(Person person, SessionRecord session, String refresh, Instant now) {
        Instant accessExpiry = now.plusSeconds(properties.accessSeconds());
        if (accessExpiry.isAfter(session.expiresAt())) accessExpiry = session.expiresAt();
        return new LoginResult(tokens.accessToken(person, session.id(), accessExpiry),
                Duration.between(now, accessExpiry).toSeconds(), refresh,
                Duration.between(now, session.expiresAt()).toSeconds(), person.role(), person.accountId(),
                person.studentId(), person.teacherId(), ProfileView.from(person));
    }

    private static void validateClient(Person person, ClientType client) {
        if ((client == ClientType.MINI_PROGRAM) != (person.role() == Role.STUDENT)
                || person.role() == Role.STUDENT && person.studentId() == null
                || person.role() == Role.TEACHER && person.teacherId() == null) {
            throw new BusinessException(ErrorCode.FORBIDDEN, "该账号不能登录当前客户端", null);
        }
    }

    private static void validateSession(Person person, SessionRecord session, Instant now) {
        if (!"ACTIVE".equals(person.status())) throw new BusinessException(ErrorCode.ACCOUNT_DISABLED);
        if (!session.activeAt(now) || session.credentialVersion() != person.credentialVersion()) throw invalidSession();
    }

    private static BusinessException invalidSession() {
        return new BusinessException(ErrorCode.TOKEN_EXPIRED);
    }
}
