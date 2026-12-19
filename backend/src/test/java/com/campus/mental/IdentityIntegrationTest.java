package com.campus.mental;

import com.campus.mental.user.Role;
import com.campus.mental.user.dto.PeopleRequests.StudentCreate;
import com.campus.mental.user.repository.PeopleRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Map;
import java.util.UUID;
import javax.imageio.ImageIO;
import javax.sound.sampled.AudioFileFormat;
import javax.sound.sampled.AudioFormat;
import javax.sound.sampled.AudioInputStream;
import javax.sound.sampled.AudioSystem;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class IdentityIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired PeopleRepository people;
    @Autowired PasswordEncoder passwords;

    private final String prefix = "test_" + UUID.randomUUID().toString().substring(0, 8);
    private static final String PASSWORD = "CampusTest123";

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) throws Exception {
        registry.add("spring.datasource.url", () ->
                "jdbc:h2:mem:campus_identity;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1");
        registry.add("spring.datasource.username", () -> "sa");
        registry.add("spring.datasource.password", () -> "");
        var dir = Files.createTempDirectory("campus-media-test-");
        registry.add("campus.media.storage-directory", dir::toString);
    }

    @BeforeAll
    void fixtures() {
        people.insertAccount(prefix + "_admin", prefix + "_admin", passwords.encode(PASSWORD), Role.ADMIN);
        people.insertAdmin(prefix + "_admin", "测试管理员");
    }

    @Test
    void loginRefreshAndRoleIsolation() throws Exception {
        String account = prefix + "_s1";
        people.insertAccount(account, account, passwords.encode(PASSWORD), Role.STUDENT);
        people.insertStudent(account + "_id", account, new StudentCreate(account, PASSWORD, "测试学生",
                account + "_no", "计算机学院", "2024级", null));
        mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(body(Map.of("account", account, "password", PASSWORD, "clientType", "WEB"))))
                .andExpect(status().isForbidden());
        JsonNode login = login(account, PASSWORD, "MINI_PROGRAM");
        String token = login.get("accessToken").asText();
        String refresh = login.get("refreshToken").asText();
        mvc.perform(get("/api/v1/me").header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.role").value("STUDENT"))
                .andExpect(jsonPath("$.data.passwordHash").doesNotExist());
        mvc.perform(get("/api/v1/admin/students").header("Authorization", bearer(token)))
                .andExpect(status().isForbidden());
        String response = mvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                        .content(body(Map.of("refreshToken", refresh, "clientType", "MINI_PROGRAM"))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        JsonNode refreshed = json.readTree(response).get("data");
        assertThat(refreshed.get("refreshToken").asText()).isNotEqualTo(refresh);
        mvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                        .content(body(Map.of("refreshToken", refresh, "clientType", "MINI_PROGRAM"))))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/auth/change-password").header("Authorization", bearer(refreshed.get("accessToken").asText()))
                        .contentType(MediaType.APPLICATION_JSON).content(body(Map.of("currentPassword", PASSWORD, "newPassword", "CampusNew123"))))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/me").header("Authorization", bearer(token))).andExpect(status().isUnauthorized());
        login(account, "CampusNew123", "MINI_PROGRAM");
    }

    @Test
    void createsUpdatesAssignsAndDisablesAccounts() throws Exception {
        String admin = login(prefix + "_admin", PASSWORD, "WEB").get("accessToken").asText();
        String account = prefix + "_s2";
        JsonNode student = postAs(admin, "/api/v1/admin/students", Map.of("account", account,
                "initialPassword", PASSWORD, "name", "学生甲", "studentNumber", account,
                "college", "计算机学院", "grade", "2024级"));
        String studentId = student.get("id").asText();
        JsonNode teacher = postAs(admin, "/api/v1/admin/teachers", Map.of("account", prefix + "_teacher",
                "initialPassword", PASSWORD, "name", "教师甲", "employeeNumber", prefix + "_t",
                "specialties", java.util.List.of("压力管理"), "acceptingBookings", true, "emergencyReceiver", true));
        String teacherId = teacher.get("id").asText();
        JsonNode assignment = postAs(admin, "/api/v1/admin/student-assignments", Map.of("studentId", studentId,
                "teacherId", teacherId, "reason", "测试分配"));
        assertThat(assignment.get("teacherId").asText()).isEqualTo(teacherId);
        mvc.perform(patch("/api/v1/admin/students/" + studentId).header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON).content(body(Map.of("version", student.get("version").asLong(), "name", "学生乙"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.name").value("学生乙"));
        mvc.perform(patch("/api/v1/admin/students/" + studentId).header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON).content(body(Map.of("version", student.get("version").asLong(), "name", "学生丙"))))
                .andExpect(status().isConflict());
        JsonNode current = getAs(admin, "/api/v1/admin/students/" + studentId);
        String studentToken = login(account, PASSWORD, "MINI_PROGRAM").get("accessToken").asText();
        postAs(admin, "/api/v1/admin/students/" + studentId + "/status", Map.of("version", current.get("version").asLong(),
                "status", "DISABLED", "reason", "测试停用"));
        mvc.perform(get("/api/v1/me").header("Authorization", bearer(studentToken))).andExpect(status().isForbidden());
    }

    @Test
    void mediaOwnershipAndAvatarReference() throws Exception {
        String account = prefix + "_s3";
        people.insertAccount(account, account, passwords.encode(PASSWORD), Role.STUDENT);
        people.insertStudent(account + "_id", account, new StudentCreate(account, PASSWORD, "测试学生",
                account + "_no", "计算机学院", "2024级", null));
        String token = login(account, PASSWORD, "MINI_PROGRAM").get("accessToken").asText();
        String admin = login(prefix + "_admin", PASSWORD, "WEB").get("accessToken").asText();

        ByteArrayOutputStream image = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(16, 16, BufferedImage.TYPE_INT_RGB), "png", image);
        String mediaId = upload(token, "AVATAR", "avatar.png", image.toByteArray());
        JsonNode profile = getAs(token, "/api/v1/me");
        mvc.perform(patch("/api/v1/me/profile").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content(body(Map.of("version", profile.get("version").asLong(), "avatarMediaId", mediaId, "nickname", "小林"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.nickname").value("小林"));
        JsonNode access = getAs(token, "/api/v1/media/" + mediaId + "/access");
        assertThat(access.get("requiresAuthorization").asBoolean()).isFalse();
        mvc.perform(get(java.net.URI.create(access.get("url").asText()))).andExpect(status().isOk());
        mvc.perform(delete("/api/v1/media/" + mediaId).header("Authorization", bearer(token))).andExpect(status().isConflict());

        ByteArrayOutputStream audio = new ByteArrayOutputStream();
        byte[] pcm = new byte[16000];
        AudioFormat format = new AudioFormat(8000, 16, 1, true, false);
        try (AudioInputStream stream = new AudioInputStream(new ByteArrayInputStream(pcm), format, 8000)) {
            AudioSystem.write(stream, AudioFileFormat.Type.WAVE, audio);
        }
        String voiceId = upload(token, "AI_VOICE", "voice.wav", audio.toByteArray());
        mvc.perform(get("/api/v1/media/" + voiceId + "/access").header("Authorization", bearer(admin)))
                .andExpect(status().isNotFound());
        JsonNode voiceAccess = getAs(token, "/api/v1/media/" + voiceId + "/access");
        assertThat(voiceAccess.get("requiresAuthorization").asBoolean()).isTrue();
        mvc.perform(get(java.net.URI.create(voiceAccess.get("url").asText()))).andExpect(status().isNotFound());
        mvc.perform(get(java.net.URI.create(voiceAccess.get("url").asText())).header("Authorization", bearer(token)))
                .andExpect(status().isOk());
    }

    @Test
    void importIsValidatedAtomicAndIdempotent() throws Exception {
        String admin = login(prefix + "_admin", PASSWORD, "WEB").get("accessToken").asText();
        String csv = "account,initialPassword,name,studentNumber,college,grade,className\n" +
                prefix + "_import," + PASSWORD + ",导入学生," + prefix + "_import,计算机学院,2024级,1班\n";
        MockMultipartFile file = new MockMultipartFile("file", "students.csv", "text/csv", csv.getBytes(StandardCharsets.UTF_8));
        mvc.perform(multipart("/api/v1/admin/students/import").file(file).param("mode", "VALIDATE")
                .header("Authorization", bearer(admin))).andExpect(status().isOk()).andExpect(jsonPath("$.data.validCount").value(1));
        for (int i = 0; i < 2; i++) {
            mvc.perform(multipart("/api/v1/admin/students/import").file(file).param("mode", "COMMIT")
                            .header("Authorization", bearer(admin)).header("Idempotency-Key", prefix + "_import_key"))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.successCount").value(1));
        }
        assertThat(people.findByAccount(prefix + "_import")).isPresent();
    }

    private String upload(String token, String purpose, String name, byte[] bytes) throws Exception {
        String response = mvc.perform(multipart("/api/v1/media")
                        .file(new MockMultipartFile("file", name, "application/octet-stream", bytes)).param("purpose", purpose)
                        .header("Authorization", bearer(token))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return json.readTree(response).get("data").get("id").asText();
    }

    private JsonNode login(String account, String password, String client) throws Exception {
        String response = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(body(Map.of("account", account, "password", password, "clientType", client))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return json.readTree(response).get("data");
    }

    private JsonNode postAs(String token, String path, Map<String, Object> values) throws Exception {
        String response = mvc.perform(post(path).header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content(body(values)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return json.readTree(response).get("data");
    }

    private JsonNode getAs(String token, String path) throws Exception {
        return json.readTree(mvc.perform(get(path).header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).get("data");
    }

    private String body(Map<String, Object> values) throws Exception { return json.writeValueAsString(values); }
    private String bearer(String token) { return "Bearer " + token; }
}
