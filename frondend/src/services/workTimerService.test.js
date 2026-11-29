import workTimerService, {
  getTodayDateKey,
  checkAndApplyDailyReset,
  formatDuration,
  loadNavTimer,
  saveNavTimer,
  getNavTimerSeconds,
  toggleNavTimer,
  resetNavTimer
} from './workTimerService';

describe('workTimerService - Navigation Work Timer', () => {
  beforeEach(() => {
    localStorage.clear();
    jest.clearAllMocks();
  });

  test('default timer state is ALWAYS inactive and zero seconds (never auto-activates)', () => {
    const timer = loadNavTimer();
    expect(timer.isActive).toBe(false);
    expect(timer.accumulatedSeconds).toBe(0);
    expect(timer.lastStartTime).toBeNull();
    expect(timer.date).toBe(getTodayDateKey());
    expect(getNavTimerSeconds(timer)).toBe(0);
  });

  test('clicking toggle starts the timer with active state', () => {
    const started = toggleNavTimer();
    expect(started.isActive).toBe(true);
    expect(typeof started.lastStartTime).toBe('number');
    expect(started.lastStartTime).toBeGreaterThan(0);

    const loaded = loadNavTimer();
    expect(loaded.isActive).toBe(true);
  });

  test('clicking toggle again stops the timer and saves accumulated seconds', () => {
    // Start timer at T0
    const t0 = 1000000000000;
    jest.spyOn(Date, 'now').mockReturnValue(t0);
    toggleNavTimer();

    // Advance 45 seconds to T0 + 45000
    const t1 = t0 + 45000;
    Date.now.mockReturnValue(t1);

    // Stop timer
    const stopped = toggleNavTimer();
    expect(stopped.isActive).toBe(false);
    expect(stopped.lastStartTime).toBeNull();
    expect(stopped.accumulatedSeconds).toBe(45);

    // Verify persisted
    const loaded = loadNavTimer();
    expect(loaded.isActive).toBe(false);
    expect(loaded.accumulatedSeconds).toBe(45);
    expect(getNavTimerSeconds(loaded)).toBe(45);
  });

  test('restarting adds to previously accumulated seconds', () => {
    // 30 seconds already saved
    saveNavTimer({
      date: getTodayDateKey(),
      isActive: false,
      accumulatedSeconds: 30,
      lastStartTime: null
    });

    const t0 = 2000000000000;
    jest.spyOn(Date, 'now').mockReturnValue(t0);
    toggleNavTimer(); // restart

    // Advance 20 seconds
    const t1 = t0 + 20000;
    Date.now.mockReturnValue(t1);

    expect(getNavTimerSeconds()).toBe(50); // 30 + 20

    const stopped = toggleNavTimer(); // stop again
    expect(stopped.accumulatedSeconds).toBe(50);
    expect(stopped.isActive).toBe(false);
  });

  test('resetNavTimer resets accumulated seconds to zero and stops timer', () => {
    saveNavTimer({
      date: getTodayDateKey(),
      isActive: true,
      accumulatedSeconds: 120,
      lastStartTime: Date.now() - 5000
    });

    const reset = resetNavTimer();
    expect(reset.isActive).toBe(false);
    expect(reset.accumulatedSeconds).toBe(0);
    expect(reset.lastStartTime).toBeNull();
  });

  test('formatDuration formats clock and text formats correctly', () => {
    expect(formatDuration(0, 'clock')).toBe('00:00:00');
    expect(formatDuration(65, 'clock')).toBe('00:01:05');
    expect(formatDuration(3665, 'clock')).toBe('01:01:05');

    expect(formatDuration(3665, 'hms')).toBe('1h 01m 05s');
    expect(formatDuration(75, 'hms')).toBe('1m 15s');
  });

  test('rollover resets yesterday data to today inactive state', () => {
    saveNavTimer({
      date: '2020-01-01',
      isActive: true,
      accumulatedSeconds: 5000,
      lastStartTime: 1577836800000
    });

    const loaded = loadNavTimer();
    expect(loaded.date).toBe(getTodayDateKey());
    expect(loaded.isActive).toBe(false);
    expect(loaded.accumulatedSeconds).toBe(0);
  });

  test('checkAndApplyDailyReset archives yesterday data and resets to 0 seconds', () => {
    saveNavTimer({
      date: '2026-11-28',
      isActive: false,
      accumulatedSeconds: 14400, // 4 hours
      lastStartTime: null
    });

    const wasReset = checkAndApplyDailyReset();
    expect(wasReset).toBe(true);

    const loaded = loadNavTimer();
    expect(loaded.date).toBe(getTodayDateKey());
    expect(loaded.accumulatedSeconds).toBe(0);
    expect(loaded.isActive).toBe(false);

    // Verify history archived
    const history = JSON.parse(localStorage.getItem('kd_work_timer_history') || '{}');
    expect(history['2026-11-28']).toBe(14400);

    // Second check returns false as it is already today
    expect(checkAndApplyDailyReset()).toBe(false);
  });

  test('getNavTimerSeconds automatically detects day rollover and returns 0', () => {
    saveNavTimer({
      date: '2026-11-01',
      isActive: false,
      accumulatedSeconds: 7200,
      lastStartTime: null
    });

    expect(getNavTimerSeconds()).toBe(0);
  });
});
