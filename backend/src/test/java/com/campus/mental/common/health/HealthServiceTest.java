package com.campus.mental.common.health;

import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class HealthServiceTest {

    @Test
    void databaseFailureMapsToServiceUnavailable() {
        HealthMapper mapper = mock(HealthMapper.class);
        when(mapper.ping()).thenThrow(new DataAccessResourceFailureException("database unavailable"));
        HealthService service = new HealthService(mapper);

        assertThatThrownBy(service::verifyReady)
                .isInstanceOfSatisfying(BusinessException.class,
                        error -> org.assertj.core.api.Assertions.assertThat(error.getErrorCode())
                                .isEqualTo(ErrorCode.SERVICE_UNAVAILABLE));
    }
}
