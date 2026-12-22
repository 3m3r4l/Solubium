"use client";

import { useEffect, useRef, useState } from "react";
import { Play, Pause, RotateCcw, Volume2, FileText, Radio } from "lucide-react";
import { useLang } from "@/lib/i18n";
import type { RiskLevel } from "@/lib/types";

interface VoiceOrbProps {
  audioUrl: string | null;
  verdictText: string | null;
  level: RiskLevel | null;
  scanning: boolean;
}

export function VoiceOrb({ audioUrl, verdictText, level, scanning }: VoiceOrbProps) {
  const { lang, t } = useLang();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceConnectedRef = useRef<boolean>(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [audioFailed, setAudioFailed] = useState(false);
  const [usingSpeechFallback, setUsingSpeechFallback] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);

  useEffect(() => {
    setSpeechSupported(typeof window !== "undefined" && "speechSynthesis" in window);
  }, []);

  const canUseMp3 = Boolean(audioUrl) && !audioFailed;
  const hasPlayableVerdict = Boolean(verdictText && verdictText.trim().length > 0);
  const canPlay = canUseMp3 || (hasPlayableVerdict && speechSupported);

  const stopSpeech = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setUsingSpeechFallback(false);
  };

  useEffect(() => {
    setAudioFailed(false);
    setIsPlaying(false);
    stopSpeech();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    return () => {
      stopSpeech();
    };
  }, [audioUrl, verdictText]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;
    const freqData = new Uint8Array(64);

    const getAccentColor = () => {
      if (scanning) return { r: 56, g: 189, b: 248 };
      switch (level) {
        case "CRITICAL":
        case "HIGH":
          return { r: 255, g: 59, b: 92 };
        case "MEDIUM":
          return { r: 255, g: 176, b: 32 };
        default:
          return { r: 56, g: 189, b: 248 };
      }
    };

    const render = () => {
      phase += 0.035;
      const width = canvas.width;
      const height = canvas.height;
      const cx = width / 2;
      const cy = height / 2;

      ctx.clearRect(0, 0, width, height);

      let energy = 0;
      if (isPlaying && analyserRef.current && !usingSpeechFallback) {
        analyserRef.current.getByteFrequencyData(freqData);
        let sum = 0;
        for (let i = 0; i < freqData.length; i++) sum += freqData[i];
        energy = sum / (freqData.length * 255);
      } else if (isPlaying && usingSpeechFallback) {
        energy = 0.25 + Math.abs(Math.sin(phase * 3.4)) * 0.22;
      } else if (scanning) {
        energy = 0.18 + Math.sin(phase * 2.2) * 0.08;
      } else {
        energy = 0.05 + Math.sin(phase) * 0.025;
      }

      const { r, g, b } = getAccentColor();
      const baseRadius = 46 + energy * 24;

      const glow = ctx.createRadialGradient(cx, cy, baseRadius * 0.25, cx, cy, baseRadius * 1.75);
      glow.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.42 + energy * 0.35})`);
      glow.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.12)`);
      glow.addColorStop(1, "rgba(6, 8, 12, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius * 1.75, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      const points = 72;
      for (let i = 0; i <= points; i++) {
        const angle = (i / points) * Math.PI * 2;
        const wobble =
          Math.sin(angle * 4 + phase * 2.5) * (2 + energy * 10) +
          Math.cos(angle * 7 - phase * 1.8) * (1 + energy * 6);
        const rad = baseRadius + wobble;
        const x = cx + Math.cos(angle) * rad;
        const y = cy + Math.sin(angle) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.9)`;
      ctx.lineWidth = 2;
      ctx.stroke();

      const core = ctx.createRadialGradient(cx - 10, cy - 10, 4, cx, cy, baseRadius * 0.85);
      core.addColorStop(0, "rgba(255,255,255,0.65)");
      core.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, 0.5)`);
      core.addColorStop(1, "rgba(12, 16, 23, 0.92)");
      ctx.fillStyle = core;
      ctx.fill();

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, level, scanning, usingSpeechFallback]);

  const ensureAudioGraph = () => {
    const audio = audioRef.current;
    if (!audio || sourceConnectedRef.current) return;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      const source = ctx.createMediaElementSource(audio);
      source.connect(analyser);
      analyser.connect(ctx.destination);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      sourceConnectedRef.current = true;
    } catch {
      // fallback
    }
  };

  const playWithSpeechSynthesis = () => {
    if (!verdictText || !speechSupported) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(verdictText);
    utterance.lang = lang === "es" ? "es-ES" : "en-US";
    utterance.rate = 1.02;
    utterance.pitch = 1.0;
    utterance.onstart = () => {
      setUsingSpeechFallback(true);
      setIsPlaying(true);
    };
    utterance.onend = () => {
      setIsPlaying(false);
      setUsingSpeechFallback(false);
    };
    utterance.onerror = () => {
      setIsPlaying(false);
      setUsingSpeechFallback(false);
    };
    setUsingSpeechFallback(true);
    setIsPlaying(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleTogglePlay = async () => {
    if (!canPlay) return;

    if (isPlaying) {
      if (usingSpeechFallback) {
        stopSpeech();
      } else if (audioRef.current) {
        audioRef.current.pause();
      }
      setIsPlaying(false);
      return;
    }

    const audio = audioRef.current;
    if (audio && canUseMp3) {
      ensureAudioGraph();
      if (audioCtxRef.current?.state === "suspended") {
        await audioCtxRef.current.resume().catch(() => {});
      }
      try {
        await audio.play();
        setUsingSpeechFallback(false);
        setIsPlaying(true);
        setAudioFailed(false);
        return;
      } catch {
        setAudioFailed(true);
      }
    }

    playWithSpeechSynthesis();
  };

  const handleReplay = async () => {
    if (!canPlay) return;
    stopSpeech();

    const audio = audioRef.current;
    if (audio && canUseMp3) {
      audio.currentTime = 0;
      ensureAudioGraph();
      if (audioCtxRef.current?.state === "suspended") {
        await audioCtxRef.current.resume().catch(() => {});
      }
      try {
        await audio.play();
        setUsingSpeechFallback(false);
        setIsPlaying(true);
        setAudioFailed(false);
        return;
      } catch {
        setAudioFailed(true);
      }
    }

    playWithSpeechSynthesis();
  };

  return (
    <div className="rounded-2xl border border-radar-border bg-radar-panel/90 p-5 shadow-xl shadow-black/30 backdrop-blur">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Volume2 className={`h-4 w-4 ${canPlay ? "text-sky-400" : "text-slate-500"}`} />
          <span className="font-mono text-xs uppercase tracking-widest text-slate-200">
            {t("Resumen de Voz", "Voice Summary")}
          </span>
          {hasPlayableVerdict && (
            <span className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 font-mono text-[9px] text-sky-300">
              <Radio className="h-2.5 w-2.5" />
              {canUseMp3 ? "ELEVENLABS" : "NEURAL TTS"}
            </span>
          )}
        </div>

        {canPlay && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 font-mono text-xs font-semibold text-sky-200 transition hover:border-sky-400 hover:bg-sky-500/25"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {isPlaying ? t("PAUSA", "PAUSE") : t("ESCUCHAR", "PLAY")}
            </button>
            <button
              type="button"
              onClick={handleReplay}
              title={t("Repetir veredicto", "Replay verdict")}
              aria-label={t("Repetir veredicto", "Replay verdict")}
              className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 transition hover:border-sky-400 hover:text-sky-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-col items-center">
        <canvas ref={canvasRef} width={220} height={165} className="max-w-full" />
      </div>

      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          crossOrigin="anonymous"
          onEnded={() => setIsPlaying(false)}
          onError={() => {
            setAudioFailed(true);
            setIsPlaying(false);
          }}
        />
      )}

      <div className="mt-2 rounded-xl border border-slate-800/80 bg-black/45 p-3.5">
        <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-500">
          <FileText className="h-3 w-3" />
          {t("Transcripción del veredicto", "Verdict transcript")}
        </div>
        <p className="text-xs leading-relaxed text-slate-200">
          {verdictText ??
            t(
              "Pega una dirección mint de Solana para generar el veredicto de riesgo hablado y su transcripción.",
              "Paste a Solana mint address to generate the spoken risk verdict and transcript."
            )}
        </p>
      </div>
    </div>
  );
}
