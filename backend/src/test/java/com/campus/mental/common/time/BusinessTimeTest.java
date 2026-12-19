package com.campus.mental.common.time;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;

class BusinessTimeTest {

    @Test
    void convertsUtcToSchoolNaturalDayAndHalfOpenRange() {
        LocalDate date = LocalDate.of(2026, 12, 18);
        assertThat(BusinessTime.startOfDay(date)).isEqualTo(Instant.parse("2026-12-17T16:00:00Z"));
        assertThat(BusinessTime.endExclusive(date)).isEqualTo(Instant.parse("2026-12-18T16:00:00Z"));
        assertThat(BusinessTime.businessDate(Instant.parse("2026-12-17T16:30:00Z"))).isEqualTo(date);
    }
}
