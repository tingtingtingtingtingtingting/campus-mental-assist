package com.campus.mental.common.health;

import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Service;

@Service
public class HealthService {

    private static final Logger LOGGER = LoggerFactory.getLogger(HealthService.class);
    private final HealthMapper healthMapper;

    public HealthService(HealthMapper healthMapper) {
        this.healthMapper = healthMapper;
    }

    public void verifyReady() {
        try {
            if (healthMapper.ping() != 1) {
                throw new BusinessException(ErrorCode.SERVICE_UNAVAILABLE);
            }
        } catch (DataAccessException exception) {
            LOGGER.warn("Database health check failed: {}", exception.getClass().getSimpleName());
            throw new BusinessException(ErrorCode.SERVICE_UNAVAILABLE);
        }
    }
}
