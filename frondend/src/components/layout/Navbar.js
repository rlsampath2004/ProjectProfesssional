import React, { useState, useEffect } from 'react';
import BrandLogo from '../common/BrandLogo';
import workTimerService, { formatDuration, getNavTimerSeconds } from '../../services/workTimerService';

export default function Navbar({ 
  sidebarCollapsed, 
  setSidebarCollapsed, 
  mobileOpen, 
  setMobileOpen,
  onQuickLock,
  hoursLogged,
  theme = "dark",
  onToggleTheme,
  onPlayIntro
}) {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [navTimer, setNavTimer] = useState(() => workTimerService.loadNavTimer());
  const [timerSeconds, setTimerSeconds] = useState(() => getNavTimerSeconds());

  // Clock tick & running timer tick & midnight daily rollover
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
      // Check if day changed & tick
      const wasReset = workTimerService.checkAndApplyDailyReset();
      const current = workTimerService.loadNavTimer();
      if (wasReset) {
        setNavTimer(current);
        setTimerSeconds(0);
      } else if (current.isActive) {
        setTimerSeconds(getNavTimerSeconds(current));
      }
    }, 1000);

    const handleFocus = () => {
      const wasReset = workTimerService.checkAndApplyDailyReset();
      const current = workTimerService.loadNavTimer();
      if (wasReset) {
        setNavTimer(current);
        setTimerSeconds(0);
      } else {
        setNavTimer(current);
        setTimerSeconds(getNavTimerSeconds(current));
      }
    };
    document.addEventListener('visibilitychange', handleFocus);
    window.addEventListener('focus', handleFocus);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', handleFocus);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  // Sync across any custom events
  useEffect(() => {
    const handleTimerUpdate = (e) => {
      const updated = e.detail || workTimerService.loadNavTimer();
      setNavTimer(updated);
      setTimerSeconds(getNavTimerSeconds(updated));
    };
    window.addEventListener('kd_nav_timer_updated', handleTimerUpdate);
    return () => window.removeEventListener('kd_nav_timer_updated', handleTimerUpdate);
  }, []);

  const handleToggleTimer = () => {
    const updated = workTimerService.toggleNavTimer();
    setNavTimer(updated);
    setTimerSeconds(getNavTimerSeconds(updated));
  };

  const formatTime = (date) => {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
  };

  const formatDate = (date) => {
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).toUpperCase();
  };

  return (
    <header className="kd-navbar fixed-top px-2 px-sm-3 px-lg-4 d-flex align-items-center justify-content-between">
      {/* Brand & Toggler */}
      <div className="d-flex align-items-center gap-2 gap-sm-3">
        {/* Mobile Toggler */}
        <button 
          className="kd-toggler-btn d-lg-none"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
        >
          <i className={`bi ${mobileOpen ? 'bi-x-lg' : 'bi-list'} fs-5`}></i>
        </button>

        {/* Desktop Toggler */}
        <button 
          className="kd-toggler-btn d-none d-lg-inline-flex"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          title={sidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
        >
          <i className={`bi ${sidebarCollapsed ? 'bi-layout-sidebar-inset' : 'bi-layout-sidebar-inset-reverse'} fs-6`}></i>
        </button>

        {/* Architectural Brand Identity */}
        <div 
          className="d-flex align-items-center gap-2 cursor-pointer"
          onClick={onPlayIntro}
          title="Play Brand Intro Animation"
          style={{ cursor: onPlayIntro ? 'pointer' : 'default' }}
        >
          <div className="d-flex align-items-center justify-content-center">
            <BrandLogo size={34} />
          </div>
          <div>
            <div className="fw-bold text-white text-uppercase text-truncate" style={{ letterSpacing: '0.06em', fontSize: '0.86rem', lineHeight: 1.2, maxWidth: '170px' }}>
              Kothari Distributors
            </div>
            <div className="kd-mono text-secondary d-none d-sm-block" style={{ fontSize: '0.65rem', letterSpacing: '0.04em' }}>
              CEO IT &amp; OPERATIONS COMMAND
            </div>
          </div>
        </div>
      </div>

      {/* Center: Precision Clock (JetBrains Mono) */}
      <div className="d-none d-md-flex align-items-center gap-3 px-3 py-1 rounded-2" style={{ background: 'var(--kd-surface-1)', border: '1px solid var(--kd-border)' }}>
        <div className="kd-mono small text-secondary d-flex align-items-center gap-2">
          <i className="bi bi-calendar4"></i>
          <span>{formatDate(currentTime)}</span>
        </div>
        <span className="text-secondary opacity-25">/</span>
        <div className="kd-mono small text-white fw-bold d-flex align-items-center gap-2">
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
          <span>{formatTime(currentTime)}</span>
          <span className="text-secondary" style={{ fontSize: '0.7rem' }}>IST</span>
        </div>
      </div>

      {/* Right Controls */}
      <div className="d-flex align-items-center gap-1 gap-sm-2 gap-lg-3">
        {/* Hours Logged Badge */}
        <div 
          className="d-none d-xl-flex align-items-center gap-2 px-3 py-1 rounded-2 kd-mono"
          style={{ 
            background: 'var(--kd-surface-1)', 
            border: navTimer.isActive ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid var(--kd-border)', 
            fontSize: '0.78rem',
            transition: 'border-color 0.2s ease'
          }}
          title={navTimer.isActive ? "Live Work Shift Running" : "Total Work Shift Logged Today (Standby / Paused)"}
        >
          <span className="text-secondary">HOURS:</span>
          <span className="fw-bold" style={{ color: navTimer.isActive ? '#10b981' : 'var(--kd-text-1)' }}>
            {hoursLogged || formatDuration(timerSeconds, 'clock')}
          </span>
        </div>

        {/* Work Shift Active / Standby Switch - Click to Start, Click again to Stop */}
        <button
          type="button"
          className={`kd-btn-outline py-1 px-2 px-sm-3 d-flex align-items-center gap-2 ${navTimer.isActive ? 'border-success' : ''}`}
          onClick={handleToggleTimer}
          style={{ 
            fontSize: '0.78rem',
            borderColor: navTimer.isActive ? 'rgba(16, 185, 129, 0.6)' : undefined,
            background: navTimer.isActive ? 'rgba(16, 185, 129, 0.12)' : undefined,
            cursor: 'pointer'
          }}
          title={navTimer.isActive ? "Timer Active: Click to pause/stop shift timer" : "Timer Stopped: Click to start active shift timer"}
          aria-label={navTimer.isActive ? "Stop active shift timer" : "Start active shift timer"}
        >
          <span 
            style={{ 
              width: 7, 
              height: 7, 
              borderRadius: '50%',
              backgroundColor: navTimer.isActive ? '#10b981' : '#71717a',
              display: 'inline-block',
              boxShadow: navTimer.isActive ? '0 0 8px #10b981' : 'none'
            }}
          />
          <span className="fw-semibold" style={{ color: navTimer.isActive ? '#10b981' : undefined }}>
            {navTimer.isActive ? 'ACTIVE' : 'STANDBY'}
          </span>
          <span className="kd-mono d-xl-none text-white fw-bold ms-1" style={{ fontSize: '0.72rem' }}>
            {formatDuration(timerSeconds, 'clock')}
          </span>
        </button>

        {/* Attractive Executive Theme Toggle Switch (Zero Text) */}
        <button
          type="button"
          className={`kd-theme-switch-pill ${theme === 'light' ? 'light-active' : 'dark-active'}`}
          onClick={onToggleTheme}
          title={theme === 'dark' ? "Switch to Modern Executive White Theme" : "Switch to Pure Pitch Black Theme"}
          aria-label="Toggle visual theme"
        >
          <span className="kd-theme-switch-track">
            <i className="bi bi-moon-stars-fill kd-switch-moon"></i>
            <i className="bi bi-sun-fill kd-switch-sun"></i>
          </span>
          <span className="kd-theme-switch-thumb">
            <i className={`bi ${theme === 'dark' ? 'bi-moon-stars-fill' : 'bi-sun-fill'}`}></i>
          </span>
        </button>

        {/* Brand Intro Replay Button */}
        {onPlayIntro && (
          <button
            type="button"
            className="kd-toggler-btn d-none d-sm-inline-flex"
            onClick={onPlayIntro}
            title="Play Cinematic Brand Intro Animation"
            aria-label="Play Brand Intro"
          >
            <i className="bi bi-play-circle fs-6"></i>
          </button>
        )}

        {/* Quick Lock */}
        <button
          className="kd-btn-danger-outline py-1 px-2 px-sm-3"
          onClick={onQuickLock}
          title="Lock Dashboard (Protects against other users on your laptop)"
        >
          <i className="bi bi-lock-fill"></i>
          <span className="d-none d-sm-inline">LOCK</span>
        </button>

        {/* CEO Avatar Profile */}
        <div className="d-flex align-items-center gap-2 ps-2 border-start border-secondary-subtle">
          <div 
            className="kd-mono d-flex align-items-center justify-content-center text-white fw-bold rounded-2"
            style={{ 
              width: 32, 
              height: 32, 
              background: 'var(--kd-surface-2)',
              border: '1px solid var(--kd-border)',
              fontSize: '0.78rem'
            }}
            title="Owner & CEO Account (R.L. Kothari)"
          >
            RK
          </div>
          <div className="d-none d-xxl-block text-start">
            <div className="text-white fw-semibold small" style={{ lineHeight: 1.1 }}>R.L. Kothari</div>
            <div className="kd-mono text-secondary" style={{ fontSize: '0.65rem' }}>CEO / OWNER</div>
          </div>
        </div>
      </div>
    </header>
  );
}
