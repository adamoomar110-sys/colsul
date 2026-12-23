import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, SkipForward, Play, Sparkles } from 'lucide-react';

interface IntroScreenProps {
  onFinish: () => void;
}

export const IntroScreen: React.FC<IntroScreenProps> = ({ onFinish }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const finishedRef = useRef(false);

  const [isMuted, setIsMuted] = useState(true);
  const [progress, setProgress] = useState(0);
  const [isExiting, setIsExiting] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [hasError, setHasError] = useState(false);

  const triggerFinish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setIsExiting(true);
    setTimeout(() => {
      onFinish();
    }, 450);
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const playPromise = video.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          setAutoplayBlocked(false);
        })
        .catch(() => {
          setAutoplayBlocked(true);
        });
    }
  }, []);

  useEffect(() => {
    if (!hasError) return;
    const timer = setTimeout(() => {
      triggerFinish();
    }, 2500);
    return () => clearTimeout(timer);
  }, [hasError]);

  const handleToggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !isMuted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && video.paused) {
      video.play().catch(() => {});
    }
  };

  const handleManualPlay = () => {
    const video = videoRef.current;
    if (!video) return;
    video.play()
      .then(() => setAutoplayBlocked(false))
      .catch(() => triggerFinish());
  };

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video || !video.duration) return;
    setProgress(Math.min(100, (video.currentTime / video.duration) * 100));
  };

  return (
    <div
      className={`fixed inset-0 z-[9999] bg-slate-950 flex flex-col justify-between overflow-hidden transition-opacity duration-500 ${
        isExiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Video MP4 de introducción a pantalla completa */}
      {!hasError ? (
        <video
          ref={videoRef}
          src="./intro-colsul.mp4"
          poster="./intro-poster.jpg"
          autoPlay
          muted={isMuted}
          playsInline
          preload="auto"
          onTimeUpdate={handleTimeUpdate}
          onEnded={triggerFinish}
          onError={() => setHasError(true)}
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950 flex flex-col items-center justify-center text-center px-6">
          <div className="w-24 h-24 rounded-3xl bg-gradient-to-tr from-teal-500 to-sky-400 flex items-center justify-center text-5xl shadow-2xl shadow-teal-500/30 mb-6">
            🏥
          </div>
          <h1 className="text-5xl font-black tracking-tight text-white mb-2">Colsul</h1>
          <p className="text-teal-300 text-sm font-bold uppercase tracking-[0.2em] mb-6">
            Policonsultorio Médico Multiespecialidad
          </p>
          <button
            type="button"
            onClick={triggerFinish}
            className="px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-sm shadow-lg transition-all cursor-pointer"
          >
            Ingresar al Policonsultorio
          </button>
        </div>
      )}

      {/* Degradados sutiles arriba y abajo para legibilidad de controles */}
      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-slate-950/75 to-transparent pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent pointer-events-none" />

      {/* Controles superiores */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-8 pt-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5 bg-slate-950/55 backdrop-blur-md border border-white/15 px-3.5 py-2 rounded-full">
          <span className="text-base leading-none">🏥</span>
          <span className="text-xs font-extrabold tracking-wider text-white uppercase">Colsul</span>
          <span className="hidden sm:inline text-[10px] font-semibold text-teal-300 border-l border-white/20 pl-2.5">
            Startup Aura
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {!hasError && (
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted ? 'Activar sonido' : 'Silenciar sonido'}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-slate-950/60 hover:bg-slate-900/90 backdrop-blur-md border border-white/20 text-white text-xs font-bold transition-all cursor-pointer shadow-lg"
            >
              {isMuted ? (
                <>
                  <VolumeX className="w-4 h-4 text-slate-300" />
                  <span className="hidden sm:inline">Activar sonido</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4 text-teal-300" />
                  <span className="hidden sm:inline">Sonido activo</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={triggerFinish}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-teal-600/85 hover:bg-teal-500 backdrop-blur-md border border-teal-300/40 text-white text-xs font-extrabold transition-all cursor-pointer shadow-lg shadow-teal-950/40"
          >
            <span>Saltar intro</span>
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Overlay central si el navegador bloqueó el autoplay */}
      {autoplayBlocked && !hasError && (
        <div className="relative z-10 flex flex-col items-center justify-center gap-3 px-6">
          <button
            type="button"
            onClick={handleManualPlay}
            className="flex items-center gap-3 px-8 py-4 rounded-2xl bg-gradient-to-r from-teal-500 to-sky-500 hover:from-teal-400 hover:to-sky-400 text-white font-extrabold text-base shadow-2xl shadow-teal-950/60 border border-white/25 transition-transform hover:scale-105 cursor-pointer"
          >
            <Play className="w-5 h-5 fill-white" />
            <span>Reproducir Intro</span>
          </button>
          <button
            type="button"
            onClick={triggerFinish}
            className="text-xs font-bold text-slate-200 hover:text-white underline underline-offset-4 cursor-pointer"
          >
            Ingresar Directo
          </button>
        </div>
      )}

      {/* Barra inferior de progreso y copyright obligatorio de Aura */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-8 pb-5 flex flex-col gap-3">
        {!hasError && (
          <div className="w-full h-1.5 bg-white/15 rounded-full overflow-hidden backdrop-blur-sm">
            <div
              className="h-full bg-gradient-to-r from-teal-400 to-sky-400 rounded-full transition-[width] duration-150 ease-linear shadow-[0_0_12px_rgba(45,212,191,0.75)]"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] font-semibold">
          <span className="text-slate-200/90 tracking-wide">
            Colsul · Policonsultorio Médico Multiespecialidad
          </span>
          <span className="inline-flex items-center gap-1.5 text-teal-200 bg-slate-950/55 backdrop-blur-md px-3 py-1 rounded-full border border-white/10">
            <Sparkles className="w-3 h-3 text-teal-400" />
            © 2026 Aura. Todos los derechos reservados. Startup Aura por Omar Horacio Adamo.
          </span>
        </div>
      </div>
    </div>
  );
};
