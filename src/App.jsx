import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Disc3,
  Download,
  Film,
  Moon,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Share2,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { RELEASE_DATA } from './data/releaseData';
import { synthEngine } from './audio/synthEngine';
import { OscilloscopeScreen } from './components/OscilloscopeScreen';
import { FilmScreeningUnit } from './components/FilmScreeningUnit';

function formatClock(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(Math.floor(sec % 60)).padStart(2, '0');
  return `${m}:${s}`;
}

export default function App() {
  const [theme, setTheme] = useState('daylight'); // 'daylight' | 'obsidian'
  const [deckMode, setDeckMode] = useState('audio'); // 'audio' | 'film'
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [cutoff, setCutoff] = useState(0.78);
  const [volume, setVolume] = useState(0.75);
  const [uiSfx, setUiSfx] = useState(true);
  const [pipelineOpen, setPipelineOpen] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [toast, setToast] = useState(null);
  const [activeStems, setActiveStems] = useState({
    synth: true,
    bass: true,
    pulse: true,
    texture: true,
  });

  const showToast = useCallback((message) => {
    setToast(message);
    window.clearTimeout(window.__studioToastTimer);
    window.__studioToastTimer = window.setTimeout(() => setToast(null), 2400);
  }, []);

  // Sync theme attribute to <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Sync UI SFX preference
  useEffect(() => {
    synthEngine.uiSoundEnabled = uiSfx;
  }, [uiSfx]);

  // Playback timer loop
  useEffect(() => {
    if (!isPlaying) return undefined;
    const interval = setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + 0.1;
        if (next >= RELEASE_DATA.durationSec) {
          return 0; // loop seamlessly like a tape reel
        }
        return next;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [isPlaying]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => synthEngine.pause();
  }, []);

  const togglePlay = useCallback(() => {
    synthEngine.playMechanicalClick(980);
    setIsPlaying((prev) => {
      if (prev) {
        synthEngine.pause();
        return false;
      }
      synthEngine.start(currentTime);
      return true;
    });
  }, [currentTime]);

  const seekTo = useCallback((nextTime) => {
    const clamped = Math.max(0, Math.min(RELEASE_DATA.durationSec, nextTime));
    setCurrentTime(clamped);
    synthEngine.seekTo(clamped);
  }, []);

  const stepTime = useCallback(
    (delta) => {
      synthEngine.playMechanicalClick(1250);
      seekTo(currentTime + delta);
    },
    [currentTime, seekTo]
  );

  const toggleStem = useCallback((stemId) => {
    synthEngine.playMechanicalClick(1400);
    setActiveStems((prev) => {
      const nextVal = !prev[stemId];
      synthEngine.setStemMuted(stemId, nextVal);
      return { ...prev, [stemId]: nextVal };
    });
  }, []);

  const handleCutoffChange = (val) => {
    setCutoff(val);
    synthEngine.setCutoff(val);
  };

  const handleVolumeChange = (val) => {
    setVolume(val);
    synthEngine.setVolume(val);
  };

  const handleCopyShare = async () => {
    synthEngine.playMechanicalClick(1150);
    const shareText = `${RELEASE_DATA.subtitle}: ${RELEASE_DATA.title} — ${RELEASE_DATA.studio} (${window.location.href})`;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedId('share');
      showToast('RELEASE LINK COPIED TO CLIPBOARD');
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      showToast(shareText);
    }
  };

  const handleDownloadPressSheet = () => {
    synthEngine.playMechanicalClick(1050);
    const lines = [
      `${RELEASE_DATA.studio} — ${RELEASE_DATA.studioTagline}`,
      `RELEASE: ${RELEASE_DATA.subtitle}: ${RELEASE_DATA.title}`,
      `CATALOG: ${RELEASE_DATA.catalogId} | DATE: ${RELEASE_DATA.releaseDate}`,
      `FORMAT: ${RELEASE_DATA.format}`,
      `TEMPO / KEY: ${RELEASE_DATA.bpm} BPM / ${RELEASE_DATA.musicalKey}`,
      '',
      `LOGLINE:`,
      RELEASE_DATA.logline,
      '',
      `CREDITS:`,
      ...RELEASE_DATA.credits.map((c) => `- ${c.role}: ${c.name}`),
      '',
      `CHAPTERS:`,
      ...RELEASE_DATA.chapters.map((ch) => `- [${ch.code}] ${ch.title} — ${ch.note}`),
    ].join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${RELEASE_DATA.catalogId}_${RELEASE_DATA.title}_PRESS_SHEET.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('PRESS SHEET DOWNLOADED (.TXT)');
  };

  // Keyboard shortcuts for desktop power users
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'm' || e.key === 'M') {
        synthEngine.playMechanicalClick(1200);
        setDeckMode((prev) => (prev === 'audio' ? 'film' : 'audio'));
      } else if (e.key === 't' || e.key === 'T') {
        synthEngine.playMechanicalClick(1300);
        setTheme((prev) => (prev === 'daylight' ? 'obsidian' : 'daylight'));
      } else {
        const matchedLink = RELEASE_DATA.links.find((l) => l.shortcut === e.key);
        if (matchedLink) {
          synthEngine.playMechanicalClick(1150);
          window.open(matchedLink.url, '_blank', 'noopener,noreferrer');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlay]);

  const currentChapter = useMemo(() => {
    let active = RELEASE_DATA.chapters[0];
    for (const ch of RELEASE_DATA.chapters) {
      if (currentTime >= ch.time) active = ch;
    }
    return active;
  }, [currentTime]);

  return (
    <div className="studio-shell">
      {toast && <div className="studio-toast">{toast}</div>}

      <main className="hardware-chassis">
        {/* TOP BEZEL */}
        <header className="chassis-topbar">
          <div className="brand-lockup">
            <span className="screw-head" aria-hidden="true" />
            <span className="brand-name">{RELEASE_DATA.studio}</span>
            <span className="brand-tag">{RELEASE_DATA.studioTagline}</span>
          </div>

          <div className="topbar-controls">
            <div className="led-pill" aria-live="polite">
              <span className={`led-dot ${isPlaying ? 'playing' : ''}`} />
              <span>{isPlaying ? `TX ACTIVE · ${RELEASE_DATA.bpm} BPM` : 'UNIT READY'}</span>
            </div>

            <button
              type="button"
              className="hw-key"
              onClick={() => {
                setUiSfx((prev) => !prev);
              }}
              title="Toggle mechanical switch click sound"
            >
              {uiSfx ? <Volume2 size={13} /> : <VolumeX size={13} />}
              <span>SFX {uiSfx ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              className="hw-key"
              onClick={() => {
                synthEngine.playMechanicalClick(1320);
                setTheme((prev) => (prev === 'daylight' ? 'obsidian' : 'daylight'));
              }}
              title="Switch chassis finish (Shortcut: T)"
            >
              {theme === 'daylight' ? <Moon size={13} /> : <Sun size={13} />}
              <span>{theme === 'daylight' ? 'OBSIDIAN' : 'DAYLIGHT'}</span>
            </button>

            <button type="button" className="hw-key dark" onClick={handleCopyShare}>
              {copiedId === 'share' ? <Check size={13} /> : <Share2 size={13} />}
              <span>{copiedId === 'share' ? 'COPIED' : 'SHARE'}</span>
            </button>
          </div>
        </header>

        {/* MAIN 2-COLUMN HARDWARE GRID */}
        <div className="chassis-grid">
          {/* LEFT COLUMN: COVER SLEEVE & SPECS */}
          <aside className="cover-column">
            <div className="release-header-meta">
              <span className="catalog-badge">{RELEASE_DATA.catalogId}</span>
              <span>{RELEASE_DATA.edition}</span>
            </div>

            <div className="title-block">
              <div className="title-kicker">{RELEASE_DATA.subtitle}</div>
              <h1>{RELEASE_DATA.title}</h1>
              <p className="title-logline">{RELEASE_DATA.logline}</p>
            </div>

            <div className={`cover-frame ${isPlaying ? 'is-playing' : ''}`}>
              <img src="./cover.jpg" alt={`${RELEASE_DATA.title} album and film cover artwork`} />
              <div className="cover-corner-tag">{RELEASE_DATA.musicalKey} // {RELEASE_DATA.bpm} BPM</div>
              <div className="cover-bottom-strip">
                <span>{currentChapter.title}</span>
                <span>
                  {formatClock(currentTime)} / {formatClock(RELEASE_DATA.durationSec)}
                </span>
              </div>
            </div>

            <div className="spec-matrix" aria-label="Release technical specifications">
              <div className="spec-cell">
                <div className="spec-label">FORMAT</div>
                <div className="spec-value">FILM + SINGLE</div>
              </div>
              <div className="spec-cell">
                <div className="spec-label">RUNTIME</div>
                <div className="spec-value">03:12 (24FPS)</div>
              </div>
              <div className="spec-cell">
                <div className="spec-label">ASPECT RATIO</div>
                <div className="spec-value">2.39:1 SCOPE</div>
              </div>
              <div className="spec-cell">
                <div className="spec-label">RELEASED</div>
                <div className="spec-value">{RELEASE_DATA.releaseDate}</div>
              </div>
            </div>
          </aside>

          {/* RIGHT COLUMN: PLAYER DECK, CHAPTERS, LINKS, CREDITS */}
          <div className="deck-column">
            {/* 01 // SIGNAL DECK */}
            <section className="deck-section" aria-label="Audio and Film Player">
              <div className="section-bar">
                <div className="section-title">
                  <span className="section-index">01 //</span>
                  <span>SIGNAL DECK</span>
                </div>

                <div className="mode-switch" role="tablist" aria-label="Player mode">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={deckMode === 'audio'}
                    className={`mode-btn ${deckMode === 'audio' ? 'active' : ''}`}
                    onClick={() => {
                      synthEngine.playMechanicalClick(1200);
                      setDeckMode('audio');
                    }}
                  >
                    <Disc3 size={13} />
                    <span>AUDIO SYNTH</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={deckMode === 'film'}
                    className={`mode-btn ${deckMode === 'film' ? 'active' : ''}`}
                    onClick={() => {
                      synthEngine.playMechanicalClick(1200);
                      setDeckMode('film');
                    }}
                  >
                    <Film size={13} />
                    <span>FILM TRAILER</span>
                  </button>
                </div>
              </div>

              {deckMode === 'audio' ? (
                <OscilloscopeScreen
                  isPlaying={isPlaying}
                  currentTime={currentTime}
                  duration={RELEASE_DATA.durationSec}
                  cutoff={cutoff}
                  activeStems={activeStems}
                />
              ) : (
                <FilmScreeningUnit
                  isPlaying={isPlaying}
                  currentTime={currentTime}
                  currentChapter={currentChapter}
                  aspectRatio={RELEASE_DATA.aspectRatio}
                  youtubeEmbedId={RELEASE_DATA.youtubeEmbedId}
                  onTogglePlay={togglePlay}
                />
              )}

              {/* Transport & Faders */}
              <div className="transport-bar">
                <div className="scrubber-row">
                  <span className="time-readout">{formatClock(currentTime)}</span>
                  <input
                    type="range"
                    className="hw-slider"
                    min={0}
                    max={RELEASE_DATA.durationSec}
                    step={0.5}
                    value={currentTime}
                    onChange={(e) => seekTo(Number(e.target.value))}
                    aria-label="Seek timeline"
                  />
                  <span className="time-readout end">{formatClock(RELEASE_DATA.durationSec)}</span>
                </div>

                <div className="transport-buttons">
                  <div className="transport-left">
                    <button type="button" className="hw-key orange" onClick={togglePlay}>
                      {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                      <span>{isPlaying ? 'PAUSE' : 'PLAY'}</span>
                    </button>

                    <button type="button" className="hw-key" onClick={() => stepTime(-10)} title="Back 10s">
                      <RotateCcw size={13} />
                      <span>-10S</span>
                    </button>

                    <button type="button" className="hw-key" onClick={() => stepTime(10)} title="Forward 10s">
                      <RotateCw size={13} />
                      <span>+10S</span>
                    </button>
                  </div>

                  <div className="knob-controls">
                    <label className="fader-mini">
                      <span>LPF</span>
                      <input
                        type="range"
                        className="hw-slider"
                        min={0.05}
                        max={1}
                        step={0.01}
                        value={cutoff}
                        onChange={(e) => handleCutoffChange(Number(e.target.value))}
                        aria-label="Low-pass filter cutoff"
                      />
                    </label>
                    <label className="fader-mini">
                      <span>VOL</span>
                      <input
                        type="range"
                        className="hw-slider"
                        min={0}
                        max={1}
                        step={0.01}
                        value={volume}
                        onChange={(e) => handleVolumeChange(Number(e.target.value))}
                        aria-label="Master volume"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* 4-Stem Interactive Pads */}
              <div className="stems-grid" aria-label="Interactive audio stems">
                {RELEASE_DATA.stems.map((stem) => {
                  const active = activeStems[stem.id];
                  return (
                    <button
                      key={stem.id}
                      type="button"
                      className={`stem-pad ${active ? '' : 'muted'}`}
                      onClick={() => toggleStem(stem.id)}
                      aria-pressed={active}
                    >
                      <div className="stem-pad-top">
                        <span>{stem.label}</span>
                        <span
                          className="stem-led"
                          style={{
                            background: active ? stem.color : 'transparent',
                            boxShadow: active ? `0 0 6px ${stem.color}` : 'none',
                          }}
                        />
                      </div>
                      <span className="stem-desc">{stem.desc}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 02 // SCENE TIMELINE */}
            <section className="deck-section" aria-label="Film and Track Chapters">
              <div className="section-bar">
                <div className="section-title">
                  <span className="section-index">02 //</span>
                  <span>SCENE CUE MARKERS</span>
                </div>
                <span className="brand-tag">CLICK TO JUMP</span>
              </div>

              <div className="chapters-list">
                {RELEASE_DATA.chapters.map((ch) => {
                  const isCurrent = currentChapter.code === ch.code;
                  return (
                    <button
                      key={ch.code}
                      type="button"
                      className={`chapter-btn ${isCurrent ? 'active' : ''}`}
                      onClick={() => {
                        synthEngine.playMechanicalClick(1320);
                        seekTo(ch.time);
                        if (!isPlaying) {
                          synthEngine.start(ch.time);
                          setIsPlaying(true);
                        }
                      }}
                    >
                      <span className="chapter-time">{ch.code}</span>
                      <div>
                        <div className="chapter-title">{ch.title}</div>
                        <div className="chapter-note">{ch.note}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 03 // STREAM & DOWNLOAD LINKS */}
            <section className="deck-section" aria-label="Streaming and Press Links">
              <div className="section-bar">
                <div className="section-title">
                  <span className="section-index">03 //</span>
                  <span>LISTEN &amp; SCREEN</span>
                </div>

                <div style={{ display: 'flex', gap: '6px' }}>
                  <button type="button" className="hw-key" onClick={handleDownloadPressSheet}>
                    <Download size={12} />
                    <span>PRESS SHEET</span>
                  </button>
                  <button
                    type="button"
                    className="hw-key"
                    onClick={() => {
                      navigator.clipboard?.writeText(
                        `${RELEASE_DATA.subtitle}: ${RELEASE_DATA.title} — ${RELEASE_DATA.logline}`
                      );
                      synthEngine.playMechanicalClick(1100);
                      showToast('PRESS BLURB COPIED');
                    }}
                  >
                    <Copy size={12} />
                    <span>COPY BIO</span>
                  </button>
                </div>
              </div>

              <div className="links-grid">
                {RELEASE_DATA.links.map((item) => (
                  <a
                    key={item.id}
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className={`platform-link ${item.accent ? 'featured' : ''}`}
                    onClick={() => synthEngine.playMechanicalClick(1150)}
                  >
                    <div>
                      <div className="platform-name">{item.label}</div>
                      <div className="platform-sub">{item.sub}</div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span className="shortcut-cap">{item.shortcut}</span>
                      <ArrowUpRight size={14} />
                    </div>
                  </a>
                ))}
              </div>
            </section>

            {/* 04 // CREDITS & AI PIPELINE */}
            <section className="deck-section" aria-label="Production Credits">
              <div className="section-bar">
                <div className="section-title">
                  <span className="section-index">04 //</span>
                  <span>PRODUCTION CREDITS</span>
                </div>

                <button
                  type="button"
                  className="hw-key"
                  onClick={() => {
                    synthEngine.playMechanicalClick(1050);
                    setPipelineOpen((prev) => !prev);
                  }}
                >
                  <span>AI PIPELINE LOG</span>
                  {pipelineOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                </button>
              </div>

              <div className="credits-table">
                {RELEASE_DATA.credits.map((c) => (
                  <div key={c.code} className="credit-row">
                    <span className="credit-code">{c.code}</span>
                    <span className="credit-role">{c.role}</span>
                    <span className="credit-name">{c.name}</span>
                  </div>
                ))}
              </div>

              {pipelineOpen && (
                <div className="pipeline-drawer">
                  {RELEASE_DATA.pipelineNotes.map((note) => (
                    <div key={note.label} className="pipeline-item">
                      <span className="pipeline-k">{note.label}</span>
                      <span className="pipeline-v">{note.value}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>

        {/* FOOTER */}
        <footer className="chassis-footer">
          <span>
            © 2026 {RELEASE_DATA.studio} · ALL FREQUENCIES ARCHIVED · CAT. {RELEASE_DATA.catalogId}
          </span>
          <div className="kbd-hints">
            <span>
              <span className="kbd-chip">SPACE</span> PLAY/PAUSE
            </span>
            <span>
              <span className="kbd-chip">M</span> AUDIO/FILM
            </span>
            <span>
              <span className="kbd-chip">T</span> CHASSIS
            </span>
          </div>
        </footer>
      </main>

      {/* MOBILE STICKY MINI-TRANSPORT DOCK */}
      <div className="mobile-dock" aria-label="Mobile playback controls">
        <div className="mobile-dock-meta">
          <div className="mobile-dock-title">
            {RELEASE_DATA.subtitle}: {RELEASE_DATA.title}
          </div>
          <div className="mobile-dock-sub">
            {currentChapter.title} · {formatClock(currentTime)} / {formatClock(RELEASE_DATA.durationSec)}
          </div>
        </div>
        <button type="button" className="hw-key orange" onClick={togglePlay}>
          {isPlaying ? <Pause size={14} /> : <Play size={14} />}
          <span>{isPlaying ? 'PAUSE' : 'PLAY'}</span>
        </button>
      </div>
    </div>
  );
}
