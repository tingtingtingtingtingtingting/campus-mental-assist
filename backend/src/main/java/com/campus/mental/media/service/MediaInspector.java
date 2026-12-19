package com.campus.mental.media.service;

import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
import com.campus.mental.media.MediaPurpose;
import com.mpatric.mp3agic.Mp3File;
import org.springframework.stereotype.Component;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import javax.sound.sampled.AudioSystem;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Iterator;
import java.util.Locale;

@Component
public class MediaInspector {
    public MediaMetadata inspect(Path path, MediaPurpose purpose) {
        try {
            long size = Files.size(path);
            long max = purpose.audio() ? 15L * 1024 * 1024 : 5L * 1024 * 1024;
            if (size <= 0) throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
            if (size > max) throw new BusinessException(ErrorCode.FILE_TOO_LARGE);
            return purpose.audio() ? audio(path, purpose) : image(path);
        } catch (BusinessException exception) {
            throw exception;
        } catch (Exception exception) {
            throw new BusinessException(ErrorCode.UNSUPPORTED_MEDIA_TYPE, "文件格式不支持或内容损坏", null);
        }
    }

    private MediaMetadata image(Path path) throws Exception {
        try (ImageInputStream stream = ImageIO.createImageInputStream(path.toFile())) {
            if (stream == null) throw new BusinessException(ErrorCode.UNSUPPORTED_MEDIA_TYPE);
            Iterator<ImageReader> readers = ImageIO.getImageReaders(stream);
            if (!readers.hasNext()) throw new BusinessException(ErrorCode.UNSUPPORTED_MEDIA_TYPE);
            ImageReader reader = readers.next();
            try {
                reader.setInput(stream);
                String format = reader.getFormatName().toLowerCase(Locale.ROOT);
                String type = switch (format) {
                    case "png" -> "image/png";
                    case "jpeg", "jpg" -> "image/jpeg";
                    case "gif" -> "image/gif";
                    default -> throw new BusinessException(ErrorCode.UNSUPPORTED_MEDIA_TYPE);
                };
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                if (width <= 0 || height <= 0 || width > 4096 || height > 4096) {
                    throw new BusinessException(ErrorCode.INVALID_ARGUMENT, "图片尺寸超过 4096×4096", null);
                }
                if (reader.read(0) == null) throw new BusinessException(ErrorCode.UNSUPPORTED_MEDIA_TYPE);
                return new MediaMetadata(type, null, width, height);
            } finally {
                reader.dispose();
            }
        }
    }

    private MediaMetadata audio(Path path, MediaPurpose purpose) throws Exception {
        byte[] header;
        try (var stream = Files.newInputStream(path)) {
            header = stream.readNBytes(12);
        }
        long duration;
        String type;
        if (header.length >= 12 && new String(header, 0, 4, java.nio.charset.StandardCharsets.US_ASCII).equals("RIFF")
                && new String(header, 8, 4, java.nio.charset.StandardCharsets.US_ASCII).equals("WAVE")) {
            try (var stream = AudioSystem.getAudioInputStream(path.toFile())) {
                double rate = stream.getFormat().getFrameRate();
                if (rate <= 0 || stream.getFrameLength() <= 0) throw new BusinessException(ErrorCode.UNSUPPORTED_MEDIA_TYPE);
                duration = Math.round(stream.getFrameLength() * 1000.0 / rate);
                type = "audio/wav";
            }
        } else {
            Mp3File mp3 = new Mp3File(path.toString());
            duration = mp3.getLengthInMilliseconds();
            type = "audio/mpeg";
        }
        long maxDuration = purpose == MediaPurpose.TREE_VOICE ? 60_000 : 180_000;
        if (duration <= 0 || duration > maxDuration) {
            throw new BusinessException(ErrorCode.INVALID_ARGUMENT, "语音时长超出允许范围", null);
        }
        return new MediaMetadata(type, duration, null, null);
    }

    public record MediaMetadata(String contentType, Long durationMs, Integer width, Integer height) {}
}
