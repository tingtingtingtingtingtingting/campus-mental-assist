package com.campus.mental.content;

import jakarta.validation.constraints.*;
import java.util.List;

public final class ContentRequests {
    private ContentRequests() {}

    public record ArticleInput(@NotBlank @Size(max=200) String title,
                               @NotBlank @Size(max=1000) String summary,
                               @NotBlank @Size(max=128) String category,
                               @Pattern(regexp="ARTICLE|KNOWLEDGE") @NotNull String type,
                               @Size(max=10) List<@NotBlank @Size(max=40) String> tags,
                               Boolean featured,
                               String coverMediaId,
                               @NotNull @Size(max=50000) String content,
                               @Pattern(regexp="MARKDOWN|RICH_TEXT") @NotNull String contentFormat,
                               Long version) {}

    public record TreeInput(@NotNull @Size(max=2000) String content,
                            @Size(max=10) List<@NotBlank @Size(max=40) String> tags,
                            @Size(max=6) List<@NotBlank String> imageMediaIds,
                            String voiceMediaId,
                            @NotNull Boolean anonymous, Long version) {}

    public record CommentInput(@NotBlank @Size(max=500) String content) {}
    public record ViewInput(@NotBlank @Size(max=128) String clientViewId) {}
    public record Change(@NotNull @Positive Long version, @Size(max=500) String reason, String reportId) {}
    public record ReportInput(@Pattern(regexp="TREE_POST|TREE_REPLY|ARTICLE_COMMENT") @NotNull String targetType,
                              @NotBlank String targetId,
                              @NotBlank @Size(max=500) String reason,
                              @Size(max=500) String description) {}
    public record Resolve(@NotNull @Positive Long version,
                          @Pattern(regexp="RESOLVED|DISMISSED") @NotNull String result,
                          @NotBlank @Size(max=500) String reason,
                          @Pattern(regexp="HIDE|RESTORE") String moderationAction) {}
}
