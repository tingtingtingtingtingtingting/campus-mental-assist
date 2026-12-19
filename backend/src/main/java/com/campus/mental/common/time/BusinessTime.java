package com.campus.mental.common.time;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

public final class BusinessTime {

    public static final ZoneId SCHOOL_ZONE = ZoneId.of("Asia/Shanghai");

    private BusinessTime() {
    }

    public static LocalDate businessDate(Instant instant) {
        return instant.atZone(SCHOOL_ZONE).toLocalDate();
    }

    public static Instant startOfDay(LocalDate date) {
        return date.atStartOfDay(SCHOOL_ZONE).toInstant();
    }

    public static Instant endExclusive(LocalDate inclusiveEnd) {
        return startOfDay(inclusiveEnd.plusDays(1));
    }
}
