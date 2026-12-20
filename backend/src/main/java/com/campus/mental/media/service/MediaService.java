package com.campus.mental.media.service;

import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
import com.campus.mental.config.MediaProperties;
import com.campus.mental.media.MediaPurpose;
import com.campus.mental.media.dto.MediaInfo;
import com.campus.mental.media.dto.MediaRow;
import com.campus.mental.media.repository.MediaRepository;
import com.campus.mental.security.AuthPrincipal;
import com.campus.mental.security.TokenService;
import com.campus.mental.user.Role;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.HexFormat;
import java.util.UUID;

@Service
public class MediaService {
    private static final Logger LOGGER = LoggerFactory.getLogger(MediaService.class);
    private final MediaRepository repository;
    private final MediaInspector inspector;
    private final TokenService tokens;
    private final Path root;
    private final long ticketSeconds;

    public MediaService(MediaRepository repository, MediaInspector inspector, TokenService tokens, MediaProperties properties) {
        this.repository = repository;
        this.inspector = inspector;
        this.tokens = tokens;
        root = properties.storageDirectory().toAbsolutePath().normalize();
        ticketSeconds = properties.ticketSeconds();
    }

    @Transactional
    public MediaInfo upload(AuthPrincipal actor, MultipartFile file, MediaPurpose purpose) {
        verifyPurpose(actor, purpose);
        long max = purpose.audio() ? 15L * 1024 * 1024 : 5L * 1024 * 1024;
        if (file.isEmpty()) throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        if (file.getSize() > max) throw new BusinessException(ErrorCode.FILE_TOO_LARGE);
        Path temp = null;
        Path stored = null;
        try {
            Files.createDirectories(root);
            temp = Files.createTempFile(root, "upload-", ".tmp");
            file.transferTo(temp);
            var metadata = inspector.inspect(temp, purpose);
            String id = UUID.randomUUID().toString();
            String key = id + ".bin";
            stored = path(key);
            String checksum = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(Files.readAllBytes(temp)));
            Files.move(temp, stored, StandardCopyOption.REPLACE_EXISTING);
            temp = null;
            MediaInfo info = new MediaInfo(id, actor.accountId(), purpose, metadata.contentType(),
                    Files.size(stored), metadata.durationMs(), metadata.width(), metadata.height(),
                    "READY", null, false, Instant.now());
            repository.insert(new MediaRow(info, key, checksum));
            deleteOnRollback(stored);
            return info;
        } catch (BusinessException exception) {
            remove(stored);
            throw exception;
        } catch (Exception exception) {
            remove(stored);
            LOGGER.warn("Media upload failed: {}", exception.getClass().getSimpleName());
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "文件保存失败", null);
        } finally {
            remove(temp);
        }
    }

    public MediaInfo info(AuthPrincipal actor, String id) {
        MediaRow row = require(id, false);
        if (!mayAccessPrivate(actor, row) && !publicContent(row)) throw notFound();
        return row.info();
    }

    @Transactional
    public void requireOwnedAvatar(AuthPrincipal actor, String id) {
        MediaRow row = require(id, true);
        if (!owned(actor, row) || row.info().purpose() != MediaPurpose.AVATAR || !"READY".equals(row.info().status())) {
            throw new BusinessException(ErrorCode.INVALID_ARGUMENT, "头像文件不可使用", null);
        }
    }

    public MediaAccess access(AuthPrincipal actor, String id) {
        MediaRow row = require(id, false);
        boolean publiclyAccessible = publicContent(row);
        if (!publiclyAccessible && !mayAccessPrivate(actor, row)) throw notFound();
        if (!"READY".equals(row.info().status())) throw new BusinessException(ErrorCode.INVALID_STATE);
        Instant expires = Instant.now().plusSeconds(ticketSeconds);
        String ticket = tokens.mediaTicket(id, publiclyAccessible ? null : actor.sessionId(), expires);
        return new MediaAccess("/api/v1/media-content/" + id + "?ticket=" + ticket, expires, !publiclyAccessible);
    }

    public MediaRow download(AuthPrincipal actor, String id, String ticket) {
        Jwt claims;
        try {
            claims = tokens.decode(ticket, "media");
        } catch (JwtException | IllegalArgumentException exception) {
            throw notFound();
        }
        if (!id.equals(claims.getSubject())) throw notFound();
        MediaRow row = require(id, false);
        String sid = claims.getClaimAsString("sid");
        if (sid == null) {
            if (!publicContent(row)) throw notFound();
        } else if (actor == null || !sid.equals(actor.sessionId()) || !mayAccessPrivate(actor, row)) {
            throw notFound();
        }
        if (!"READY".equals(row.info().status()) || !Files.isRegularFile(path(row.storageKey()))) throw notFound();
        return row;
    }

    public Path path(String key) {
        Path file = root.resolve(key).normalize();
        if (!file.getParent().equals(root)) throw notFound();
        return file;
    }

    @Transactional
    public MediaInfo retry(AuthPrincipal actor, String id) {
        MediaRow row = require(id, true);
        if (!owned(actor, row)) throw notFound();
        if ("READY".equals(row.info().status())) return row.info();
        if (!"FAILED".equals(row.info().status()) || !row.info().retryable()) {
            throw new BusinessException(ErrorCode.INVALID_STATE, "该文件当前不可重试，请重新上传有效文件", null);
        }
        Path file = path(row.storageKey());
        if (!Files.isRegularFile(file)) throw new BusinessException(ErrorCode.NOT_FOUND);
        var metadata = inspector.inspect(file, row.info().purpose());
        try {
            repository.markReady(id, metadata.contentType(), Files.size(file), metadata.durationMs(),
                    metadata.width(), metadata.height());
        } catch (IOException exception) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "文件处理失败", null);
        }
        return require(id, false).info();
    }

    @Transactional
    public void delete(AuthPrincipal actor, String id) {
        MediaRow row = require(id, true);
        if (!owned(actor, row)) throw notFound();
        if (repository.referenced(id)) throw new BusinessException(ErrorCode.INVALID_STATE, "文件仍被业务引用", null);
        repository.delete(id);
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCommit() { remove(path(row.storageKey())); }
        });
    }

    private void deleteOnRollback(Path file) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCompletion(int status) {
                if (status != STATUS_COMMITTED) remove(file);
            }
        });
    }

    private MediaRow require(String id, boolean lock) {
        return repository.find(id, lock).orElseThrow(MediaService::notFound);
    }

    private boolean publicContent(MediaRow row) {
        return "READY".equals(row.info().status()) && (row.info().purpose() == MediaPurpose.AVATAR
                ? repository.linkedAvatar(row.info().id())
                : repository.linkedContent(row.info().id(), row.info().purpose(), false));
    }

    private boolean mayAccessPrivate(AuthPrincipal actor, MediaRow row) {
        return owned(actor, row) || actor != null && actor.role() == Role.ADMIN
                && row.info().purpose() == MediaPurpose.TREE_IMAGE
                && repository.linkedContent(row.info().id(), row.info().purpose(), true);
    }

    private static boolean owned(AuthPrincipal actor, MediaRow row) {
        return actor != null && actor.accountId().equals(row.info().uploaderAccountId());
    }

    private static void verifyPurpose(AuthPrincipal actor, MediaPurpose purpose) {
        boolean allowed = purpose == MediaPurpose.AVATAR
                || actor.role() == Role.STUDENT && (purpose == MediaPurpose.AI_VOICE
                || purpose == MediaPurpose.TREE_VOICE || purpose == MediaPurpose.TREE_IMAGE)
                || actor.role() == Role.TEACHER && purpose == MediaPurpose.ARTICLE_IMAGE;
        if (!allowed) throw new BusinessException(ErrorCode.FORBIDDEN);
    }

    private static BusinessException notFound() { return new BusinessException(ErrorCode.NOT_FOUND); }

    private static void remove(Path file) {
        if (file == null) return;
        try { Files.deleteIfExists(file); }
        catch (IOException exception) { LOGGER.warn("Could not remove media file: {}", exception.getClass().getSimpleName()); }
    }

    public record MediaAccess(String url, Instant expiresAt, boolean requiresAuthorization) {}
}
