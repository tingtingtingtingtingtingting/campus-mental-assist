package com.campus.mental.common.health;

import com.campus.mental.common.api.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "系统健康")
@RestController
@RequestMapping("/api/v1")
public class HealthController {

    private final HealthService healthService;

    public HealthController(HealthService healthService) {
        this.healthService = healthService;
    }

    @Operation(summary = "查询服务就绪状态")
    @GetMapping("/health")
    public ApiResponse<HealthStatus> health() {
        healthService.verifyReady();
        return ApiResponse.success(new HealthStatus("UP"));
    }

    public record HealthStatus(String status) {
    }
}
