import { useEffect, useRef } from 'react';
import { synthEngine } from '../audio/synthEngine';

export function OscilloscopeScreen({ isPlaying, currentTime, duration, cutoff, activeStems }) {
  const canvasRef = useRef(null);
  const stateRef = useRef({ isPlaying, cutoff });
  stateRef.current = { isPlaying, cutoff };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId = null;

    const freqData = new Uint8Array(64);
    const waveData = new Uint8Array(128);
    let phase = 0;

    const draw = () => {
      const { isPlaying: playingNow, cutoff: cutoffNow } = stateRef.current;
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (canvas.width !== Math.floor(rect.width * dpr) || canvas.height !== Math.floor(rect.height * dpr)) {
        canvas.width = Math.floor(rect.width * dpr);
        canvas.height = Math.floor(rect.height * dpr);
      }

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Background dark OLED fill
      ctx.fillStyle = '#0d0e10';
      ctx.fillRect(0, 0, w, h);

      // Grid lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1 * dpr;
      const cols = 8;
      const rows = 4;
      for (let i = 1; i < cols; i++) {
        const x = (w / cols) * i;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let j = 1; j < rows; j++) {
        const y = (h / rows) * j;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Live audio data or subtle idle sine
      const hasAudio = synthEngine.getFrequencyData(freqData);
      synthEngine.getWaveformData(waveData);

      // Spectrum bars (lower layer)
      const barCount = 32;
      const barGap = 3 * dpr;
      const barWidth = (w - barGap * (barCount + 1)) / barCount;

      for (let i = 0; i < barCount; i++) {
        const raw = hasAudio ? freqData[i] / 255 : (Math.sin(phase * 0.8 + i * 0.35) * 0.5 + 0.5) * 0.14;
        const barH = Math.max(2 * dpr, raw * (h * 0.62));
        const x = barGap + i * (barWidth + barGap);
        const y = h - barH;
        ctx.fillStyle = playingNow ? 'rgba(255, 74, 28, 0.42)' : 'rgba(255, 74, 28, 0.18)';
        ctx.fillRect(x, y, barWidth, barH);
      }

      // Oscilloscope waveform trace
      ctx.beginPath();
      ctx.lineWidth = 2 * dpr;
      ctx.strokeStyle = playingNow ? '#f2f1ec' : 'rgba(242, 241, 236, 0.45)';

      const samples = waveData.length;
      for (let i = 0; i < samples; i++) {
        const x = (i / (samples - 1)) * w;
        let y;
        if (hasAudio) {
          const v = (waveData[i] - 128) / 128;
          y = h * 0.46 + v * (h * 0.36);
        } else {
          const idleWave = Math.sin(phase + (i / samples) * Math.PI * 4) * 0.06;
          y = h * 0.46 + idleWave * h;
        }
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Low-pass filter cutoff marker line
      const cutoffX = Math.max(12 * dpr, Math.min(w - 12 * dpr, cutoffNow * w));
      ctx.strokeStyle = 'rgba(255, 170, 43, 0.65)';
      ctx.lineWidth = 1.2 * dpr;
      ctx.setLineDash([4 * dpr, 4 * dpr]);
      ctx.beginPath();
      ctx.moveTo(cutoffX, 8 * dpr);
      ctx.lineTo(cutoffX, h - 8 * dpr);
      ctx.stroke();
      ctx.setLineDash([]);

      // Filter label
      ctx.fillStyle = '#ffaa2b';
      ctx.font = `${10 * dpr}px "JetBrains Mono", monospace`;
      const hz = Math.round(240 * Math.pow(14000 / 240, cutoffNow));
      const hzLabel = hz >= 1000 ? `${(hz / 1000).toFixed(1)}kHz` : `${hz}Hz`;
      ctx.fillText(`LPF ${hzLabel}`, Math.min(cutoffX + 6 * dpr, w - 72 * dpr), 18 * dpr);

      phase += playingNow ? 0.09 : 0.03;
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const activeCount = Object.values(activeStems).filter(Boolean).length;
  const pct = duration > 0 ? Math.round((currentTime / duration) * 100) : 0;

  return (
    <div className="oled-screen">
      <div className="oled-header">
        <span>CH 1-4 // {activeCount}/4 STEMS ACTIVE</span>
        <span className="oled-timecode">
          {isPlaying ? '● LIVE SYNTH' : '○ STANDBY'} · {pct}%
        </span>
      </div>
      <div className="canvas-stage">
        <canvas ref={canvasRef} aria-label="Real-time audio oscilloscope and frequency analyzer" />
      </div>
    </div>
  );
}
