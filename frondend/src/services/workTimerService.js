// Work Time Tracking Engine for Kothari Distributors Command Dashboard
// Controls Navigation Shift Timer with strict user-click toggle (NO auto-activation)

const NAV_STORAGE_KEY = 'kd_navigation_work_timer';
const LEGACY_EMP_STORAGE_KEY = 'kd_employee_work_timers';
const HISTORY_STORAGE_KEY = 'kd_work_timer_history';

// Clean up any legacy employee timer records from localStorage on initial script evaluation
try {
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.removeItem(LEGACY_EMP_STORAGE_KEY);
  }
} catch (e) {
  // Ignore in non-browser/test environments
}

/**
 * Get today's local date string YYYY-MM-DD
 */
export const getTodayDateKey = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Automatically check and reset timer when local calendar date has rolled over.
 * Archives yesterday's worked seconds to kd_work_timer_history before resetting.
 * Returns true if a daily reset occurred, false otherwise.
 */
export const checkAndApplyDailyReset = () => {
  const today = getTodayDateKey();
  try {
    const raw = localStorage.getItem(NAV_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.date && parsed.date !== today) {
      // Archive previous day's completed worked seconds to history
      try {
        const historyRaw = localStorage.getItem(HISTORY_STORAGE_KEY) || '{}';
        const history = JSON.parse(historyRaw);
        history[parsed.date] = Math.max(0, Number(parsed.accumulatedSeconds) || 0);
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
      } catch (e) {}

      const reset = {
        date: today,
        isActive: false,
        accumulatedSeconds: 0,
        lastStartTime: null
      };
      saveNavTimer(reset);
      try {
        if (typeof window !== 'undefined' && window.dispatchEvent) {
          window.dispatchEvent(new CustomEvent('kd_nav_timer_updated', { detail: reset }));
        }
      } catch (e) {}
      return true;
    }
  } catch (e) {
    console.warn('[workTimerService] Daily reset check notice:', e);
  }
  return false;
};

/**
 * Format seconds into HH:MM:SS or Hh Mm Ss
 */
export const formatDuration = (totalSeconds = 0, format = 'clock') => {
  const safeSec = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSec / 3600);
  const minutes = Math.floor((safeSec % 3600) / 60);
  const seconds = safeSec % 60;

  if (format === 'clock') {
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  if (format === 'hms') {
    if (hours > 0) {
      return `${hours}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
    }
    return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
  }

  // Default compact text format: "00h 00m"
  return `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m`;
};

/**
 * Load navigation work timer from localStorage.
 * Guarantee: Default isActive is ALWAYS false. Never activates automatically.
 */
export const loadNavTimer = () => {
  const today = getTodayDateKey();
  try {
    const raw = localStorage.getItem(NAV_STORAGE_KEY);
    if (!raw) {
      return {
        date: today,
        isActive: false,
        accumulatedSeconds: 0,
        lastStartTime: null
      };
    }

    const parsed = JSON.parse(raw);
    // Rollover on new day: archive and reset count
    if (parsed.date !== today) {
      checkAndApplyDailyReset();
      return {
        date: today,
        isActive: false,
        accumulatedSeconds: 0,
        lastStartTime: null
      };
    }

    // Defensive check: if marked active but missing lastStartTime, normalize to inactive
    if (parsed.isActive && (!parsed.lastStartTime || typeof parsed.lastStartTime !== 'number')) {
      parsed.isActive = false;
      parsed.lastStartTime = null;
    }

    return {
      date: today,
      isActive: Boolean(parsed.isActive),
      accumulatedSeconds: Math.max(0, Number(parsed.accumulatedSeconds) || 0),
      lastStartTime: parsed.lastStartTime || null
    };
  } catch (e) {
    console.warn('[workTimerService] Failed to load nav timer:', e);
    return {
      date: today,
      isActive: false,
      accumulatedSeconds: 0,
      lastStartTime: null
    };
  }
};

/**
 * Save navigation work timer to localStorage
 */
export const saveNavTimer = (timer) => {
  try {
    localStorage.setItem(NAV_STORAGE_KEY, JSON.stringify(timer));
  } catch (e) {
    console.warn('[workTimerService] Failed to save nav timer:', e);
  }
};

/**
 * Get current total worked seconds for the navigation timer including any running active session.
 * Guarantees that if the date has rolled over, 0 is returned and daily reset is applied.
 */
export const getNavTimerSeconds = (timerData = null, nowTimestamp = Date.now()) => {
  checkAndApplyDailyReset();
  const current = timerData || loadNavTimer();
  if (current && current.date && current.date !== getTodayDateKey()) {
    return 0;
  }
  let total = current.accumulatedSeconds || 0;
  if (current.isActive && current.lastStartTime) {
    const elapsedSinceStart = Math.max(0, Math.floor((nowTimestamp - current.lastStartTime) / 1000));
    total += elapsedSinceStart;
  }
  return total;
};

/**
 * Toggle navigation work timer:
 * - If STOPPED: starts timer (isActive = true, lastStartTime = Date.now())
 * - If ACTIVE: stops timer (isActive = false, adds elapsed to accumulatedSeconds, lastStartTime = null)
 * Dispatches 'kd_nav_timer_updated' event to synchronize all listeners.
 */
export const toggleNavTimer = () => {
  checkAndApplyDailyReset();
  const current = loadNavTimer();
  const now = Date.now();
  const today = getTodayDateKey();

  let updated;
  if (current.isActive) {
    // STOP the running timer
    const elapsed = Math.max(0, Math.floor((now - (current.lastStartTime || now)) / 1000));
    updated = {
      date: today,
      isActive: false,
      accumulatedSeconds: (current.accumulatedSeconds || 0) + elapsed,
      lastStartTime: null
    };
  } else {
    // START the timer
    updated = {
      date: today,
      isActive: true,
      accumulatedSeconds: current.accumulatedSeconds || 0,
      lastStartTime: now
    };
  }

  saveNavTimer(updated);

  try {
    window.dispatchEvent(new CustomEvent('kd_nav_timer_updated', {
      detail: updated
    }));
  } catch (e) {}

  return updated;
};

/**
 * Reset navigation timer back to zero and stopped
 */
export const resetNavTimer = () => {
  const reset = {
    date: getTodayDateKey(),
    isActive: false,
    accumulatedSeconds: 0,
    lastStartTime: null
  };
  saveNavTimer(reset);
  try {
    window.dispatchEvent(new CustomEvent('kd_nav_timer_updated', { detail: reset }));
  } catch (e) {}
  return reset;
};

// Legacy stubs for backwards compatibility (safe no-op, returns 0/inactive)
export const loadAllTimers = () => ({});
export const saveAllTimers = () => {};
export const getEmployeeWorkedSeconds = () => 0;
export const toggleEmployeeActiveTimer = () => ({ isActive: false, todayWorkedSeconds: 0 });
export const getEmployeeTimer = () => ({ isActive: false, todayWorkedSeconds: 0 });

const workTimerService = {
  getTodayDateKey,
  checkAndApplyDailyReset,
  formatDuration,
  loadNavTimer,
  saveNavTimer,
  getNavTimerSeconds,
  toggleNavTimer,
  resetNavTimer,
  loadAllTimers,
  saveAllTimers,
  getEmployeeWorkedSeconds,
  toggleEmployeeActiveTimer,
  getEmployeeTimer
};

export default workTimerService;
