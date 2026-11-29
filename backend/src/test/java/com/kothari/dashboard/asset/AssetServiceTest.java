package com.kothari.dashboard.asset;

import com.kothari.dashboard.asset.dto.AssetRequestDto;
import com.kothari.dashboard.asset.dto.AssetResponseDto;
import com.kothari.dashboard.asset.dto.AssetStatusUpdateDto;
import com.kothari.dashboard.asset.entity.Asset;
import com.kothari.dashboard.asset.entity.AssetStatus;
import com.kothari.dashboard.asset.entity.AssetType;
import com.kothari.dashboard.asset.repository.AssetHistoryRepository;
import com.kothari.dashboard.asset.repository.AssetRepository;
import com.kothari.dashboard.asset.service.impl.AssetServiceImpl;
import com.kothari.dashboard.common.exception.DuplicateResourceException;
import com.kothari.dashboard.common.exception.ResourceNotFoundException;
import com.kothari.dashboard.employee.repository.EmployeeRepository;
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
@DisplayName("Asset Management Service Tests")
class AssetServiceTest {

    @Mock
    private AssetRepository assetRepository;

    @Mock
    private AssetHistoryRepository assetHistoryRepository;

    @Mock
    private EmployeeRepository employeeRepository;

    @InjectMocks
    private AssetServiceImpl assetService;

    private UUID ownerId;
    private Asset testAsset;

    @BeforeEach
    void setUp() {
        ownerId = UUID.randomUUID();
        testAsset = Asset.builder()
                .ownerId(ownerId)
                .assetTag("KD-LAP-001")
                .name("MacBook Pro M3")
                .type(AssetType.LAPTOP)
                .serialNumber("C02G12345678")
                .brand("Apple")
                .model("MacBook Pro 14")
                .purchaseDate(LocalDate.now().minusMonths(6))
                .purchaseCost(BigDecimal.valueOf(185000.00))
                .status(AssetStatus.IN_STORE)
                .location("Headquarters")
                .build();
        testAsset.setId(UUID.randomUUID());
    }

    @Test
    @DisplayName("Should successfully create asset and record initial history")
    void shouldCreateAssetSuccessfully() {
        AssetRequestDto dto = AssetRequestDto.builder()
                .assetTag("KD-LAP-001")
                .name("MacBook Pro M3")
                .type(AssetType.LAPTOP)
                .serialNumber("C02G12345678")
                .brand("Apple")
                .model("MacBook Pro 14")
                .purchaseDate(LocalDate.now())
                .purchaseCost(BigDecimal.valueOf(185000.00))
                .status(AssetStatus.IN_STORE)
                .build();

        when(assetRepository.existsBySerialNumberAndOwnerId("C02G12345678", ownerId)).thenReturn(false);
        when(assetRepository.save(any(Asset.class))).thenAnswer(invocation -> {
            Asset a = invocation.getArgument(0);
            a.setId(UUID.randomUUID());
            return a;
        });

        AssetResponseDto response = assetService.createAsset(ownerId, dto);

        assertNotNull(response);
        assertEquals("KD-LAP-001", response.getAssetTag());
        assertEquals("MacBook Pro M3", response.getName());
        verify(assetRepository).save(any(Asset.class));
        verify(assetHistoryRepository).save(any());
    }

    @Test
    @DisplayName("Should reject asset creation with duplicate serial number for owner")
    void shouldRejectDuplicateSerialNumber() {
        AssetRequestDto dto = AssetRequestDto.builder()
                .assetTag("KD-LAP-002")
                .serialNumber("DUPLICATE-SERIAL")
                .build();

        when(assetRepository.existsBySerialNumberAndOwnerId("DUPLICATE-SERIAL", ownerId)).thenReturn(true);

        assertThrows(DuplicateResourceException.class, () -> assetService.createAsset(ownerId, dto));
        verify(assetRepository, never()).save(any(Asset.class));
    }

    @Test
    @DisplayName("Should retrieve asset by ID when owned by current user")
    void shouldGetAssetById() {
        when(assetRepository.findByIdAndOwnerId(testAsset.getId(), ownerId)).thenReturn(Optional.of(testAsset));

        AssetResponseDto response = assetService.getAssetById(ownerId, testAsset.getId());

        assertNotNull(response);
        assertEquals(testAsset.getId(), response.getId());
        assertEquals("KD-LAP-001", response.getAssetTag());
    }

    @Test
    @DisplayName("Should throw ResourceNotFoundException when asset does not exist or owner mismatch")
    void shouldThrowNotFoundForInvalidAsset() {
        UUID nonExistentId = UUID.randomUUID();
        when(assetRepository.findByIdAndOwnerId(nonExistentId, ownerId)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> assetService.getAssetById(ownerId, nonExistentId));
    }

    @Test
    @DisplayName("Should soft-delete asset by setting is_deleted flag")
    void shouldSoftDeleteAsset() {
        when(assetRepository.findByIdAndOwnerId(testAsset.getId(), ownerId)).thenReturn(Optional.of(testAsset));

        assetService.deleteAsset(ownerId, testAsset.getId());

        assertTrue(Boolean.TRUE.equals(testAsset.getDeleted()));
        verify(assetRepository).save(testAsset);
    }

    @Test
    @DisplayName("Should transition asset status and record status change in history")
    void shouldUpdateAssetStatus() {
        when(assetRepository.findByIdAndOwnerId(testAsset.getId(), ownerId)).thenReturn(Optional.of(testAsset));
        when(assetRepository.save(any(Asset.class))).thenReturn(testAsset);

        AssetStatusUpdateDto updateDto = AssetStatusUpdateDto.builder()
                .newStatus(AssetStatus.ALLOCATED)
                .newLocation("Branch 2 - Pune")
                .reason("Allocated to Sales Manager")
                .build();

        AssetResponseDto result = assetService.updateAssetStatus(ownerId, testAsset.getId(), updateDto);

        assertNotNull(result);
        assertEquals(AssetStatus.ALLOCATED, testAsset.getStatus());
        assertEquals("Branch 2 - Pune", testAsset.getLocation());
        verify(assetHistoryRepository).save(any());
    }
}
