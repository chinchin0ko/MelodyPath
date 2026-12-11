import { secondsPerTick, TICKS_PER_QUARTER, TICKS_PER_BAR } from "../core/music/rhythm.js";
import { eventWindow, playbackEvents } from "./timeline.js";
import type { PlaybackEvent } from "./timeline.js";
import type { Chord, MusicalEvent } from "../types/search.js";

interface Sample { pitch: number; file: string }
interface Manifest { samples: Sample[] }
export type PlaybackStatus = "stopped" | "loading" | "playing" | "paused";
export interface PlaybackSnapshot { status: PlaybackStatus; tick: number; error: string | null }
export interface MixerSettings { master: number; melody: number; harmony: number; muteMelody: boolean; muteHarmony: boolean }

export class AudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private channels: { melody: GainNode; harmony: GainNode } | null = null;
  private buffers = new Map<number, AudioBuffer>();
  private loading: Promise<void> | null = null;
  private sources = new Set<AudioBufferSourceNode>();
  private events: PlaybackEvent[] = [];
  private status: PlaybackStatus = "stopped";
  private tick = 0;
  private totalTicks = TICKS_PER_BAR;
  private resolution = TICKS_PER_QUARTER;
  private bpm = 120;
  private loop = false;
  private originTime = 0;
  private originTick = 0;
  private nextCycleAt = Infinity;
  private timer: ReturnType<typeof setInterval> | null = null;
  private frame = 0;
  private generation = 0;
  private disposed = false;
  private settings: MixerSettings = { master: 0.7, melody: 0.85, harmony: 0.4, muteMelody: false, muteHarmony: false };
  constructor(private readonly notify: (snapshot: PlaybackSnapshot) => void) {}

  setSequence(melody: MusicalEvent[], progression: Chord[], totalTicks: number, resolution = TICKS_PER_QUARTER): void {
    this.stop(); this.events = playbackEvents(melody, progression); this.totalTicks = totalTicks; this.resolution = resolution;
  }
  private emit(error: string | null = null): void {
    if (!this.disposed) this.notify({ status: this.status, tick: this.position(), error });
  }
  private position(): number {
    if (this.status !== "playing" || !this.context) return this.tick;
    const raw = this.originTick + Math.max(0, this.context.currentTime - this.originTime) / secondsPerTick(this.bpm, this.resolution);
    return this.loop ? raw % this.totalTicks : Math.min(raw, this.totalTicks);
  }
  private async prepare(): Promise<void> {
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.channels = { melody: this.context.createGain(), harmony: this.context.createGain() };
      // Conservative gains plus a compressor protect the mix of simultaneous notes.
      const compressor = this.context.createDynamicsCompressor();
      compressor.threshold.value = -12; compressor.ratio.value = 4;
      this.channels.melody.connect(this.master); this.channels.harmony.connect(this.master);
      this.master.connect(compressor); compressor.connect(this.context.destination);
      this.setMixer(this.settings);
    }
    await this.context.resume();
    if (this.buffers.size > 0) return;
    if (!this.loading) {
      const context = this.context;
      this.loading = (async () => {
        const response = await fetch("/samples/piano/manifest.json");
        if (!response.ok) throw new Error("No se encontró el banco local de piano.");
        const manifest: Manifest = await response.json();
        const entries = await Promise.all(manifest.samples.map(async sample => {
          const audio = await fetch(`/samples/piano/${sample.file}`);
          if (!audio.ok) throw new Error(`No se pudo cargar la muestra ${sample.file}.`);
          return [sample.pitch, await context.decodeAudioData(await audio.arrayBuffer())] as const;
        }));
        if (!entries.length) throw new Error("El banco de piano está vacío.");
        this.buffers = new Map(entries);
      })().finally(() => { this.loading = null; });
    }
    await this.loading;
  }
  async play(): Promise<void> {
    if (this.disposed || !this.events.length || this.status === "playing" || this.status === "loading") return;
    const generation = ++this.generation;
    this.status = "loading"; this.emit();
    try {
      await this.prepare();
      if (generation !== this.generation || this.disposed) return;
      if (this.tick >= this.totalTicks) this.tick = 0;
      this.begin(this.tick);
    } catch (error) {
      if (generation !== this.generation || this.disposed) return;
      this.status = "stopped";
      this.emit(error instanceof Error ? error.message : "No se pudo iniciar el audio.");
    }
  }
  private begin(tick: number): void {
    this.status = "playing";
    this.originTime = this.context!.currentTime + 0.045;
    this.originTick = tick;
    this.scheduleCycle(tick, this.originTime);
    this.nextCycleAt = this.originTime + (this.totalTicks - tick) * secondsPerTick(this.bpm, this.resolution);
    const update = () => {
      if (this.status !== "playing") return;
      this.emit(); this.frame = requestAnimationFrame(update);
    };
    update();
    this.timer = setInterval(() => {
      if (!this.context || this.status !== "playing") return;
      if (this.loop) {
        // Schedule ahead on the audio clock; timer latency doesn't set note onset.
        while (this.nextCycleAt < this.context.currentTime + 0.2) {
          if (this.nextCycleAt >= this.context.currentTime) this.scheduleCycle(0, this.nextCycleAt);
          this.nextCycleAt += this.totalTicks * secondsPerTick(this.bpm, this.resolution);
        }
      } else if (this.context.currentTime >= this.nextCycleAt) {
        this.clearScheduled(); this.tick = this.totalTicks; this.status = "stopped"; this.emit();
      }
    }, 30);
  }
  private scheduleCycle(fromTick: number, origin: number): void {
    for (const event of this.events) {
      if (event.pitch === null) continue;
      const window = eventWindow(event, fromTick, secondsPerTick(this.bpm, this.resolution));
      if (!window) continue;
      const [samplePitch, buffer] = [...this.buffers.entries()].reduce((best, entry) =>
        Math.abs(entry[0] - event.pitch!) < Math.abs(best[0] - event.pitch!) ? entry : best);
      const rate = 2 ** ((event.pitch - samplePitch) / 12);
      const offset = window.offset * rate;
      if (offset >= buffer.duration) continue; // An already decayed note has no sample left to resume.
      const start = origin + window.delay;
      const duration = Math.min(window.duration, (buffer.duration - offset) / rate);
      const context = this.context!;
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer; source.playbackRate.value = rate;
      const attack = Math.min(0.008, duration / 4);
      const release = Math.min(0.08, duration / 4);
      const volume = event.velocity / 127 * 0.6;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + attack);
      gain.gain.setValueAtTime(volume, start + duration - release);
      gain.gain.linearRampToValueAtTime(0, start + duration);
      source.connect(gain); gain.connect(this.channels![event.track]);
      source.onended = () => { source.disconnect(); gain.disconnect(); this.sources.delete(source); };
      this.sources.add(source); source.start(start, offset); source.stop(start + duration);
    }
  }
  private clearScheduled(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null; cancelAnimationFrame(this.frame);
    for (const source of this.sources) { try { source.stop(); } catch { /* already stopped */ } source.disconnect(); }
    this.sources.clear();
  }
  pause(): void {
    this.tick = this.position(); this.generation++; this.clearScheduled(); this.status = "paused"; this.emit();
  }
  stop(): void {
    this.generation++; this.clearScheduled(); this.tick = 0; this.status = "stopped"; this.emit();
  }
  setBpm(bpm: number): void {
    if (!Number.isFinite(bpm) || bpm < 40 || bpm > 240) return;
    const tick = this.position();
    const playing = this.status === "playing";
    if (playing) this.clearScheduled();
    this.bpm = bpm; this.tick = tick;
    if (playing) this.begin(tick);
  }
  setLoop(loop: boolean): void {
    if (loop === this.loop) return;
    const tick = this.position();
    const playing = this.status === "playing";
    if (playing) this.clearScheduled();
    this.loop = loop; this.tick = tick;
    if (playing) this.begin(tick);
  }
  setMixer(settings: MixerSettings): void {
    this.settings = settings;
    if (!this.context || !this.channels || !this.master) return;
    const apply = (node: GainNode, value: number) => node.gain.setTargetAtTime(value, this.context!.currentTime, 0.015);
    apply(this.master, settings.master);
    apply(this.channels.melody, settings.muteMelody ? 0 : settings.melody);
    apply(this.channels.harmony, settings.muteHarmony ? 0 : settings.harmony);
  }
  dispose(): void {
    this.disposed = true; this.stop(); void this.context?.close(); this.buffers.clear();
  }
}
