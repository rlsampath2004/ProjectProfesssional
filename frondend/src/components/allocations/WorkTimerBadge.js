import React, { useState, useEffect } from 'react';
import workTimerService, { formatDuration, getEmployeeWorkedSeconds } from '../../services/workTimerService';

/**
 * Interactive Work Timer Badge & Toggle Button for Staff
 * Modes: 'compact' (table rows), 'card' (directory cards), 'expanded' (dossier modal)
 */
export default function WorkTimerBadge({ employeeId, employeeName, mode = 'compact', onTimerToggle }) {
  const [timerState, setTimerState] = useState(() => workTimerService.getEmployeeTimer(employeeId));
  const [now, setNow] = useState(Date.now());

  // Subscribe to live timer ticks (every 1 second when active)
  useEffect(() => {
    let interval = null;
    if (timerState.isActive) {
      interval = setInterval(() => {
        setNow(Date.now());
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [timerState.isActive]);

  // Listen for global timer updates across other tabs/modals
  useEffect(() => {
    const handleUpdate = (e) => {
      if (e.detail?.employeeId === employeeId) {
        setTimerState(e.detail.timer);
      }
    };
    window.addEventListener('kd_work_timer_updated', handleUpdate);
    return () => {
      window.removeEventListener('kd_work_timer_updated', handleUpdate);
    };
  }, [employeeId]);

  // Sync state if employeeId changes
  useEffect(() => {
    setTimerState(workTimerService.getEmployeeTimer(employeeId));
  }, [employeeId]);

  const handleToggle = (e) => {
    if (e) e.stopPropagation();
    const updated = workTimerService.toggleEmployeeActiveTimer(employeeId);
    setTimerState({ ...updated });
    setNow(Date.now());
    if (onTimerToggle) {
      onTimerToggle(updated);
    }
  };

  const workedSeconds = getEmployeeWorkedSeconds(timerState, now);
  const targetWorkdaySeconds = 8 * 3600; // 8 hours daily target
  const percentWorked = Math.min(100, Math.round((workedSeconds / targetWorkdaySeconds) * 100));

  // --- COMPACT MODE (for table rows) ---
  if (mode === 'compact') {
    return (
      <div className="d-flex align-items-center gap-2" onClick={(e) => e.stopPropagation()}>
        {timerState.isActive ? (
          <span 
            className="kd-tag d-inline-flex align-items-center gap-1 px-2 py-1"
            style={{ 
              background: 'rgba(34, 197, 94, 0.15)', 
              color: '#4ade80', 
              border: '1px solid rgba(34, 197, 94, 0.4)',
              fontSize: '0.72rem',
              letterSpacing: '0.02em',
              fontWeight: 600
            }}
            title="Shift active. Time ticking live."
          >
            <span 
              className="spinner-grow spinner-grow-sm text-success" 
              role="status" 
              style={{ width: '0.5rem', height: '0.5rem', animationDuration: '1.2s' }}
            ></span>
            <span className="kd-mono">{formatDuration(workedSeconds, 'clock')}</span>
          </span>
        ) : (
          <span 
            className="kd-mono text-secondary small px-1"
            style={{ fontSize: '0.72rem' }}
            title="Shift paused / clocked out"
          >
            {workedSeconds > 0 ? (
              <span className="text-light">{formatDuration(workedSeconds, 'clock')}</span>
            ) : (
              '00:00:00'
            )}
          </span>
        )}

        <button
          type="button"
          onClick={handleToggle}
          className={`btn btn-sm py-0 px-2 kd-mono d-inline-flex align-items-center gap-1 ${
            timerState.isActive 
              ? 'btn-outline-danger' 
              : 'btn-outline-success'
          }`}
          style={{ fontSize: '0.68rem', height: '24px', borderRadius: '4px' }}
          title={timerState.isActive ? 'Click to Stop / Pause timer' : 'Click to Set Active & Start work timer'}
        >
          {timerState.isActive ? (
            <>
              <i className="bi bi-stop-circle-fill"></i>
              <span>STOP</span>
            </>
          ) : (
            <>
              <i className="bi bi-play-circle-fill"></i>
              <span>ACTIVE</span>
            </>
          )}
        </button>
      </div>
    );
  }

  // --- CARD MODE (for directory cards) ---
  if (mode === 'card') {
    return (
      <div 
        className="p-2 rounded-2 mt-2" 
        style={{ 
          background: timerState.isActive ? 'rgba(34, 197, 94, 0.08)' : 'var(--kd-surface-2)', 
          border: `1px solid ${timerState.isActive ? 'rgba(34, 197, 94, 0.3)' : 'var(--kd-border)'}` 
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="d-flex align-items-center justify-content-between mb-1">
          <div className="d-flex align-items-center gap-2">
            <div 
              style={{ 
                width: 8, 
                height: 8, 
                borderRadius: '50%', 
                background: timerState.isActive ? '#22c55e' : '#64748b',
                boxShadow: timerState.isActive ? '0 0 8px #22c55e' : 'none'
              }}
            />
            <span className="kd-mono text-secondary" style={{ fontSize: '0.68rem', letterSpacing: '0.04em' }}>
              TODAY'S SHIFT:
            </span>
          </div>

          <span 
            className="kd-mono fw-bold"
            style={{ 
              color: timerState.isActive ? '#4ade80' : 'var(--kd-text-primary, #fff)', 
              fontSize: '0.85rem' 
            }}
          >
            {formatDuration(workedSeconds, 'clock')}
          </span>
        </div>

        {/* Daily progress bar */}
        <div className="progress mb-2" style={{ height: '4px', background: 'rgba(255, 255, 255, 0.08)' }}>
          <div 
            className={`progress-bar ${timerState.isActive ? 'bg-success' : 'bg-secondary'}`} 
            role="progressbar" 
            style={{ width: `${percentWorked}%`, transition: 'width 0.4s ease' }}
          ></div>
        </div>

        <div className="d-flex align-items-center justify-content-between">
          <span className="kd-mono text-secondary" style={{ fontSize: '0.65rem' }}>
            {percentWorked}% of 8h standard shift
          </span>

          <button
            type="button"
            onClick={handleToggle}
            className={`btn btn-sm py-1 px-3 kd-mono d-inline-flex align-items-center gap-1 ${
              timerState.isActive ? 'btn-outline-danger' : 'btn-success text-dark fw-bold'
            }`}
            style={{ fontSize: '0.7rem', borderRadius: '4px' }}
          >
            {timerState.isActive ? (
              <>
                <i className="bi bi-stop-circle-fill"></i>
                <span>STOP TIMER</span>
              </>
            ) : (
              <>
                <i className="bi bi-play-circle-fill"></i>
                <span>MARK ACTIVE</span>
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  // --- EXPANDED MODE (for Dossier modal) ---
  return (
    <div className="p-3 rounded-2 mb-4" style={{ background: 'var(--kd-surface-2)', border: '1px solid var(--kd-border)' }}>
      <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-3 mb-3">
        <div>
          <div className="d-flex align-items-center gap-2 mb-1">
            <span 
              className="badge" 
              style={{ 
                background: timerState.isActive ? 'rgba(34, 197, 94, 0.2)' : 'rgba(100, 116, 139, 0.2)',
                color: timerState.isActive ? '#4ade80' : '#94a3b8',
                border: `1px solid ${timerState.isActive ? '#22c55e' : '#475569'}`
              }}
            >
              {timerState.isActive ? '🟢 WORKING (ACTIVE)' : '⚪ PAUSED / OFF SHIFT'}
            </span>
            <span className="kd-mono text-secondary small">STAFF ATTENDANCE &amp; TIMECARD</span>
          </div>
          <div className="text-secondary small">
            Live clock-in timer measures billable hours, on-duty equipment custody, and daily operational duration.
          </div>
        </div>

        <div className="d-flex align-items-center gap-3">
          <div className="text-sm-end">
            <div className="kd-mono text-secondary small">WORKED TODAY</div>
            <div 
              className="kd-mono fw-bold fs-4"
              style={{ color: timerState.isActive ? '#4ade80' : '#fff' }}
            >
              {formatDuration(workedSeconds, 'clock')}
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggle}
            className={`btn btn-lg px-4 kd-mono d-inline-flex align-items-center gap-2 ${
              timerState.isActive ? 'btn-danger' : 'btn-success text-dark fw-bold'
            }`}
            style={{ borderRadius: '6px' }}
          >
            {timerState.isActive ? (
              <>
                <i className="bi bi-stop-circle-fill fs-5"></i>
                <span>STOP TIMER</span>
              </>
            ) : (
              <>
                <i className="bi bi-play-circle-fill fs-5"></i>
                <span>START ACTIVE</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Progress towards 8h */}
      <div className="mb-2">
        <div className="d-flex justify-content-between kd-mono text-secondary small mb-1" style={{ fontSize: '0.72rem' }}>
          <span>DAILY TARGET PROGRESS (8 HOURS)</span>
          <span>{formatDuration(workedSeconds)} ({percentWorked}%)</span>
        </div>
        <div className="progress" style={{ height: '6px', background: 'rgba(255, 255, 255, 0.08)' }}>
          <div 
            className={`progress-bar ${timerState.isActive ? 'bg-success progress-bar-striped progress-bar-animated' : 'bg-primary'}`} 
            role="progressbar" 
            style={{ width: `${percentWorked}%` }}
          ></div>
        </div>
      </div>

      {/* Today's recorded sessions */}
      {timerState.sessions && timerState.sessions.length > 0 && (
        <div className="pt-2 mt-2 border-top border-secondary-subtle">
          <div className="kd-mono text-secondary mb-2" style={{ fontSize: '0.68rem' }}>
            TODAY'S RECORDED SESSIONS:
          </div>
          <div className="d-flex flex-wrap gap-2">
            {timerState.sessions.map((s, idx) => (
              <span 
                key={idx} 
                className="kd-mono px-2 py-1 rounded text-secondary"
                style={{ background: 'var(--kd-surface-3)', fontSize: '0.72rem', border: '1px solid var(--kd-border)' }}
              >
                <i className="bi bi-clock me-1 text-light"></i>
                {s.start} - {s.end} ({formatDuration(s.durationSeconds)})
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
