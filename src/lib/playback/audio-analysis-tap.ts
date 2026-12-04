import type { Track } from "@/types/music";
import { analysisBandsRef, useAnalysisStore, type FrequencyBands } from "@/stores/analysis.store";

function averageBand(data: Uint8Array, sampleRate: number, low: number, high: number) {
  const hzPerBin = sampleRate / (data.length * 2);
  const first = Math.max(1, Math.floor(low / hzPerBin));
  const last = Math.min(data.length - 1, Math.ceil(high / hzPerBin));
  if (last < first) return 0;
  let sum = 0;
  for (let i = first; i <= last; i++) sum += data[i];
  return sum / (last - first + 1) / 255;
}

/**
 * Optional silent analysis path, owned by the playback engine. It uses a
 * separate media element so CORS or Web Audio failures can never affect the
 * primary player element or its audible output.
 */
export class AudioAnalysisTap {
  private context: AudioContext | null = null;
  private audio: HTMLAudioElement | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private bins: Uint8Array<ArrayBuffer> | null = null;
  private mute: GainNode | null = null;
  private frame = 0;
  private silenceTimer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;
  private lastEnergyAt = 0;

  load(track: Track, startAt: number) {
    this.stop();
    this.disposed = false;
    analysisBandsRef.current = { bass: 0, mids: 0, treble: 0 };
    if (!track.streamUrl) return this.fallback("No audio stream is available for analysis.");

    try {
      if (!window.AudioContext)
        return this.fallback("Web Audio analysis is not supported in this browser.");
      this.context = new AudioContext();
      this.audio = new Audio();
      this.audio.preload = "auto";
      // Provider streams opt into CORS only on this separate analysis element.
      if (track.source !== "local") this.audio.crossOrigin = "anonymous";
      this.source = this.context.createMediaElementSource(this.audio);
      this.analyser = this.context.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.82;
      this.bins = new Uint8Array(this.analyser.frequencyBinCount);
      this.mute = this.context.createGain();
      this.mute.gain.value = 0;
      this.source.connect(this.analyser);
      this.analyser.connect(this.mute);
      this.mute.connect(this.context.destination);
      this.audio.addEventListener(
        "error",
        () => this.fallback("Provider blocked frequency analysis; using BPM fallback."),
        { once: true },
      );
      this.audio.src = track.streamUrl;
      this.audio.currentTime = Math.max(0, startAt);
      this.lastEnergyAt = performance.now();
      useAnalysisStore.getState().setMode("real");
      this.sample();
    } catch {
      this.fallback("Frequency analysis is unavailable; using BPM fallback.");
    }
  }

  play() {
    if (!this.audio || !this.context) return;
    this.watchSilence();
    const resume = this.context.resume();
    const play = this.audio.play();
    void Promise.all([resume, play]).catch(() => {
      this.fallback("Analysis stream unavailable; using BPM fallback.");
    });
  }

  pause() {
    if (this.silenceTimer) clearTimeout(this.silenceTimer);
    this.silenceTimer = null;
    this.audio?.pause();
  }

  sync(position: number) {
    if (!this.audio || this.audio.readyState < HTMLMediaElement.HAVE_METADATA) return;
    if (Math.abs(this.audio.currentTime - position) > 1.25) this.audio.currentTime = position;
  }

  seek(position: number) {
    if (this.audio) this.audio.currentTime = Math.max(0, position);
  }

  stop() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    if (this.silenceTimer) clearTimeout(this.silenceTimer);
    this.silenceTimer = null;
    this.audio?.pause();
    this.audio?.removeAttribute("src");
    this.audio?.load();
    this.source?.disconnect();
    this.analyser?.disconnect();
    this.mute?.disconnect();
    if (this.context && this.context.state !== "closed") void this.context.close();
    this.audio = null;
    this.source = null;
    this.analyser = null;
    this.bins = null;
    this.mute = null;
    this.context = null;
    analysisBandsRef.current = { bass: 0, mids: 0, treble: 0 };
    useAnalysisStore.getState().setMode("idle");
  }

  private fallback(message: string) {
    this.stop();
    useAnalysisStore.getState().setMode("fallback", message);
  }

  private watchSilence() {
    if (this.silenceTimer) clearTimeout(this.silenceTimer);
    this.lastEnergyAt = performance.now();
    this.silenceTimer = setTimeout(() => {
      if (performance.now() - this.lastEnergyAt > 4000) {
        this.fallback("No readable audio data from this provider; using BPM fallback.");
      }
    }, 4500);
  }

  private sample = () => {
    if (this.disposed || !this.analyser || !this.context || !this.bins) return;
    this.analyser.getByteFrequencyData(this.bins);
    const bands: FrequencyBands = {
      bass: averageBand(this.bins, this.context.sampleRate, 30, 250),
      mids: averageBand(this.bins, this.context.sampleRate, 250, 4000),
      treble: averageBand(this.bins, this.context.sampleRate, 4000, 12000),
    };
    analysisBandsRef.current = bands;
    if (bands.bass + bands.mids + bands.treble > 0.025) this.lastEnergyAt = performance.now();
    this.frame = requestAnimationFrame(this.sample);
  };
}
