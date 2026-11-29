package com.kothari.dashboard.dashboard;

import com.kothari.dashboard.asset.entity.Asset;
import com.kothari.dashboard.asset.entity.AssetStatus;
import com.kothari.dashboard.asset.repository.AssetRepository;
import com.kothari.dashboard.audit.entity.AuditSessionStatus;
import com.kothari.dashboard.audit.repository.AuditDiscrepancyRepository;
import com.kothari.dashboard.audit.repository.AuditSessionRepository;
import com.kothari.dashboard.dashboard.dto.DashboardOverviewDto;
import com.kothari.dashboard.dashboard.service.impl.DashboardKpiServiceImpl;
import com.kothari.dashboard.employee.entity.Employee;
import com.kothari.dashboard.employee.entity.EmployeeStatus;
import com.kothari.dashboard.employee.repository.EmployeeRepository;
import com.kothari.dashboard.olx.entity.OlxListingStatus;
import com.kothari.dashboard.olx.repository.OlxListingRepository;
import com.kothari.dashboard.olx.repository.OlxSaleRepository;
import com.kothari.dashboard.security.repository.SecurityEventRepository;
import com.kothari.dashboard.task.repository.TaskRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@DisplayName("Executive Dashboard & KPI Aggregation Tests")
class DashboardKpiServiceTest {

    @Mock
    private AssetRepository assetRepository;
    @Mock
    private EmployeeRepository employeeRepository;
    @Mock
    private AuditSessionRepository sessionRepository;
    @Mock
    private AuditDiscrepancyRepository discrepancyRepository;
    @Mock
    private OlxListingRepository olxListingRepository;
    @Mock
    private OlxSaleRepository olxSaleRepository;
    @Mock
    private TaskRepository taskRepository;
    @Mock
    private SecurityEventRepository securityEventRepository;

    @InjectMocks
    private DashboardKpiServiceImpl kpiService;

    private UUID ownerId;

    @BeforeEach
    void setUp() {
        ownerId = UUID.randomUUID();
    }

    @Test
    @DisplayName("Should aggregate dashboard metrics and safely calculate task completion rates")
    void shouldAggregateOverviewMetrics() {
        Asset a1 = Asset.builder().status(AssetStatus.ALLOCATED).purchaseCost(BigDecimal.valueOf(50000)).build();
        Asset a2 = Asset.builder().status(AssetStatus.IN_STORE).purchaseCost(BigDecimal.valueOf(35000)).build();
        when(assetRepository.findByOwnerId(ownerId)).thenReturn(List.of(a1, a2));

        when(employeeRepository.findByOwnerIdAndStatus(eq(ownerId), eq(EmployeeStatus.ACTIVE), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(new Employee(), new Employee(), new Employee())));

        when(sessionRepository.findByOwnerIdAndStatus(eq(ownerId), eq(AuditSessionStatus.IN_PROGRESS), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of()));

        when(discrepancyRepository.countByOwnerId(ownerId)).thenReturn(1);
        when(olxListingRepository.countByOwnerIdAndStatus(ownerId, OlxListingStatus.ACTIVE)).thenReturn(2);
        when(olxSaleRepository.countByOwnerIdAndDateSold(eq(ownerId), any(LocalDate.class))).thenReturn(1);
        when(olxSaleRepository.sumRevenueByOwnerIdAndDateSold(eq(ownerId), any(LocalDate.class))).thenReturn(BigDecimal.valueOf(17000.00));

        when(taskRepository.countByOwnerIdAndCompletedTrue(ownerId)).thenReturn(3);
        when(taskRepository.countByOwnerId(ownerId)).thenReturn(4); // 3 of 4 = 75%
        when(securityEventRepository.count()).thenReturn(5L);

        DashboardOverviewDto overview = kpiService.getDashboardOverview(ownerId);

        assertNotNull(overview);
        assertEquals(2, overview.getTotalAssetsCount());
        assertEquals(1, overview.getAllocatedAssetsCount());
        assertEquals(1, overview.getInStoreAssetsCount());
        assertEquals(BigDecimal.valueOf(85000), overview.getTotalAssetValuation());
        assertEquals(3, overview.getActiveEmployeesCount());
        assertEquals(1, overview.getTotalDiscrepanciesCount());
        assertEquals(2, overview.getOlxActiveListingsCount());
        assertEquals(1, overview.getOlxSoldTodayCount());
        assertEquals(BigDecimal.valueOf(17000.00), overview.getOlxRevenueToday());
        assertEquals(3, overview.getCompletedTasksCount());
        assertEquals(4, overview.getTotalTasksCount());
        assertEquals(75, overview.getTaskCompletionRate()); // 75%
        assertEquals(5, overview.getSecurityAlertsCount());
    }

    @Test
    @DisplayName("Should prevent division by zero when total tasks count is zero")
    void shouldHandleZeroTotalTasksWithoutArithmeticException() {
        when(assetRepository.findByOwnerId(ownerId)).thenReturn(List.of());
        when(employeeRepository.findByOwnerIdAndStatus(any(), any(), any())).thenReturn(new PageImpl<>(List.of()));
        when(sessionRepository.findByOwnerIdAndStatus(any(), any(), any())).thenReturn(new PageImpl<>(List.of()));
        when(taskRepository.countByOwnerId(ownerId)).thenReturn(0);
        when(taskRepository.countByOwnerIdAndCompletedTrue(ownerId)).thenReturn(0);

        DashboardOverviewDto overview = kpiService.getDashboardOverview(ownerId);

        assertNotNull(overview);
        assertEquals(0, overview.getTotalTasksCount());
        assertEquals(0, overview.getTaskCompletionRate());
    }
}
