import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import CityInfinite from './CityInfinite';
import './cinematicHero.css';

const LOOP_MS = 30_000;
const PHASES = [
  { label: 'Survol', time: 0, altitude: '420 m' },
  { label: 'Approche', time: 4_800, altitude: '18 m' },
  { label: 'Intérieur', time: 11_400, altitude: '2 m' },
  { label: 'Ville infinie', time: 18_000, altitude: '120 m' },
];
const StaticCityInfinite = memo(CityInfinite);
const DOOR_STYLE = { left: '47.1%', top: '48.3%', width: '8.9%', height: '23.1%' };

function phaseAt(time) {
  for (let index = PHASES.length - 1; index > 0; index -= 1) {
    if (time >= PHASES[index].time) return index;
  }
  return 0;
}

function formatTime(time) {
  return `00:${String(Math.floor(time / 1000)).padStart(2, '0')}`;
}

export default function CinematicHeroScene() {
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [cycleKey, setCycleKey] = useState(0);
  const [delaySec, setDelaySec] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const elapsedRef = useRef(0);
  const pausedRef = useRef(false);
  const displayElapsed = prefersReducedMotion ? PHASES[3].time : elapsed;
  const activePhase = phaseAt(displayElapsed);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleMotionPreferenceChange = (event) => {
      setPrefersReducedMotion(event.matches);
      elapsedRef.current = 0;
      pausedRef.current = false;
      setPaused(false);
      setElapsed(0);
      setDelaySec(0);
      setCycleKey((key) => key + 1);
    };
    mediaQuery.addEventListener('change', handleMotionPreferenceChange);
    return () => mediaQuery.removeEventListener('change', handleMotionPreferenceChange);
  }, []);

  useEffect(() => {
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const delta = now - last;
      last = now;
      if (pausedRef.current || prefersReducedMotion) return;

      elapsedRef.current = (elapsedRef.current + delta) % LOOP_MS;
      setElapsed(elapsedRef.current);
    }, 250);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion]);

  const jumpTo = useCallback((time) => {
    elapsedRef.current = time;
    setElapsed(time);
    setDelaySec(-time / 1000);
    setCycleKey((key) => key + 1);
    pausedRef.current = false;
    setPaused(false);
  }, []);

  const togglePause = () => {
    setPaused((previous) => {
      pausedRef.current = !previous;
      return !previous;
    });
  };

  const delayStyle = { animationDelay: `${delaySec}s` };

  return (
    <>
      <div className={`cinematic-scene${paused ? ' cinematic-paused' : ''}`} aria-hidden="true">
        <div className="cinematic-stages" key={cycleKey}>
          <div className="cinematic-image-stage">
            <div className="cinematic-image-frame anim-aerial" style={{ ...delayStyle, transformOrigin: '58% 42%' }}>
              <img src="/images/city-aerial.jpg" alt="" draggable="false" />
            </div>
          </div>

          <div className="cinematic-image-stage">
            <div className="cinematic-image-frame anim-house" style={{ ...delayStyle, transformOrigin: '51.5% 60%' }}>
              <img src="/images/house-exterior.jpg" alt="" draggable="false" />
              <div className="anim-spill cinematic-light-spill" style={delayStyle} />
              <div className="cinematic-door-frame" style={{ ...DOOR_STYLE, perspective: '640px' }}>
                <div className="cinematic-door-reveal">
                  <img src="/images/interior.jpg" alt="" draggable="false" />
                </div>
                <div className="anim-door cinematic-door" style={delayStyle}>
                  <span className="cinematic-door-handle" />
                </div>
              </div>
            </div>
          </div>

          <div className="cinematic-image-stage">
            <div className="cinematic-image-frame anim-interior" style={{ ...delayStyle, transformOrigin: '51% 58%' }}>
              <img src="/images/interior.jpg" alt="" draggable="false" />
            </div>
          </div>

          <div className="anim-city cinematic-city-stage" style={delayStyle}>
            <StaticCityInfinite />
          </div>
        </div>
      </div>

      <div className="cinematic-camera-hud" aria-hidden="true">
        <span className="cinematic-corner cinematic-corner-tl" />
        <span className="cinematic-corner cinematic-corner-tr" />
        <span className="cinematic-corner cinematic-corner-bl" />
        <span className="cinematic-corner cinematic-corner-br" />
        <span className={`cinematic-reticle${activePhase < 2 ? ' is-visible' : ''}`}>
          <i /><i /><i /><i /><b />
        </span>
        <div className="cinematic-record">
          <span className="cinematic-record-dot" />
          LOGEZY <time>{formatTime(displayElapsed)}</time>
        </div>
        <div className="cinematic-altitude">
          <span>VISITE IMMOBILIÈRE</span>
          <strong>ALT. {PHASES[activePhase].altitude}</strong>
          <small>{PHASES[activePhase].label}</small>
        </div>
      </div>

      <div className="cinematic-controls" aria-label="Contrôles de l’animation du hero">
        <button
          type="button"
          className="cinematic-control-button cinematic-play-button"
          onClick={togglePause}
          aria-label={paused ? 'Reprendre l’animation' : 'Mettre l’animation en pause'}
          title={paused ? 'Reprendre' : 'Pause'}
        >
          {paused ? <Play size={16} fill="currentColor" /> : <Pause size={16} fill="currentColor" />}
        </button>

        <div className="cinematic-timeline">
          <div className="cinematic-phase-buttons">
            {PHASES.map((phase, index) => (
              <button
                type="button"
                key={phase.label}
                className={`cinematic-phase-button${activePhase === index ? ' is-active' : ''}`}
                onClick={() => jumpTo(phase.time)}
                aria-label={`Aller à la séquence : ${phase.label}`}
                aria-current={activePhase === index ? 'step' : undefined}
              >
                <span className="cinematic-phase-mark" />
                <span className="cinematic-phase-label">{phase.label}</span>
              </button>
            ))}
          </div>
          <div
            className="cinematic-progress-track"
            role="progressbar"
            aria-label="Progression de l’animation"
            aria-valuemin={0}
            aria-valuemax={LOOP_MS}
            aria-valuenow={Math.round(displayElapsed)}
            aria-valuetext={`${formatTime(displayElapsed)} sur 00:30`}
          >
            <span style={{ width: `${(displayElapsed / LOOP_MS) * 100}%` }} />
          </div>
        </div>

        <time className="cinematic-timecode">{formatTime(displayElapsed)}</time>
        <button
          type="button"
          className="cinematic-control-button cinematic-replay-button"
          onClick={() => jumpTo(0)}
          aria-label="Recommencer l’animation"
          title="Recommencer"
        >
          <RotateCcw size={15} />
        </button>
      </div>
    </>
  );
}
