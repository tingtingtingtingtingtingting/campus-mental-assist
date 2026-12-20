package com.campus.mental.psychology;

import com.campus.mental.common.exception.*;
import com.campus.mental.common.time.BusinessTime;
import java.sql.Timestamp;
import java.time.*;
import static com.campus.mental.psychology.PsychologyRepository.Filter;

public final class PsychologyDates {
    private PsychologyDates() {}
    public static LocalDate today(){return LocalDate.now(BusinessTime.SCHOOL_ZONE);}
    public static void range(LocalDate from,LocalDate to) {
        if(from==null||to==null||from.isAfter(to)||to.isAfter(today())||to.isAfter(from.plusDays(365)))
            throw new BusinessException(ErrorCode.INVALID_ARGUMENT,"请选择有效日期范围（最多366天）",null);
    }
    public static Filter times(Filter filter,String column,LocalDate from,LocalDate to) {
        if(from!=null&&to!=null) range(from,to);
        if(from!=null) filter.add(column+">=?",Timestamp.from(BusinessTime.startOfDay(from)));
        if(to!=null) filter.add(column+"<?",Timestamp.from(BusinessTime.endExclusive(to)));
        return filter;
    }
}
