package com.campus.mental.user.dto;

import com.campus.mental.common.api.PageQuery;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class PeopleQuery extends PageQuery {
    @Size(max = 128)
    private String keyword;
    @Size(max = 128)
    private String college;
    @Size(max = 64)
    private String grade;
    @Pattern(regexp = "ACTIVE|DISABLED")
    private String status;
    private Boolean acceptingBookings;
    private Boolean emergencyReceiver;

    public String getKeyword() { return keyword; }
    public void setKeyword(String keyword) { this.keyword = keyword; }
    public String getCollege() { return college; }
    public void setCollege(String college) { this.college = college; }
    public String getGrade() { return grade; }
    public void setGrade(String grade) { this.grade = grade; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Boolean getAcceptingBookings() { return acceptingBookings; }
    public void setAcceptingBookings(Boolean acceptingBookings) { this.acceptingBookings = acceptingBookings; }
    public Boolean getEmergencyReceiver() { return emergencyReceiver; }
    public void setEmergencyReceiver(Boolean emergencyReceiver) { this.emergencyReceiver = emergencyReceiver; }
}
