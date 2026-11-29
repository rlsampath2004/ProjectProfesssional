package com.kothari.dashboard.olx;

import com.kothari.dashboard.asset.entity.Asset;
import com.kothari.dashboard.asset.entity.AssetStatus;
import com.kothari.dashboard.asset.entity.AssetType;
import com.kothari.dashboard.asset.repository.AssetHistoryRepository;
import com.kothari.dashboard.asset.repository.AssetRepository;
import com.kothari.dashboard.olx.dto.OlxKpiDto;
import com.kothari.dashboard.olx.dto.OlxListingRequestDto;
import com.kothari.dashboard.olx.dto.OlxListingResponseDto;
import com.kothari.dashboard.olx.entity.OlxListing;
import com.kothari.dashboard.olx.entity.OlxListingStatus;
import com.kothari.dashboard.olx.repository.OlxListingRepository;
import com.kothari.dashboard.olx.repository.OlxSaleRepository;
import com.kothari.dashboard.olx.service.impl.OlxServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("OLX Salvage Pipeline & KPI Calculation Tests")
class OlxServiceTest {

    @Mock
    private OlxListingRepository listingRepository;

    @Mock
    private OlxSaleRepository saleRepository;

    @Mock
    private AssetRepository assetRepository;

    @Mock
    private AssetHistoryRepository assetHistoryRepository;

    @InjectMocks
    private OlxServiceImpl olxService;

    private UUID ownerId;
    private Asset testAsset;

    @BeforeEach
    void setUp() {
        ownerId = UUID.randomUUID();
        testAsset = Asset.builder()
                .ownerId(ownerId)
                .assetTag("KD-LAP-009")
                .name("ThinkPad T480 Decommissioned")
                .type(AssetType.LAPTOP)
                .serialNumber("PF-123456")
                .status(AssetStatus.IN_STORE)
                .location("Central Warehouse")
                .build();
        testAsset.setId(UUID.randomUUID());
    }

    @Test
    @DisplayName("Should create OLX listing and transition asset to SALVAGE_OLX")
    void shouldCreateOlxListing() {
        when(assetRepository.findByIdAndOwnerId(testAsset.getId(), ownerId)).thenReturn(Optional.of(testAsset));
        when(listingRepository.save(any(OlxListing.class))).thenAnswer(i -> {
            OlxListing l = i.getArgument(0);
            l.setId(UUID.randomUUID());
            return l;
        });

        OlxListingRequestDto requestDto = OlxListingRequestDto.builder()
                .assetId(testAsset.getId())
                .title("ThinkPad T480 16GB i5 (Good Condition)")
                .category("Laptops")
                .askingPrice(BigDecimal.valueOf(18000.00))
                .expectedPrice(BigDecimal.valueOf(16000.00))
                .build();

        OlxListingResponseDto response = olxService.createListing(ownerId, requestDto);

        assertNotNull(response);
        assertEquals("ThinkPad T480 16GB i5 (Good Condition)", response.getTitle());
        assertEquals(AssetStatus.SALVAGE_OLX, testAsset.getStatus());
        verify(assetRepository).save(testAsset);
        verify(assetHistoryRepository).save(any());
        verify(listingRepository).save(any(OlxListing.class));
    }

    @Test
    @DisplayName("Should aggregate OLX sales metrics and calculate KPIs accurately")
    void shouldCalculateOlxKpis() {
        LocalDate today = LocalDate.now();
        when(saleRepository.countByOwnerIdAndDateSold(ownerId, today)).thenReturn(2);
        when(saleRepository.sumRevenueByOwnerIdAndDateSold(ownerId, today)).thenReturn(BigDecimal.valueOf(32000.00));
        when(saleRepository.sumTotalRevenueByOwnerId(ownerId)).thenReturn(BigDecimal.valueOf(145000.00));
        when(listingRepository.countByOwnerIdAndStatus(ownerId, OlxListingStatus.ACTIVE)).thenReturn(4);
        when(listingRepository.countByOwnerIdAndStatus(ownerId, OlxListingStatus.NEGOTIATING)).thenReturn(1);

        OlxKpiDto kpis = olxService.getKpis(ownerId);

        assertNotNull(kpis);
        assertEquals(2, kpis.getSoldTodayCount());
        assertEquals(BigDecimal.valueOf(32000.00), kpis.getRevenueSoldToday());
        assertEquals(BigDecimal.valueOf(145000.00), kpis.getTotalSalesRealized());
        assertEquals(5, kpis.getPendingListingsCount()); // 4 active + 1 negotiating
    }
}
