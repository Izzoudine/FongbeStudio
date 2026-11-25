"use client";
import { useEffect, useRef, useState } from "react";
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
  /** Play only [startSec, endSec] and pause when the end is reached. */
  playSegment: (startSec: number, endSec: number) => void;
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
  // When set, playback pauses once the playhead reaches this time (seconds).
  // Used by playSegment() to clip playback to a single segment. Cleared by
  // any manual play / seek so the main transport keeps its normal behaviour.
  const stopAtRef = useRef<number | null>(null);
  // Regions are positioned relative to the decoded audio's duration. Adding
  // them before wavesurfer has decoded (duration still 0) leaves them with no
  // computable position, so they never render — which is exactly what happened
  // when returning to a chapter whose segments load instantly from the API,
  // before decode. We gate the region sync on this flag and re-run it once the
  // "ready" event fires.
  const [decoded, setDecoded] = useState(false);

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

    ws.on("ready", () => {
      onReady(Math.round(ws.getDuration() * 1000));
      setDecoded(true);
    });
    ws.on("timeupdate", (t) => {
      onTime(Math.round(t * 1000));
      // Segment-clipped playback: stop as soon as we cross the boundary.
      const boundary = stopAtRef.current;
      if (boundary != null && t >= boundary) {
        stopAtRef.current = null;
        ws.pause();
      }
    });
    ws.on("play", () => onPlayState(true));
    ws.on("pause", () => onPlayState(false));
    // The audio ended naturally — no segment boundary left to enforce.
    ws.on("finish", () => {
      stopAtRef.current = null;
    });

    const clearBoundary = () => {
      stopAtRef.current = null;
    };

    controlRef.current = {
      playPause: () => {
        clearBoundary();
        ws.playPause();
      },
      currentTime: () => ws.getCurrentTime(),
      setTime: (s) => {
        clearBoundary();
        ws.setTime(s);
      },
      play: () => {
        clearBoundary();
        ws.play();
      },
      playSegment: (startSec: number, endSec: number) => {
        // Play just [startSec, endSec] using wavesurfer's native range play,
        // which seeks and stops at `end` in one atomic call. The old
        // setTime()-then-play() pair raced on iOS Safari: the seek was reset
        // before playback began, so it played from 0 instead of the segment.
        // stopAtRef stays as a belt-and-suspenders boundary (and drives tests).
        stopAtRef.current = endSec;
        ws.play(startSec, endSec);
      },
    };

    return () => {
      controlRef.current = null;
      stopAtRef.current = null;
      setDecoded(false);
      ws.destroy();
      wsRef.current = null;
      regionsRef.current = null;
      regionMapRef.current.clear();
    };
  }, [audioUrl, controlRef, onPlayState, onReady, onTime]);

  // Sync regions with segments on every change.
  useEffect(() => {
    const regions = regionsRef.current;
    // Wait for decode: regions added before the audio's duration is known have
    // no position and silently fail to render. Once `decoded` flips true this
    // effect re-runs and lays them all down.
    if (!regions || !decoded) return;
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
  }, [segments, onRegionUpdate, decoded]);

  // touch-pan-y: lets the user vertically scroll the page by swiping over the
  // waveform, while horizontal touches still drag/resize regions and seek.
  return (
    <div
      ref={containerRef}
      role="group"
      aria-label="Forme d'onde du chapitre — Espace : lecture ou pause, flèches : avancer ou reculer, S : découper"
      className="rounded-md bg-panel2 touch-pan-y"
    />
  );
}
