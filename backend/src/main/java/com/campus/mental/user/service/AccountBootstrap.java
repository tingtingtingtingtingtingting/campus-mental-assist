package com.campus.mental.user.service;

import com.campus.mental.common.security.Passwords;
import com.campus.mental.config.AuthProperties;
import com.campus.mental.user.Role;
import com.campus.mental.user.dto.PeopleRequests.StudentCreate;
import com.campus.mental.user.dto.PeopleRequests.TeacherCreate;
import com.campus.mental.user.repository.PeopleRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.UUID;

@Component
public class AccountBootstrap implements ApplicationRunner {
    private final PeopleRepository people;
    private final PasswordEncoder encoder;
    private final AuthProperties properties;
    private final Environment environment;

    public AccountBootstrap(PeopleRepository people, PasswordEncoder encoder, AuthProperties properties,
                            Environment environment) {
        this.people = people;
        this.encoder = encoder;
        this.properties = properties;
        this.environment = environment;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (environment.acceptsProfiles(Profiles.of("dev")) && properties.devAccountsEnabled()) {
            seedDevelopment();
            return;
        }
        String password = properties.bootstrapAdminPassword();
        if (password != null && !password.isBlank() && people.countRole(Role.ADMIN) == 0) {
            Passwords.validateNew(password);
            String id = UUID.randomUUID().toString();
            people.insertAccount(id, "admin", encoder.encode(password), Role.ADMIN);
            people.insertAdmin(id, "系统管理员");
        }
    }

    private void seedDevelopment() {
        String hash = encoder.encode("123456");
        if (people.findByAccount("admin").isEmpty()) {
            people.insertAccount("acc_dev_admin", "admin", hash, Role.ADMIN);
            people.insertAdmin("acc_dev_admin", "管理员");
        }
        seedTeacher("teacher", "tea_001", "张老师", "T001", List.of("情绪管理","人际关系"), hash);
        seedTeacher("teacher2", "tea_002", "李老师", "T002", List.of("学业压力","睡眠"), hash);
        seedTeacher("teacher3", "tea_003", "王老师", "T003", List.of("家庭沟通"), hash);
        seedStudent("student", "stu_001","林同学","202301001","计算机学院","2023级",hash);
        seedStudent("202302018", "stu_002","陈同学","202302018","文学院","2023级",hash);
        seedStudent("202401028", "stu_003","周同学","202401028","管理学院","2024级",hash);
        seedStudent("202203106", "stu_004","吴同学","202203106","外国语学院","2022级",hash);
        seedStudent("202404019", "stu_005","郑同学","202404019","艺术学院","2024级",hash);
    }

    private void seedTeacher(String account, String id, String name, String number, List<String> specialties, String hash) {
        if (people.findByAccount(account).isPresent()) return;
        String accountId = "acc_" + id;
        people.insertAccount(accountId, account, hash, Role.TEACHER);
        people.insertTeacher(id, accountId, new TeacherCreate(account, "", name, number, "心理教师", null,
                null, specialties, null, true, true));
    }

    private void seedStudent(String account, String id, String name, String number, String college, String grade, String hash) {
        if (people.findByAccount(account).isPresent()) return;
        String accountId = "acc_" + id;
        people.insertAccount(accountId, account, hash, Role.STUDENT);
        people.insertStudent(id, accountId, new StudentCreate(account, "", name, number, college, grade, null));
    }
}
