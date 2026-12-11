import { useState } from 'react';
import { Film, Youtube } from 'lucide-react';

function formatSmpte(seconds) {
  const hrs = '00';
  const mins = String(Math.floor(seconds / 60)).padStart(2, '0');
  const secs = String(Math.floor(seconds % 60)).padStart(2, '0');
  const frames = String(Math.floor((seconds % 1) * 24)).padStart(2, '0');
  return `${hrs}:${mins}:${secs}:${frames}`;
}

export function FilmScreeningUnit({
  isPlaying,
  currentTime,
  currentChapter,
  aspectRatio,
  youtubeEmbedId,
  onTogglePlay,
}) {
  const [sourceMode, setSourceMode] = useState('reel'); // 'reel' | 'embed'

  return (
    <div className="oled-screen">
      <div className="oled-header">
        <span>24FPS // {aspectRatio}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={() => setSourceMode(sourceMode === 'reel' ? 'embed' : 'reel')}
            style={{
              background: 'rgba(255,255,255,0.08)',
              color: '#f2f1ec',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: '3px',
              padding: '2px 7px',
              fontSize: '9px',
              fontFamily: 'var(--font-mono)',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            {sourceMode === 'reel' ? <Youtube size={11} /> : <Film size={11} />}
            {sourceMode === 'reel' ? 'SWITCH TO YOUTUBE EMBED' : 'SWITCH TO STUDIO REEL'}
          </button>
          <span className="oled-timecode">{formatSmpte(currentTime)}</span>
        </div>
      </div>

      {sourceMode === 'embed' ? (
        <div className="film-stage">
          <iframe
            className="film-iframe"
            src={`https://www.youtube.com/embed/${youtubeEmbedId}?rel=0&modestbranding=1`}
            title="AFTERGLOW Trailer Embed"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : (
        <div
          className={`film-stage film-crop-bars ${isPlaying ? 'playing' : ''}`}
          onClick={onTogglePlay}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onTogglePlay();
          }}
          style={{ cursor: 'pointer' }}
          title="Click to Play / Pause screening reel"
        >
          <img
            src="./film-still.jpg"
            alt="AFTERGLOW short film still inside brutalist relay hall"
            className="film-still"
          />
          <div className="film-overlay-hud">
            <div className="film-hud-top">
              <span className="film-rec-badge">
                <span className={`led-dot ${isPlaying ? 'playing' : ''}`} />
                {isPlaying ? 'SCREENING // REEL A' : 'PAUSED // CLICK TO SCREEN'}
              </span>
              <span>KODAK 2383 LUT</span>
            </div>
            <div className="film-hud-bottom">
              <span>SCENE: {currentChapter?.title || 'CARRIER WAVE'}</span>
              <span>{currentChapter?.note || ''}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
