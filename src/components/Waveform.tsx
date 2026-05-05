"use client";
import { useEffect, useRef } from "react";
import WaveSurfer from "wavesurfer.js";
import RegionsPlugin, { type Region } from "wavesurfer.js/dist/plugins/regions.esm.js";
import type { Segment } from "@/lib/types";

type Props = {
  audioUrl: string;
  segments: Segment[];
  onReady: (duration_ms: number) => void;
  onTime: (t_ms: number) => void;
  onRegionUpdate: (idx: number, start_ms: number, end_ms: number) => void;
  onPlayState: (playing: boolean) => void;
  controlRef: React.MutableRefObject<WaveformControl | null>;
};

export type WaveformControl = {
  playPause: () => void;
  currentTime: () => number;
  setTime: (seconds: number) => void;
  play: () => void;
};

export function Waveform({
  audioUrl,
  segments,
  onReady,
  onTime,
  onRegionUpdate,
  onPlayState,
  controlRef,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WaveSurfer | null>(null);
  const regionsRef = useRef<ReturnType<typeof RegionsPlugin.create> | null>(null);
  const regionMapRef = useRef<Map<number, Region>>(new Map());

  useEffect(() => {
    if (!containerRef.current) return;

    const regions = RegionsPlugin.create();
    regionsRef.current = regions;

    // Tailwind md = 768px. Below that we shrink the waveform aggressively so
    // the chapter text below stays comfortably visible on short landscape
    // phones / split-screen panes.
    const isCompact =
      typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;

    const ws = WaveSurfer.create({
      container: containerRef.current,
      waveColor: "#4b5770",
      progressColor: "#6ea8ff",
      cursorColor: "#ffffff",
      cursorWidth: 2,
      height: isCompact ? 64 : 120,
      barWidth: 2,
      barGap: 1,
      url: audioUrl,
      interact: true,
      dragToSeek: true,
      normalize: true,
      plugins: [regions],
    });
    wsRef.current = ws;

    ws.on("ready", () => onReady(Math.round(ws.getDuration() * 1000)));
    ws.on("timeupdate", (t) => onTime(Math.round(t * 1000)));
    ws.on("play", () => onPlayState(true));
    ws.on("pause", () => onPlayState(false));

    controlRef.current = {
      playPause: () => ws.playPause(),
      currentTime: () => ws.getCurrentTime(),
      setTime: (s) => ws.setTime(s),
      play: () => ws.play(),
    };

    return () => {
      controlRef.current = null;
      ws.destroy();
      wsRef.current = null;
      regionsRef.current = null;
      regionMapRef.current.clear();
    };
  }, [audioUrl, controlRef, onPlayState, onReady, onTime]);

  // Sync regions with segments on every change.
  useEffect(() => {
    const regions = regionsRef.current;
    if (!regions) return;
    const map = regionMapRef.current;

    const nextIdxs = new Set(segments.map((s) => s.idx));
    for (const [idx, region] of map.entries()) {
      if (!nextIdxs.has(idx)) {
        region.remove();
        map.delete(idx);
      }
    }

    for (const seg of segments) {
      const existing = map.get(seg.idx);
      if (existing) {
        if (existing.start !== seg.start_ms / 1000 || existing.end !== seg.end_ms / 1000) {
          existing.setOptions({ start: seg.start_ms / 1000, end: seg.end_ms / 1000 });
        }
      } else {
        const region = regions.addRegion({
          start: seg.start_ms / 1000,
          end: seg.end_ms / 1000,
          color: "rgba(110,168,255,0.15)",
          drag: true,
          resize: true,
        });
        region.on("update-end", () => {
          onRegionUpdate(seg.idx, Math.round(region.start * 1000), Math.round(region.end * 1000));
        });
        map.set(seg.idx, region);
      }
    }
  }, [segments, onRegionUpdate]);

  // touch-pan-y: lets the user vertically scroll the page by swiping over the
  // waveform, while horizontal touches still drag/resize regions and seek.
  return <div ref={containerRef} className="rounded-md bg-panel2 touch-pan-y" />;
}
