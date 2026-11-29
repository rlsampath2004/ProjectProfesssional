import React, { useState, useEffect } from 'react';
import Navbar from './components/layout/Navbar';
import Sidebar from './components/layout/Sidebar';
import ExecutiveDashboard from './components/dashboard/ExecutiveDashboard';
import AssetInventoryView from './components/assets/AssetInventoryView';
import EmployeeAllocationView from './components/allocations/EmployeeAllocationView';
import AuditVerificationView from './components/audit/AuditVerificationView';
import OlxSalesView from './components/olx/OlxSalesView';
import ExcelSyncView from './components/excel/ExcelSyncView';
import SecuritySettingsView from './components/security/SecuritySettingsView';
import QuickLockModal from './components/dashboard/QuickLockModal';
import { PermissionDeniedModal } from './components/common/StateFeedback';
import BrandIntroModal from './components/common/BrandIntroModal';
import authService from './services/authService';
import dashboardService from './services/dashboardService';
import workTimerService from './services/workTimerService';

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isLocked, setIsLocked] = useState(() => {
    return localStorage.getItem('kd_is_locked') === 'true';
  });
  const [overview, setOverview] = useState(null);
  const [userRole] = useState(() => {
    return localStorage.getItem('kd_user_role') || 'ROLE_OWNER';
  });
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('kd_theme') || 'dark';
  });
  // Rule 4: Offline State
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [showOfflinePopup, setShowOfflinePopup] = useState(!navigator.onLine);
  // Rule 5: Slow Network State
  const [isSlowNetwork, setIsSlowNetwork] = useState(false);
  const [networkProgress, setNetworkProgress] = useState(65);
  // Rule 7: Permission Denied State
  const [permissionDeniedInfo, setPermissionDeniedInfo] = useState(null);
  // Brand Intro Animation State (plays on initial session launch or manual trigger)
  const [showBrandIntro, setShowBrandIntro] = useState(() => {
    try {
      return sessionStorage.getItem('kd_intro_seen') !== 'true';
    } catch {
      return true;
    }
  });

  const handleLock = () => {
    // Rule 8: Save work before locking
    window.dispatchEvent(new CustomEvent('kd_save_draft_before_lock'));
    setIsLocked(true);
    localStorage.setItem('kd_is_locked', 'true');
  };

  const handleUnlock = () => {
    setIsLocked(false);
    localStorage.removeItem('kd_is_locked');
  };

  // Live hours logged strictly driven by Navigation Work Timer (Zero default auto-activation, automatic daily reset)
  const [hoursLogged, setHoursLogged] = useState(() => {
    workTimerService.checkAndApplyDailyReset();
    const sec = workTimerService.getNavTimerSeconds();
    return workTimerService.formatDuration(sec, 'clock');
  });

  useEffect(() => {
    const syncHours = () => {
      const sec = workTimerService.getNavTimerSeconds();
      setHoursLogged(workTimerService.formatDuration(sec, 'clock'));
    };

    const handleTimerUpdate = () => {
      syncHours();
    };
    window.addEventListener('kd_nav_timer_updated', handleTimerUpdate);

    // Continuous tick: handles active second increments AND automatic midnight rollover
    const interval = setInterval(() => {
      const wasReset = workTimerService.checkAndApplyDailyReset();
      const navTimer = workTimerService.loadNavTimer();
      if (wasReset || navTimer.isActive) {
        syncHours();
      }
    }, 1000);

    // Instant rollover check on tab visibility or window focus (e.g. laptop wake from sleep)
    const handleVisibilityOrFocus = () => {
      const wasReset = workTimerService.checkAndApplyDailyReset();
      if (wasReset) {
        syncHours();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      window.removeEventListener('kd_nav_timer_updated', handleTimerUpdate);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      clearInterval(interval);
    };
  }, []);

  // Seamless Backend Authentication Handshake & Live Overview Bootstrap
  useEffect(() => {
    let isMounted = true;
    const bootstrapBackendConnection = async () => {
      try {
        await authService.ensureAuthenticated();
        const overviewData = await dashboardService.getOverview();
        if (isMounted && overviewData) {
          setOverview(overviewData);
        }
      } catch (err) {
        console.warn('[App] Backend connection notice:', err);
      }
    };
    bootstrapBackendConnection();
    return () => { isMounted = false; };
  }, []);

  // Apply theme to document element and body
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-bs-theme', theme);
    if (theme === 'light') {
      document.body.classList.add('theme-light');
      document.body.classList.remove('theme-dark');
      document.body.style.backgroundColor = '#f8fafc';
      document.body.style.color = '#0f172a';
    } else {
      document.body.classList.add('theme-dark');
      document.body.classList.remove('theme-light');
      document.body.style.backgroundColor = '#000000';
      document.body.style.color = '#ffffff';
    }
    localStorage.setItem('kd_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  // Inactivity auto-lock safety (vital for the 6 people sharing the laptop!)
  useEffect(() => {
    let timeoutId;
    // Read timeout from Security Settings (default 10 minutes if not set)
    const getInactivityMs = () => {
      const stored = localStorage.getItem('kd_inactivity_timeout');
      const minutes = stored ? parseInt(stored, 10) : 10;
      return (isNaN(minutes) || minutes < 1 ? 10 : minutes) * 60 * 1000;
    };

    const resetTimer = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        handleLock();
      }, getInactivityMs());
    };

    // Only listen to meaningful interaction events — not mousemove (too frequent, causes CPU churn)
    const events = ['mousedown', 'keydown', 'scroll', 'touchstart', 'click'];
    events.forEach(event => window.addEventListener(event, resetTimer, { passive: true }));
    resetTimer(); // Start the initial timer

    // Tab-switch and window-blur panic mode: instantly blackouts/locks screen
    // Default active unless explicitly disabled ('false')
    const handleVisibilityChange = () => {
      if (document.hidden) {
        const tabLockSetting = localStorage.getItem('kd_tab_switch_lock');
        if (tabLockSetting !== 'false') {
          handleLock();
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const handleWindowBlur = () => {
      const tabLockSetting = localStorage.getItem('kd_tab_switch_lock');
      if (tabLockSetting !== 'false') {
        handleLock();
      }
    };
    window.addEventListener('blur', handleWindowBlur);

    // Listen for session expired events from the API interceptor
    const handleSessionExpired = () => handleLock();
    window.addEventListener('kd_session_expired', handleSessionExpired);

    // Rule 4: Online / Offline Listeners
    const handleOnline = () => {
      setIsOffline(false);
      setShowOfflinePopup(false);
    };
    const handleOffline = () => {
      setIsOffline(true);
      setShowOfflinePopup(true);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Rule 5: Slow Network Listener
    const handleSlowNetwork = (e) => {
      setIsSlowNetwork(e.detail?.slow || false);
      if (e.detail?.slow) {
        setNetworkProgress(prev => (prev >= 85 ? 45 : prev + 15));
      }
    };
    window.addEventListener('kd_slow_network', handleSlowNetwork);

    // Rule 7: Permission Denied Listener
    const handlePermissionDenied = (e) => {
      setPermissionDeniedInfo(e.detail || {
        requiredRole: 'Security Officer / Executive Admin (RBAC L3)',
        actionName: 'perform this operation'
      });
    };
    window.addEventListener('kd_permission_denied', handlePermissionDenied);

    return () => {
      clearTimeout(timeoutId);
      events.forEach(event => window.removeEventListener(event, resetTimer));
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('kd_session_expired', handleSessionExpired);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('kd_slow_network', handleSlowNetwork);
      window.removeEventListener('kd_permission_denied', handlePermissionDenied);
    };
  }, []);

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <ExecutiveDashboard 
            onNavigateTab={(tab) => setActiveTab(tab)} 
            onQuickLock={handleLock}
            overview={overview}
            hoursLogged={hoursLogged}
          />
        );

      case 'assets':
        return (
          <AssetInventoryView 
            onNavigateTab={(tab) => setActiveTab(tab)} 
          />
        );

      case 'allocation':
        return (
          <EmployeeAllocationView 
            onNavigateTab={(tab) => setActiveTab(tab)} 
          />
        );

      case 'audit':
        return (
          <AuditVerificationView 
            onNavigateTab={(tab) => setActiveTab(tab)} 
          />
        );

      case 'olx':
        return (
          <OlxSalesView 
            onNavigateTab={(tab) => setActiveTab(tab)} 
          />
        );

      case 'excel':
        return (
          <ExcelSyncView 
            onNavigateTab={(tab) => setActiveTab(tab)} 
          />
        );

      case 'security':
        if (userRole && userRole !== 'ROLE_OWNER') {
          return (
            <PermissionDeniedModal
              isOpen={true}
              onClose={() => setActiveTab('dashboard')}
              actionAttempted="Access CEO Security Enclave & Admin Settings"
              requiredRole="ROLE_OWNER"
            />
          );
        }
        return (
          <SecuritySettingsView 
            onNavigateTab={(tab) => setActiveTab(tab)} 
            onTriggerLock={handleLock}
            theme={theme}
            onToggleTheme={toggleTheme}
          />
        );

      default:
        return (
          <ExecutiveDashboard 
            onNavigateTab={(tab) => setActiveTab(tab)} 
            onQuickLock={handleLock}
            overview={overview}
            hoursLogged={hoursLogged}
          />
        );
    }
  };

  const hasTopBanner = isOffline || (isSlowNetwork && !isOffline);

  return (
    <div className={`min-vh-100 ${theme === 'light' ? 'bg-light text-dark' : 'bg-black text-white'} position-relative ${hasTopBanner ? 'has-top-banner' : ''}`}>
      {/* Rule 4: Offline Status Banner — Fixed above navigation bar */}
      {isOffline && (
        <div className="kd-offline-banner px-3 d-flex align-items-center justify-content-between shadow-sm">
          <div className="d-flex align-items-center gap-2 overflow-hidden text-truncate">
            <span className="badge bg-warning text-dark font-monospace fw-bold flex-shrink-0" style={{ fontSize: '11px', letterSpacing: '0.04em' }}>
              <i className="bi bi-wifi-off me-1"></i> OFFLINE MODE
            </span>
            <span className="fw-semibold text-truncate" style={{ fontSize: '12px' }}>
              No internet connection detected. Keeping cached IT assets, employee dossiers, and OLX sales active on screen.
            </span>
            <span className="kd-offline-subtext font-monospace d-none d-xl-inline text-truncate" style={{ fontSize: '11.5px' }}>
              — Local search &amp; draft saving active. Cloud syncing resumes once connected.
            </span>
          </div>
          <div className="d-flex align-items-center gap-2 flex-shrink-0 ms-2">
            <button 
              type="button"
              className="btn btn-sm btn-outline-warning py-0.5 px-2 font-monospace d-none d-sm-inline-flex align-items-center" 
              style={{ fontSize: '11px', height: '26px' }}
              onClick={() => setShowOfflinePopup(prev => !prev)}
            >
              <i className={`bi ${showOfflinePopup ? 'bi-chevron-up' : 'bi-info-circle'} me-1`}></i>
              {showOfflinePopup ? 'Hide Details' : 'What Still Works'}
            </button>
            <button 
              type="button"
              className="btn btn-sm btn-warning text-dark fw-bold py-0.5 px-2.5 font-monospace d-inline-flex align-items-center" 
              style={{ fontSize: '11px', height: '26px' }}
              onClick={() => window.location.reload()}
            >
              <i className="bi bi-arrow-clockwise me-1"></i> Check Connection
            </button>
          </div>
        </div>
      )}

      {/* Rule 4: Floating Offline Notification Details Card — Positioned fixed directly below top banner above navbar */}
      {isOffline && showOfflinePopup && (
        <div className="kd-offline-popup p-3 shadow-lg animate-fade-in">
          <div className="d-flex align-items-start gap-3">
            <div 
              className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 text-warning"
              style={{ width: '38px', height: '38px', background: 'rgba(245, 158, 11, 0.15)', border: '1px solid rgba(245, 158, 11, 0.35)' }}
            >
              <i className="bi bi-wifi-off fs-5"></i>
            </div>
            <div className="flex-grow-1">
              <div className="d-flex align-items-center justify-content-between mb-1">
                <span className="badge bg-warning text-dark font-monospace small px-2 py-0.5">
                  OFFLINE ACTIVE
                </span>
                <button 
                  type="button" 
                  className="btn btn-sm text-secondary p-0 ms-2 hover-text-white"
                  onClick={() => setShowOfflinePopup(false)}
                  title="Close offline details"
                >
                  <i className="bi bi-x-lg"></i>
                </button>
              </div>
              <h6 className="fw-bold mb-1 kd-offline-popup-title" style={{ fontSize: '0.95rem' }}>
                Offline Cache Mode Active
              </h6>
              <p className="small mb-2 kd-offline-popup-desc" style={{ fontSize: '11.5px', lineHeight: '1.4' }}>
                Network connection is unavailable. All cached hardware assets, staff dossiers, and OLX entries remain live and searchable.
              </p>
              <div className="p-2.5 rounded-2 mb-2 kd-state-subbox border border-warning border-opacity-30 small">
                <div className="text-warning font-monospace fw-semibold mb-1" style={{ fontSize: '10.5px' }}>
                  <i className="bi bi-shield-check me-1"></i> WHAT STILL WORKS:
                </div>
                <div className="font-monospace text-secondary" style={{ fontSize: '11px', lineHeight: '1.45' }}>
                  Inspection, employee lookups, filtering, and local draft saving are active. New syncs queue locally until online.
                </div>
              </div>
              <div className="d-flex align-items-center justify-content-end gap-2 mt-2">
                <button 
                  type="button" 
                  className="btn btn-sm btn-outline-secondary font-monospace py-1 px-2.5" 
                  style={{ fontSize: '11px' }}
                  onClick={() => setShowOfflinePopup(false)}
                >
                  Keep Working
                </button>
                <button 
                  type="button" 
                  className="btn btn-sm btn-warning font-monospace fw-bold py-1 px-3 text-dark" 
                  style={{ fontSize: '11px' }}
                  onClick={() => window.location.reload()}
                >
                  <i className="bi bi-arrow-clockwise me-1"></i> Check Connection
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Rule 5: Slow Network Banner — Fixed above navigation bar */}
      {isSlowNetwork && !isOffline && (
        <div className="kd-slow-network-banner px-3 d-flex align-items-center justify-content-between shadow-sm">
          <div className="d-flex align-items-center gap-3 overflow-hidden text-truncate">
            <span className="badge bg-info text-dark font-monospace fw-bold flex-shrink-0" style={{ fontSize: '11px' }}>
              <i className="bi bi-speedometer2 me-1"></i> HIGH LATENCY
            </span>
            <div className="d-flex align-items-center gap-2 overflow-hidden text-truncate">
              <span className="small text-truncate" style={{ fontSize: '12px' }}>Fetching live server updates...</span>
              <div className="progress flex-shrink-0" style={{ width: '110px', height: '6px' }}>
                <div 
                  className="progress-bar bg-info kd-progress-bar-animated" 
                  role="progressbar" 
                  style={{ width: `${networkProgress}%` }}
                ></div>
              </div>
              <span className="font-monospace small text-info flex-shrink-0" style={{ fontSize: '10.5px' }}>{networkProgress}%</span>
            </div>
          </div>
          <div className="d-flex align-items-center gap-2 flex-shrink-0 ms-2">
            <button 
              className="btn btn-sm btn-info py-0.5 px-2 font-monospace text-dark fw-bold" 
              style={{ fontSize: '11px', height: '26px' }}
              onClick={() => {
                setIsSlowNetwork(false);
              }}
            >
              <i className="bi bi-lightning-charge-fill me-1"></i> Use Cached Data (Instant)
            </button>
            <button 
              className="btn btn-sm btn-outline-secondary py-0 px-1 font-monospace" 
              style={{ fontSize: '11px' }}
              onClick={() => setIsSlowNetwork(false)}
              title="Dismiss high latency alert"
            >
              <i className="bi bi-x"></i>
            </button>
          </div>
        </div>
      )}

      {/* Rule 7: Permission Denied Modal — Explains why you need it and gives a way back */}
      <PermissionDeniedModal 
        show={!!permissionDeniedInfo}
        onClose={() => setPermissionDeniedInfo(null)}
        requiredRole={permissionDeniedInfo?.requiredRole}
        actionName={permissionDeniedInfo?.actionName}
        onBackToDashboard={() => setActiveTab('dashboard')}
      />

      {/* CEO Privacy Lock Screen (Protects against the 6 laptop users) */}
      <QuickLockModal 
        isLocked={isLocked} 
        onUnlock={handleUnlock} 
      />

      {/* Top Workday-Style Executive Navbar */}
      <Navbar
        sidebarCollapsed={sidebarCollapsed}
        setSidebarCollapsed={setSidebarCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        onQuickLock={handleLock}
        hoursLogged={hoursLogged}
        theme={theme}
        onToggleTheme={toggleTheme}
        onPlayIntro={() => setShowBrandIntro(true)}
      />

      {/* Cinematic Brand Intro Presentation Modal */}
      <BrandIntroModal
        isOpen={showBrandIntro}
        onClose={() => setShowBrandIntro(false)}
        theme={theme}
      />

      {/* Left Collapsible Navigation Sidebar */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        sidebarCollapsed={sidebarCollapsed}
        setSidebarCollapsed={setSidebarCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        overview={overview}
        userRole={userRole}
      />

      {/* Main Content Stage */}
      <main className={`kd-main-stage ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
        <div className="container-fluid px-0">
          {renderContent()}
        </div>
      </main>
    </div>
  );
}

export default App;
