# 高校心理辅助系统 Java 后端

当前已实现第 1–5 阶段，并新增第六阶段紧急求助、问题反馈和站内通知接口，与 [后端接口设计文档](product_document/后端接口设计文档.md) 及 [后端开发实施规划](product_document/后端开发实施规划.md) 配套。物理表见 [数据库设计文档](product_document/数据库设计文档.md)。

## 开发环境

- Java 21
- Maven Wrapper（固定 Maven 3.9.11）
- MySQL 8.0（InnoDB、utf8mb4）
- Spring Boot 3.5、Spring Security、MyBatis-Plus、Flyway、OpenAPI

## 配置与启动

在 backend 项目目录打开终端，使用已安装的 JDK 21：

```powershell
$env:JAVA_HOME = 'D:\develop\jdk-21'
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
.\mvnw.cmd -v
```

由有建库权限的 MySQL 用户执行 `sql/create-databases.sql`，创建唯一的项目 MySQL 业务库 `campus_mental_assist`。数据库默认字符集 utf8mb4，JDBC 会话时区 UTC。

复制 `config/application-local.example.yml` 为 `config/application-local.yml`，填写本地连接信息。该实际配置文件已被 Git 忽略；其他环境可通过 DB_URL、DB_USERNAME、DB_PASSWORD 环境变量配置（使用环境变量时删除本地配置文件或在独立环境运行）。

```powershell
.\mvnw.cmd clean test
.\mvnw.cmd spring-boot:run
```

开发服务默认仅绑定 127.0.0.1:8080。健康接口 GET /api/v1/health 含数据库查询；OpenAPI 调试页面 http://127.0.0.1:8080/swagger-ui/index.html，JSON http://127.0.0.1:8080/v3/api-docs。dev 配置允许本地 Web 前端 5173 跨域；prod 配置关闭接口文档、默认不开放跨域。

当前已实现真实账号、JWT、三角色授权、人员管理、受控文件及内容管理接口。Flyway 启动时迁移公共基础表、账号、会话、人员、文件表和内容表。开发环境账号：admin（管理员）、teacher/teacher2/teacher3（教师）、student（学生），初始开发密码为 123456。后续阶段添加对应业务服务及迁移。未实现的业务接口不返回虚假的成功数据。

## 测试

自动化测试仅使用 H2 临时内存数据库（MySQL 兼容模式）执行迁移及接口验证。无需创建第二个 MySQL 库，测试结束后内存数据自动释放。

开发时不要将 MySQL 密码、令牌、模型 API Key 或本地配置提交到仓库。

## 已验证的启动结果

- 本机真实 MySQL 业务库已完成 Flyway V1、V2，开发环境实际连接信息由被 Git 忽略的本地配置文件读取。
- 自动化测试默认使用 H2 内存库，第二阶段共 14 项后端测试通过。
- 可执行 JAR：target/campus-mental-assist-0.1.0-SNAPSHOT.jar。完成打包后也可直接用 JDK 21 运行该文件（在 backend 目录启动）。
