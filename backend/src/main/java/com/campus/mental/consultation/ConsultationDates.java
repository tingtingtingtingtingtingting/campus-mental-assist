package com.campus.mental.consultation;

import com.campus.mental.common.exception.*;
import com.campus.mental.common.time.BusinessTime;
import java.time.*;
import static com.campus.mental.consultation.ConsultationRepository.*;

public final class ConsultationDates {
    private ConsultationDates(){}
    public static LocalDate today(){return LocalDate.now(BusinessTime.SCHOOL_ZONE);}
    public static Filter filter(Filter filter,String column,LocalDate from,LocalDate to){
        if(from!=null&&to!=null&&(to.isBefore(from)||to.isAfter(from.plusDays(365))))throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        if(from!=null)filter.add(column+">=?",ts(BusinessTime.startOfDay(from)));
        if(to!=null)filter.add(column+"<?",ts(BusinessTime.endExclusive(to)));
        return filter;
    }
}
