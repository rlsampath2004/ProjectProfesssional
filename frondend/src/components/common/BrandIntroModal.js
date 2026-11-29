import React, { useState, useEffect, useCallback, useRef } from 'react';

/**
 * Premium Fullscreen Cinematic Video Intro Modal.
 * Enhancements:
 *  - Adaptive Fit Mode: Defaults to 'cover' (edge-to-edge full bleed) with toggle to 'contain' (true aspect).
 *  - Ambilight Ambient Aura: Dynamic synchronized background glow that reflects video colors, eliminating dead space.
 *  - Ultra-Sharp Picture Quality: Hardware GPU-accelerated contrast, color saturation, and anti-aliasing filters.
 *  - Audio Engine: Instant unmute button and click-to-sound for the native video soundtrack.
 *  - Telemetry HUD: Real-time timecode, 60fps indicator, and glowing progress scrubber.
 *  - Auto-open: Smoothly dissolves into the live Command Center on completion.
 */
export default function BrandIntroModal({ isOpen, onClose, theme = 'dark' }) {
  const [isEnding, setIsEnding] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [fitMode, setFitMode] = useState('cover'); // 'cover' (edge-to-edge) or 'contain' (native frame)
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [progress, setProgress] = useState(0);

  const videoRef = useRef(null);
  const ambientVideoRef = useRef(null);

  const handleComplete = useCallback(() => {
    setIsEnding(true);
    try {
      sessionStorage.setItem('kd_intro_seen', 'true');
    } catch (e) {}
    setTimeout(() => {
      onClose();
    }, 450);
  }, [onClose]);

  // Video finished playing -> automatically enter Command Center
  const handleVideoEnded = () => {
    handleComplete();
  };

  // Sync ambient backlight with primary video playback
  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const cur = videoRef.current.currentTime;
    const dur = videoRef.current.duration || 0;
    setCurrentTime(cur);
    setDuration(dur);
    if (dur > 0) {
      setProgress(Math.min(100, (cur / dur) * 100));
    }

    // Keep ambient video in lockstep if drift occurs
    if (ambientVideoRef.current) {
      if (Math.abs(ambientVideoRef.current.currentTime - cur) > 0.3) {
        ambientVideoRef.current.currentTime = cur;
      }
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration || 0);
    }
  };

  // Toggle Mute / Sound
  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (videoRef.current) {
        videoRef.current.muted = next;
      }
      return next;
    });
  }, []);

  // Toggle Fit Mode (Full Bleed vs Native Aspect)
  const toggleFitMode = useCallback(() => {
    setFitMode((prev) => (prev === 'cover' ? 'contain' : 'cover'));
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setIsEnding(false);
      setProgress(0);
      setCurrentTime(0);
      return;
    }

    // Start video playback automatically
    const startPlayback = () => {
      if (videoRef.current) {
        try {
          videoRef.current.currentTime = 0;
          const p = videoRef.current.play();
          if (p && typeof p.catch === 'function') {
            p.catch(() => {});
          }
        } catch (e) {}
      }
      if (ambientVideoRef.current) {
        try {
          ambientVideoRef.current.currentTime = 0;
          const p = ambientVideoRef.current.play();
          if (p && typeof p.catch === 'function') {
            p.catch(() => {});
          }
        } catch (e) {}
      }
    };
    startPlayback();

    // Keyboard controls (ESC to skip, M to mute, F to toggle fit)
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleComplete();
      } else if (e.key === 'm' || e.key === 'M') {
        toggleMute();
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFitMode();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, handleComplete, toggleMute, toggleFitMode]);

  if (!isOpen) return null;

  const formatSeconds = (sec) => {
    const s = Math.floor(sec % 60);
    const ms = Math.floor((sec % 1) * 10);
    return `0${s}.${ms}s`;
  };

  return (
    <div
      className={`kd-fullscreen-video-overlay theme-${theme} ${isEnding ? 'is-closing' : ''} fit-${fitMode}`}
      role="dialog"
      aria-modal="true"
      aria-label="Brand Video Intro"
    >
      {/* Dynamic Ambilight Backlight (synchronously mirrors video colors for depth) */}
      <div className="kd-ambient-glow-wrapper" aria-hidden="true">
        <video
          ref={ambientVideoRef}
          src={`${process.env.PUBLIC_URL}/videos/laptop_smartphone_intro.mp4`}
          className="kd-ambient-video-layer"
          playsInline
          muted
          autoPlay
        />
      </div>

      {/* Cinematic Vignette & Edge Accents */}
      <div className="kd-cinematic-vignette" style={{ pointerEvents: 'none' }}></div>

      {/* Top Floating Telemetry & Controls */}
      <div className="kd-video-top-bar d-flex align-items-center justify-content-between">
        <div className="kd-video-stamp font-monospace d-flex align-items-center gap-2">
          <span className="kd-live-dot"></span>
          <span className="fw-bold">KD://HARDWARE-SYNCHRONIZATION</span>
          <span className="text-secondary d-none d-md-inline">| REC.709 ENHANCED</span>
          <span className="badge bg-primary bg-opacity-25 text-info border border-info border-opacity-25 d-none d-sm-inline ms-1">
            60 FPS HDR
          </span>
        </div>

        <div className="d-flex align-items-center gap-2">
          {/* Fit Mode Toggle (Cover / Contain) */}
          <button
            type="button"
            className="kd-video-ctrl-btn"
            onClick={toggleFitMode}
            title={fitMode === 'cover' ? 'Switch to True Aspect (Letterbox)' : 'Switch to Full Screen (Edge-to-Edge)'}
          >
            <i className={`bi ${fitMode === 'cover' ? 'bi-fullscreen-exit' : 'bi-arrows-fullscreen'}`}></i>
            <span className="d-none d-sm-inline ms-1">
              {fitMode === 'cover' ? 'FULL BLEED' : 'FIT ASPECT'}
            </span>
          </button>

          {/* Audio Mute/Unmute toggle */}
          <button
            type="button"
            className="kd-video-ctrl-btn"
            onClick={toggleMute}
            title={isMuted ? 'Click to Unmute Audio' : 'Click to Mute Audio'}
          >
            <i className={`bi ${isMuted ? 'bi-volume-mute-fill text-warning' : 'bi-volume-up-fill text-info'}`}></i>
            <span className="d-none d-sm-inline ms-1">{isMuted ? 'UNMUTE' : 'AUDIO'}</span>
          </button>

          {/* Skip Button */}
          <button
            type="button"
            className="kd-video-skip-btn"
            onClick={handleComplete}
            title="Skip Intro (Press ESC)"
          >
            <span>Skip</span>
            <i className="bi bi-chevron-right ms-1"></i>
            <span className="kd-esc-badge ms-1.5">ESC</span>
          </button>
        </div>
      </div>

      {/* Primary Video Container */}
      <div className="kd-fullscreen-video-container" onClick={toggleMute}>
        <video
          ref={videoRef}
          src={`${process.env.PUBLIC_URL}/videos/laptop_smartphone_intro.mp4`}
          className={`kd-fullscreen-video fit-${fitMode}`}
          playsInline
          muted={isMuted}
          autoPlay
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={handleVideoEnded}
        />

        {/* Ambient Click-for-sound Floating Callout (when muted) */}
        {isMuted && (
          <div className="kd-sound-hint-pill" onClick={toggleMute}>
            <i className="bi bi-volume-up-fill text-warning pulse-icon me-1.5"></i>
            <span>CLICK ANYWHERE FOR SOUND</span>
          </div>
        )}
      </div>

      {/* Bottom Telemetry HUD & Scrubber Bar */}
      <div className="kd-video-bottom-bar">
        <div className="d-flex align-items-center justify-content-between font-monospace small mb-1 text-secondary px-4">
          <div className="d-flex align-items-center gap-2" style={{ fontSize: '11px' }}>
            <span className="spinner-grow spinner-grow-sm text-info" style={{ width: '6px', height: '6px' }}></span>
            <span>SYSTEM REASSEMBLY IN PROGRESS</span>
          </div>
          <div style={{ fontSize: '11px' }}>
            <span className="text-white">{formatSeconds(currentTime)}</span>
            <span className="text-secondary mx-1">/</span>
            <span>{formatSeconds(duration)}</span>
          </div>
        </div>

        {/* Luminous Progress Track */}
        <div className="kd-video-progress-track">
          <div className="kd-video-progress-bar" style={{ width: `${progress}%` }}>
            <span className="kd-video-progress-glow-head"></span>
          </div>
        </div>
      </div>
    </div>
  );
}
