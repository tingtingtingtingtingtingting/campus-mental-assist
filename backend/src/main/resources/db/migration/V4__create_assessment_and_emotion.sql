CREATE TABLE scale (
    id VARCHAR(64) PRIMARY KEY,
    code VARCHAR(64) NOT NULL UNIQUE,
    title VARCHAR(200) NOT NULL,
    category VARCHAR(64) NOT NULL,
    description VARCHAR(2000) NOT NULL,
    time_estimate VARCHAR(64),
    icon VARCHAR(32),
    color VARCHAR(32),
    status VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    current_version_id VARCHAR(64),
    question_count INT NOT NULL DEFAULT 0,
    version BIGINT NOT NULL DEFAULT 1
);
CREATE TABLE scale_version (
    id VARCHAR(64) PRIMARY KEY,
    scale_id VARCHAR(64) NOT NULL,
    version_number INT NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    min_score INT NOT NULL DEFAULT 0,
    max_score INT NOT NULL DEFAULT 0,
    questions JSON NOT NULL,
    scoring_rule JSON NOT NULL,
    review_reference VARCHAR(2000),
    published_at DATETIME(3),
    version BIGINT NOT NULL DEFAULT 1,
    UNIQUE KEY uk_scale_version (scale_id,version_number),
    FOREIGN KEY (scale_id) REFERENCES scale(id)
);
ALTER TABLE scale ADD CONSTRAINT fk_scale_current_version FOREIGN KEY (current_version_id) REFERENCES scale_version(id);

CREATE TABLE assessment (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    scale_id VARCHAR(64) NOT NULL,
    scale_version_id VARCHAR(64) NOT NULL,
    scale_title VARCHAR(200) NOT NULL,
    submitted_at DATETIME(3) NOT NULL,
    score INT NOT NULL,
    min_score INT NOT NULL,
    max_score INT NOT NULL,
    result_code VARCHAR(64) NOT NULL,
    result_label VARCHAR(128) NOT NULL,
    interpretation TEXT NOT NULL,
    suggestion TEXT NOT NULL,
    dimension_scores JSON NOT NULL,
    request_key VARCHAR(128) NOT NULL,
    request_hash CHAR(64) NOT NULL,
    FOREIGN KEY (student_id) REFERENCES student(id),
    FOREIGN KEY (scale_id) REFERENCES scale(id),
    FOREIGN KEY (scale_version_id) REFERENCES scale_version(id),
    UNIQUE KEY uk_assessment_request (student_id,request_key),
    INDEX idx_assessment_student (student_id,submitted_at),
    INDEX idx_assessment_scale (scale_version_id,submitted_at)
);
CREATE TABLE assessment_answer (
    assessment_id VARCHAR(64) NOT NULL,
    question_id VARCHAR(64) NOT NULL,
    option_id VARCHAR(64) NOT NULL,
    PRIMARY KEY (assessment_id,question_id),
    FOREIGN KEY (assessment_id) REFERENCES assessment(id)
);
CREATE TABLE mood_report (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    report_date DATE NOT NULL,
    mood VARCHAR(32) NOT NULL,
    stress_level INT,
    sleep_status VARCHAR(32),
    note VARCHAR(120),
    status VARCHAR(32) NOT NULL,
    created_at DATETIME(3) NOT NULL,
    updated_at DATETIME(3) NOT NULL,
    version BIGINT NOT NULL DEFAULT 1,
    FOREIGN KEY (student_id) REFERENCES student(id),
    UNIQUE KEY uk_mood_daily (student_id,report_date),
    CHECK (stress_level BETWEEN 1 AND 5)
);
CREATE TABLE emotion_record (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    source VARCHAR(32) NOT NULL,
    source_record_id VARCHAR(64) NOT NULL,
    recorded_at DATETIME(3) NOT NULL,
    label VARCHAR(64),
    intensity DECIMAL(4,2),
    modality VARCHAR(32),
    model_version VARCHAR(128),
    mapping_version VARCHAR(128),
    visibility VARCHAR(32) NOT NULL DEFAULT 'STUDENT_AND_TEACHER',
    summary VARCHAR(1000) NOT NULL,
    created_at DATETIME(3) NOT NULL,
    updated_at DATETIME(3) NOT NULL,
    version BIGINT NOT NULL DEFAULT 1,
    FOREIGN KEY (student_id) REFERENCES student(id),
    UNIQUE KEY uk_emotion_source (student_id,source,source_record_id),
    INDEX idx_emotion_student (student_id,recorded_at),
    INDEX idx_emotion_visible (visibility,student_id,recorded_at)
);
CREATE TABLE teacher_observation (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    teacher_id VARCHAR(64) NOT NULL,
    text VARCHAR(1000) NOT NULL,
    created_at DATETIME(3) NOT NULL,
    FOREIGN KEY (student_id) REFERENCES student(id),
    FOREIGN KEY (teacher_id) REFERENCES teacher(id),
    INDEX idx_observation_owner (teacher_id,student_id,created_at)
);

-- Existing preview catalog is imported for administrator review. No clinical approval is inferred.
INSERT INTO scale(id,code,title,category,description,time_estimate,icon,color,status,question_count) VALUES('SAS','SAS','焦虑自评量表（SAS）','情绪','用于评估焦虑状态的标准化工具，帮助您了解当前的焦虑水平','3-5分钟','😰','#FF6B6B','DRAFT',20);
INSERT INTO scale(id,code,title,category,description,time_estimate,icon,color,status,question_count) VALUES('PHQ-9','PHQ-9','抑郁自评量表（PHQ-9）','情绪','国际通用的抑郁筛查量表，快速评估您的抑郁程度','2-3分钟','😢','#4ECDC4','DRAFT',9);
INSERT INTO scale(id,code,title,category,description,time_estimate,icon,color,status,question_count) VALUES('GAD-7','GAD-7','广泛性焦虑量表（GAD-7）','焦虑','专门评估广泛性焦虑障碍的筛查工具','2分钟','😨','#FFE66D','DRAFT',7);
INSERT INTO scale(id,code,title,category,description,time_estimate,icon,color,status,question_count) VALUES('SDS','SDS','抑郁自评量表（SDS）','情绪','评估抑郁情绪的严重程度和症状分布','3-5分钟','🌧️','#95E1D3','DRAFT',20);
INSERT INTO scale(id,code,title,category,description,time_estimate,icon,color,status,question_count) VALUES('PSS','PSS','压力知觉量表（PSS）','压力','评估您近期感受到的压力水平','2-3分钟','⚡','#DDA0DD','DRAFT',10);
INSERT INTO scale(id,code,title,category,description,time_estimate,icon,color,status,question_count) VALUES('PSQI','PSQI','睡眠质量指数量表（PSQI）','睡眠','评估睡眠质量、入睡时间、睡眠效率等多个维度','3-5分钟','🌙','#6C5CE7','DRAFT',18);
INSERT INTO scale(id,code,title,category,description,time_estimate,icon,color,status,question_count) VALUES('SCL-90','SCL-90','症状自评量表（SCL-90）','综合','全面的心理健康评估工具，涵盖多个心理症状维度','15-20分钟','🧠','#A8E6CF','DRAFT',90);
INSERT INTO scale(id,code,title,category,description,time_estimate,icon,color,status,question_count) VALUES('LSAS','LSAS','社交焦虑量表（LSAS）','人际','评估社交场合中的焦虑和回避程度','5-8分钟','👥','#74B9FF','DRAFT',24);
INSERT INTO scale_version(id,scale_id,version_number,status,min_score,max_score,questions,scoring_rule) VALUES('preview_SAS_v1','SAS','1','DRAFT',20,80,'[{"id":"1","text":"我觉得比平时容易紧张和着急","dimensionCode":null,"options":[{"id":"1","label":"没有或很少时间","score":1},{"id":"2","label":"小部分时间","score":2},{"id":"3","label":"相当多时间","score":3},{"id":"4","label":"绝大部分或全部时间","score":4}]},{"id":"2","text":"我无缘无故地感到害怕","dimensionCode":null,"options":[{"id":"1","label":"没有或很少时间","score":1},{"id":"2","label":"小部分时间","score":2},{"id":"3","label":"相当多时间","score":3},{"id":"4","label":"绝大部分或全部时间","score":4}]},{"id":"3","text":"我容易心里烦乱或觉得惊恐","dimensionCode":null,"options":[{"id":"1","label":"没有或很少时间","score":1},{"id":"2","label":"小部分时间","score":2},{"id":"3","label":"相当多时间","score":3},{"id":"4","label":"绝大部分或全部时间","score":4}]},{"id":"4","text":"我觉得我可能将要发疯","dimensionCode":null,"options":[{"id":"1","label":"没有或很少时间","score":1},{"id":"2","label":"小部分时间","score":2},{"id":"3","label":"相当多时间","score":3},{"id":"4","label":"绝大部分或全部时间","score":4}]},{"id":"5","text":"我觉得一切都很好，也不会发生什么不幸","dimensionCode":null,"options":[{"id":"1","label":"没有或很少时间","score":4},{"id":"2","label":"小部分时间","score":3},{"id":"3","label":"相当多时间","score":2},{"id":"4","label":"绝大部分或全部时间","score":1}]},{"id":"6","text":"我手脚发抖打颤","dimensionCode":null,"options":[{"id":"1","label":"没有或很少时间","score":1},{"id":"2","label":"小部分时间","score":2},{"id":"3","label":"相当多时间","score":3},{"id":"4","label":"绝大部分或全部时间","score":4}]},{"id":"7","text":"我因为头痛、头颈痛和背痛而苦恼","dimensionCode":null,"options":[{"id":"1","label":"没有或很少时间","score":1},{"id":"2","label":"小部分时间","score":2},{"id":"3","label":"相当多时间","score":3},{"id":"4","label":"绝大部分或全部时间","score":4}]},{"id":"8","text":"我感觉容易衰弱和疲乏","dimensionCode":null,"options":[{"id":"1","label":"没有或很少时间","score":1},{"id":"2","label":"小部分时间","score":2},{"id":"3","label":"相当多时间","score":3},{"id":"4","label":"绝大部分或全部时间","score":4}]},{"id":"9","text":"我觉得心平气和，并且容易安静坐着","dimensionCode":null,"options":[{"id":"1","label":"没有或很少时间","score":4},{"id":"2","label":"小部分时间","score":3},{"id":"3","label":"相当多时间","score":2},{"id":"4","label":"绝大部分或全部时间","score":1}]},{"id":"10","text":"我觉得心跳得很快","dimensionCode":null,"options":[{"id":"1","label":"没有或很少时间","score":1},{"id":"2","label":"小部分时间","score":2},{"id":"3","label":"相当多时间","score":3},{"id":"4","label":"绝大部分或全部时间","score":4}]},{"id":"11","text":"我因为一阵阵头晕而苦恼","dimensionCode":null,"options":[{"id":"1","label":"没有或很少时间","score":1},{"id":"2","label":"小部分时间","score":2},{"id":"3","label":"相当多时间","score":3},{"id":"4","label":"绝大部分或全部时间","score":4}]},{"id":"12","text":"我有晕倒发作，或觉得要晕倒似的","dimensionCode":null,"options":[{"id":"1","label":"没有或很少时间","score":1},{"id":"2","label":"小部分时间","score":2},{"id":"3","label":"相当多时间","score":3},{"id":"4","label":"绝大部分或全部时间","score":4}]},{"id":"13","text":"我吸气呼气都感到很容易","dimensionCode":null,"options":[{"id":"1","label":"没有或很少时间","score":4},{"id":"2","label":"小部分时间","score":3},{"id":"3","label":"相当多时间","score":2},{"id":"4","label":"绝大部分或全部时间","score":1}]},{"id":"14","text":"我的手脚麻木和刺痛","dimensionCode":null,"options":[{"id":"1","label":"没有或很少时间","score":1},{"id":"2","label":"小部分时间","score":2},{"id":"3","label":"相当多时间","score":3},{"id":"4","label":"绝大部分或全部时间","score":4}]},{"id":"15","text":"我因为胃痛和消化不良而苦恼","dimensionCode":null,"options":[{"id":"1","label":"没有或很少时间","score":1},{"id":"2","label":"小部分时间","score":2},{"id":"3","label":"相当多时间","score":3},{"id":"4","label":"绝大部分或全部时间","score":4}]},{"id":"16","text":"我常常要小便","dimensionCode":null,"options":[{"id":"1","label":"没有或很少时间","score":1},{"id":"2","label":"小部分时间","score":2},{"id":"3","label":"相当多时间","score":3},{"id":"4","label":"绝大部分或全部时间","score":4}]},{"id":"17","text":"我的手常常是干燥温暖的","dimensionCode":null,"options":[{"id":"1","label":"没有或很少时间","score":4},{"id":"2","label":"小部分时间","score":3},{"id":"3","label":"相当多时间","score":2},{"id":"4","label":"绝大部分或全部时间","score":1}]},{"id":"18","text":"我脸红发热","dimensionCode":null,"options":[{"id":"1","label":"没有或很少时间","score":1},{"id":"2","label":"小部分时间","score":2},{"id":"3","label":"相当多时间","score":3},{"id":"4","label":"绝大部分或全部时间","score":4}]},{"id":"19","text":"我容易入睡并且一夜睡得很好","dimensionCode":null,"options":[{"id":"1","label":"没有或很少时间","score":4},{"id":"2","label":"小部分时间","score":3},{"id":"3","label":"相当多时间","score":2},{"id":"4","label":"绝大部分或全部时间","score":1}]},{"id":"20","text":"我做恶梦","dimensionCode":null,"options":[{"id":"1","label":"没有或很少时间","score":1},{"id":"2","label":"小部分时间","score":2},{"id":"3","label":"相当多时间","score":3},{"id":"4","label":"绝大部分或全部时间","score":4}]}]','{"method":"SUM_OPTION_SCORE","bands":[{"maxScore":29,"resultCode":"BAND_1","resultLabel":"正常","interpretation":"您的焦虑情绪处于正常范围，无需过度担心。","suggestion":"继续保持良好的生活习惯和积极的心态。"},{"maxScore":39,"resultCode":"BAND_2","resultLabel":"轻度焦虑","interpretation":"您存在一定程度的焦虑情绪，建议适当放松。","suggestion":"可以尝试深呼吸、正念冥想等放松技巧，必要时寻求专业帮助。"},{"maxScore":49,"resultCode":"BAND_3","resultLabel":"中度焦虑","interpretation":"您的焦虑情绪较为明显，建议引起重视。","suggestion":"建议进行心理咨询或寻求专业治疗，同时保持规律作息和适度运动。"},{"maxScore":80,"resultCode":"BAND_4","resultLabel":"重度焦虑","interpretation":"您的焦虑情绪较为严重，需要及时关注。","suggestion":"强烈建议寻求专业心理咨询或精神科医生的帮助。"}]}');
INSERT INTO scale_version(id,scale_id,version_number,status,min_score,max_score,questions,scoring_rule) VALUES('preview_PHQ-9_v1','PHQ-9','1','DRAFT',0,27,'[{"id":"1","text":"做事时提不起劲或没有兴趣","dimensionCode":null,"options":[{"id":"1","label":"完全不会","score":0},{"id":"2","label":"好几天","score":1},{"id":"3","label":"一半以上天数","score":2},{"id":"4","label":"几乎每天","score":3}]},{"id":"2","text":"感到心情低落、沮丧或绝望","dimensionCode":null,"options":[{"id":"1","label":"完全不会","score":0},{"id":"2","label":"好几天","score":1},{"id":"3","label":"一半以上天数","score":2},{"id":"4","label":"几乎每天","score":3}]},{"id":"3","text":"入睡困难、睡不好或睡眠过多","dimensionCode":null,"options":[{"id":"1","label":"完全不会","score":0},{"id":"2","label":"好几天","score":1},{"id":"3","label":"一半以上天数","score":2},{"id":"4","label":"几乎每天","score":3}]},{"id":"4","text":"感觉疲倦或没有活力","dimensionCode":null,"options":[{"id":"1","label":"完全不会","score":0},{"id":"2","label":"好几天","score":1},{"id":"3","label":"一半以上天数","score":2},{"id":"4","label":"几乎每天","score":3}]},{"id":"5","text":"食欲不振或吃太多","dimensionCode":null,"options":[{"id":"1","label":"完全不会","score":0},{"id":"2","label":"好几天","score":1},{"id":"3","label":"一半以上天数","score":2},{"id":"4","label":"几乎每天","score":3}]},{"id":"6","text":"觉得自己很糟或很失败","dimensionCode":null,"options":[{"id":"1","label":"完全不会","score":0},{"id":"2","label":"好几天","score":1},{"id":"3","label":"一半以上天数","score":2},{"id":"4","label":"几乎每天","score":3}]},{"id":"7","text":"阅读或看电视时无法集中注意力","dimensionCode":null,"options":[{"id":"1","label":"完全不会","score":0},{"id":"2","label":"好几天","score":1},{"id":"3","label":"一半以上天数","score":2},{"id":"4","label":"几乎每天","score":3}]},{"id":"8","text":"动作或说话速度缓慢，或相反","dimensionCode":null,"options":[{"id":"1","label":"完全不会","score":0},{"id":"2","label":"好几天","score":1},{"id":"3","label":"一半以上天数","score":2},{"id":"4","label":"几乎每天","score":3}]},{"id":"9","text":"有不如死掉或用某种方式伤害自己的念头","dimensionCode":null,"options":[{"id":"1","label":"完全不会","score":0},{"id":"2","label":"好几天","score":1},{"id":"3","label":"一半以上天数","score":2},{"id":"4","label":"几乎每天","score":3}]}]','{"method":"SUM_OPTION_SCORE","bands":[{"maxScore":4,"resultCode":"BAND_1","resultLabel":"无抑郁","interpretation":"您的情绪状态良好，没有明显的抑郁症状。","suggestion":"继续保持积极健康的生活方式。"},{"maxScore":9,"resultCode":"BAND_2","resultLabel":"轻度抑郁","interpretation":"您有轻微的抑郁情绪，建议适当调整。","suggestion":"建议多与朋友家人交流，适当增加户外活动和体育锻炼。"},{"maxScore":14,"resultCode":"BAND_3","resultLabel":"中度抑郁","interpretation":"您的抑郁症状较为明显，需要关注。","suggestion":"建议寻求专业心理咨询，了解更多调节情绪的方法。"},{"maxScore":19,"resultCode":"BAND_4","resultLabel":"中重度抑郁","interpretation":"您的抑郁症状较为严重，建议尽快寻求帮助。","suggestion":"强烈建议寻求专业心理医生的帮助，必要时可考虑药物治疗。"},{"maxScore":27,"resultCode":"BAND_5","resultLabel":"重度抑郁","interpretation":"您的抑郁症状非常严重，需要立即关注。","suggestion":"请立即寻求专业心理治疗或精神科医生的帮助。"}]}');
INSERT INTO scale_version(id,scale_id,version_number,status,min_score,max_score,questions,scoring_rule) VALUES('preview_GAD-7_v1','GAD-7','1','DRAFT',0,21,'[{"id":"1","text":"感到紧张、焦虑或不安","dimensionCode":null,"options":[{"id":"1","label":"完全不会","score":0},{"id":"2","label":"好几天","score":1},{"id":"3","label":"一半以上天数","score":2},{"id":"4","label":"几乎每天","score":3}]},{"id":"2","text":"无法停止或控制担忧","dimensionCode":null,"options":[{"id":"1","label":"完全不会","score":0},{"id":"2","label":"好几天","score":1},{"id":"3","label":"一半以上天数","score":2},{"id":"4","label":"几乎每天","score":3}]},{"id":"3","text":"对各种各样的事情担忧过多","dimensionCode":null,"options":[{"id":"1","label":"完全不会","score":0},{"id":"2","label":"好几天","score":1},{"id":"3","label":"一半以上天数","score":2},{"id":"4","label":"几乎每天","score":3}]},{"id":"4","text":"很难放松下来","dimensionCode":null,"options":[{"id":"1","label":"完全不会","score":0},{"id":"2","label":"好几天","score":1},{"id":"3","label":"一半以上天数","score":2},{"id":"4","label":"几乎每天","score":3}]},{"id":"5","text":"由于不安而无法静坐","dimensionCode":null,"options":[{"id":"1","label":"完全不会","score":0},{"id":"2","label":"好几天","score":1},{"id":"3","label":"一半以上天数","score":2},{"id":"4","label":"几乎每天","score":3}]},{"id":"6","text":"变得容易烦恼或易被激怒","dimensionCode":null,"options":[{"id":"1","label":"完全不会","score":0},{"id":"2","label":"好几天","score":1},{"id":"3","label":"一半以上天数","score":2},{"id":"4","label":"几乎每天","score":3}]},{"id":"7","text":"感到害怕，仿佛有什么可怕的事会发生","dimensionCode":null,"options":[{"id":"1","label":"完全不会","score":0},{"id":"2","label":"好几天","score":1},{"id":"3","label":"一半以上天数","score":2},{"id":"4","label":"几乎每天","score":3}]}]','{"method":"SUM_OPTION_SCORE","bands":[{"maxScore":4,"resultCode":"BAND_1","resultLabel":"极轻焦虑","interpretation":"您的焦虑水平很低，生活状态良好。","suggestion":"继续保持。"},{"maxScore":9,"resultCode":"BAND_2","resultLabel":"轻度焦虑","interpretation":"您存在轻度焦虑，但仍在正常范围内。","suggestion":"可以通过放松训练来缓解焦虑。"},{"maxScore":14,"resultCode":"BAND_3","resultLabel":"中度焦虑","interpretation":"您的焦虑程度较为明显。","suggestion":"建议进行心理咨询，学习焦虑管理技巧。"},{"maxScore":21,"resultCode":"BAND_4","resultLabel":"重度焦虑","interpretation":"您的焦虑程度较为严重。","suggestion":"强烈建议寻求专业帮助。"}]}');
