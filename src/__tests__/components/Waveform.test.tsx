import { describe, expect, it, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { Waveform, type WaveformControl } from "@/components/Waveform";

// ── fake wavesurfer.js ───────────────────────────────────────────────────
// jsdom has no canvas/AudioContext, so the real lib can't load. We mock it
// with a minimal stub that lets the test drive playback events by hand.
// Defined via vi.hoisted so it exists when the (hoisted) vi.mock factory runs.

const { FakeWaveSurfer } = vi.hoisted(() => {
  type Handler = (...args: unknown[]) => void;

  class FakeWaveSurfer {
    private handlers: Record<string, Handler[]> = {};
    private _time = 0;
    static last: FakeWaveSurfer | null = null;

    static create() {
      const inst = new FakeWaveSurfer();
      FakeWaveSurfer.last = inst;
      return inst;
    }

    on(event: string, cb: Handler) {
      (this.handlers[event] ??= []).push(cb);
    }
    private emit(event: string, ...args: unknown[]) {
      (this.handlers[event] ?? []).slice().forEach((h) => h(...args));
    }

    getCurrentTime = () => this._time;
    getDuration = () => 100;

    setTime = vi.fn((s: number) => {
      this._time = s;
      this.emit("timeupdate", s);
    });
    play = vi.fn(() => {
      this.emit("play");
      return Promise.resolve();
    });
    pause = vi.fn(() => {
      this.emit("pause");
    });
    playPause = vi.fn(() => {
      this.play();
    });
    destroy = vi.fn();

    /** Simulate the playhead advancing to `t` seconds during playback. */
    advanceTo(t: number) {
      this._time = t;
      this.emit("timeupdate", t);
    }
    /** Simulate the audio reaching its natural end. */
    finish() {
      this.emit("finish");
    }
  }

  return { FakeWaveSurfer };
});

vi.mock("wavesurfer.js", () => ({ default: FakeWaveSurfer }));
vi.mock("wavesurfer.js/dist/plugins/regions.esm.js", () => ({
  default: { create: () => ({ addRegion: vi.fn(() => ({ on: vi.fn() })) }) },
}));

// ── helpers ──────────────────────────────────────────────────────────────

function setup() {
  const controlRef: React.MutableRefObject<WaveformControl | null> = { current: null };
  render(
    <Waveform
      audioUrl="/fake.m4a"
      segments={[]}
      onReady={vi.fn()}
      onTime={vi.fn()}
      onRegionUpdate={vi.fn()}
      onPlayState={vi.fn()}
      controlRef={controlRef}
    />
  );
  const ws = FakeWaveSurfer.last!;
  return { control: controlRef.current!, ws };
}

beforeEach(() => {
  FakeWaveSurfer.last = null;
  // jsdom doesn't implement matchMedia; the component reads it on init.
  window.matchMedia = vi.fn().mockReturnValue({
    matches: false,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }) as unknown as typeof window.matchMedia;
});

// ── tests ────────────────────────────────────────────────────────────────

describe("<Waveform /> — playSegment clips playback to one segment", () => {
  it("seeks to the segment start and starts playing", () => {
    const { control, ws } = setup();
    control.playSegment(10, 15);
    expect(ws.setTime).toHaveBeenCalledWith(10);
    expect(ws.play).toHaveBeenCalled();
  });

  it("pauses exactly when the playhead reaches the segment end", () => {
    const { control, ws } = setup();
    control.playSegment(10, 15);
    ws.pause.mockClear();

    ws.advanceTo(12); // still inside the segment
    expect(ws.pause).not.toHaveBeenCalled();

    ws.advanceTo(15.02); // crossed the end
    expect(ws.pause).toHaveBeenCalledOnce();
  });

  it("does not keep pausing after the segment ended (boundary is one-shot)", () => {
    const { control, ws } = setup();
    control.playSegment(10, 15);
    ws.advanceTo(15.5); // triggers the stop
    ws.pause.mockClear();

    ws.advanceTo(16);
    ws.advanceTo(20);
    expect(ws.pause).not.toHaveBeenCalled();
  });

  it("a manual play() clears any pending segment boundary", () => {
    const { control, ws } = setup();
    control.playSegment(10, 15);
    control.play(); // user taps the main Play button
    ws.pause.mockClear();

    ws.advanceTo(15.5); // would have stopped if the boundary were still armed
    expect(ws.pause).not.toHaveBeenCalled();
  });

  it("a manual setTime() (skip / seek) clears the boundary", () => {
    const { control, ws } = setup();
    control.playSegment(10, 15);
    control.setTime(50);
    ws.pause.mockClear();

    ws.advanceTo(15.5);
    expect(ws.pause).not.toHaveBeenCalled();
  });

  it("playPause() also clears the boundary", () => {
    const { control, ws } = setup();
    control.playSegment(10, 15);
    control.playPause();
    ws.pause.mockClear();

    ws.advanceTo(15.5);
    expect(ws.pause).not.toHaveBeenCalled();
  });

  it("a natural finish clears the boundary (no stray pause afterwards)", () => {
    const { control, ws } = setup();
    control.playSegment(10, 99);
    ws.finish();
    ws.pause.mockClear();

    ws.advanceTo(99.5);
    expect(ws.pause).not.toHaveBeenCalled();
  });

  it("re-playing a segment re-arms the boundary", () => {
    const { control, ws } = setup();
    control.playSegment(10, 15);
    ws.advanceTo(15.5); // stop #1
    control.playSegment(30, 35);
    ws.pause.mockClear();

    ws.advanceTo(32);
    expect(ws.pause).not.toHaveBeenCalled();
    ws.advanceTo(35.01);
    expect(ws.pause).toHaveBeenCalledOnce();
  });
});
