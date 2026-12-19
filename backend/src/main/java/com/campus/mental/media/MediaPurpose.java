package com.campus.mental.media;

public enum MediaPurpose {
    AVATAR, TREE_IMAGE, TREE_VOICE, AI_VOICE, ARTICLE_IMAGE;

    public boolean audio() {
        return this == TREE_VOICE || this == AI_VOICE;
    }
}
