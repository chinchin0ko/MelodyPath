import { useEffect, useRef, useState } from "react";
import { AudioEngine } from "../audio/audioEngine.js";
import type { MixerSettings, PlaybackSnapshot } from "../audio/audioEngine.js";
import type { Chord, MusicalEvent } from "../types/search.js";

export function useAudio() {
  const [snapshot, setSnapshot] = useState<PlaybackSnapshot>({ status: "stopped", tick: 0, error: null });
  const engine = useRef<AudioEngine | null>(null);
  useEffect(() => {
    const instance = new AudioEngine(setSnapshot); engine.current = instance;
    return () => { instance.dispose(); engine.current = null; };
  }, []);
  return {
    ...snapshot,
    play: () => engine.current?.play(), pause: () => engine.current?.pause(), stop: () => engine.current?.stop(),
    setSequence: (melody: MusicalEvent[], progression: Chord[], total: number, resolution?: number) => engine.current?.setSequence(melody, progression, total, resolution),
    setBpm: (bpm: number) => engine.current?.setBpm(bpm), setLoop: (loop: boolean) => engine.current?.setLoop(loop),
    setMixer: (settings: MixerSettings) => engine.current?.setMixer(settings),
  };
}
