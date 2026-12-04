"use client";

import {
  ArrowLeft,
  AudioLines,
  CircleHelp,
  Disc3,
  Orbit,
  PersonStanding,
  Upload,
  Waves,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type RefObject } from "react";
import type * as THREE from "three";
import { Button } from "@/components/ui/Button";
import { PlayerControls } from "@/components/player/PlayerControls";
import { useProgressStore } from "@/stores/progress.store";
import { selectCurrentTrack, usePlayerStore } from "@/stores/player.store";
import { analysisBandsRef, useAnalysisStore } from "@/stores/analysis.store";
import { useHydrated } from "@/stores/hydration";
import type { Track } from "@/types/music";
import { cn } from "@/lib/cn";

type SceneName = "dancer" | "orbit" | "spectrum" | "particles";
type AnalysisMode = "idle" | "real" | "fallback";
function useVisualizerScene(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  sceneName: SceneName,
  bands: typeof analysisBandsRef,
  mode: AnalysisMode,
  track: Track | null,
  playing: boolean,
) {
  const [webglError, setWebglError] = useState(false);
  const live = useRef({ sceneName, mode, bpm: track?.bpm, playing });
  useEffect(() => {
    live.current = { sceneName, mode, bpm: track?.bpm, playing };
  }, [sceneName, mode, track?.bpm, playing]);

  useEffect(() => {
    let renderer: THREE.WebGLRenderer | undefined;
    let animation = 0;
    let resizeObserver: ResizeObserver | undefined;
    let disposeScene: (() => void) | undefined;
    let onVisibility: (() => void) | undefined;
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;

    void Promise.all([import("three"), import("three/addons/loaders/GLTFLoader.js")])
      .then(([THREE, { GLTFLoader }]) => {
        if (cancelled || !canvas.isConnected) return;
        try {
          renderer = new THREE.WebGLRenderer({
            canvas,
            alpha: true,
            antialias: true,
            powerPreference: "low-power",
          });
        } catch {
          setWebglError(true);
          return;
        }
        setWebglError(false);
        const host = canvas.parentElement;
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
        camera.position.set(0, 0, 8.5);
        const primary = getComputedStyle(canvas).getPropertyValue("--primary").trim();
        const colorProbe = document.createElement("canvas").getContext("2d");
        let color = new THREE.Color(0x53d7af);
        if (colorProbe) {
          colorProbe.fillStyle = primary;
          colorProbe.fillRect(0, 0, 1, 1);
          const [r, g, b] = colorProbe.getImageData(0, 0, 1, 1).data;
          color = new THREE.Color(r / 255, g / 255, b / 255);
        }
        const ambient = new THREE.AmbientLight(0xffffff, 1.5);
        const point = new THREE.PointLight(color, 30, 20);
        point.position.set(3, 2, 5);
        scene.add(ambient, point);
        const root = new THREE.Group();
        scene.add(root);

        const avatar = new THREE.Group();
        avatar.visible = false;
        root.add(avatar);
        const avatarBones: Array<{ bone: THREE.Bone; base: THREE.Euler; index: number }> = [];
        const disposeModel = (model: THREE.Object3D) => {
          model.traverse((node) => {
            if (node instanceof THREE.Mesh || node instanceof THREE.Points) {
              node.geometry.dispose();
              const materials = Array.isArray(node.material) ? node.material : [node.material];
              materials.forEach((material) => {
                for (const value of Object.values(material)) {
                  if (value instanceof THREE.Texture) value.dispose();
                }
                material.dispose();
              });
            }
          });
        };
        const loader = new GLTFLoader();
        loader.load(
          "/3d/Female_Adult_01.glb",
          ({ scene: model }) => {
            if (cancelled) {
              disposeModel(model);
              return;
            }
            const bounds = new THREE.Box3().setFromObject(model);
            const size = bounds.getSize(new THREE.Vector3());
            const center = bounds.getCenter(new THREE.Vector3());
            const scale = 3.65 / Math.max(size.y, 0.01);
            model.scale.setScalar(scale);
            model.position.set(-center.x * scale, -bounds.min.y * scale - 1.82, -center.z * scale);
            model.traverse((node) => {
              if (node instanceof THREE.Bone) {
                avatarBones.push({
                  bone: node,
                  base: node.rotation.clone(),
                  index: avatarBones.length,
                });
              }
            });
            avatar.add(model);
          },
          undefined,
          () => setWebglError(false),
        );

        const shader = new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uMids: { value: 0 },
            uTreble: { value: 0 },
            uColor: { value: color },
          },
          vertexShader: `uniform float uTime; uniform float uBass; varying vec3 vNormal; varying vec3 vPosition; void main(){ vNormal=normalize(normalMatrix*normal); vec3 p=position + normal*(sin(position.y*3.0+uTime)*0.06 + uBass*0.48); vPosition=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
          fragmentShader: `uniform float uMids; uniform float uTreble; uniform vec3 uColor; varying vec3 vNormal; varying vec3 vPosition; void main(){ float rim=pow(1.0-abs(dot(normalize(vNormal),vec3(0.0,0.0,1.0))),2.0); float wave=0.5+0.5*sin(vPosition.y*4.0+vPosition.x*2.0); vec3 c=uColor*(0.42+rim*1.15+wave*uMids*0.5)+vec3(0.12,0.48,0.40)*uTreble*0.35; gl_FragColor=vec4(c,0.94); }`,
        });
        const sphere = new THREE.Mesh(new THREE.IcosahedronGeometry(1.55, 5), shader);
        const wire = new THREE.Mesh(
          new THREE.IcosahedronGeometry(1.61, 2),
          new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.16 }),
        );
        root.add(sphere, wire);

        const bars: THREE.Mesh[] = [];
        const barMaterial = new THREE.MeshStandardMaterial({
          color,
          roughness: 0.3,
          metalness: 0.25,
          emissive: color,
          emissiveIntensity: 0.28,
        });
        for (let i = 0; i < 64; i++) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.075, 1, 0.075), barMaterial);
          const angle = (i / 64) * Math.PI * 2;
          bar.position.set(Math.cos(angle) * 2.5, Math.sin(angle) * 1.15, 0);
          bar.rotation.z = angle;
          bar.visible = false;
          root.add(bar);
          bars.push(bar);
        }

        const count = window.matchMedia("(max-width: 700px)").matches ? 380 : 850;
        const positions = new Float32Array(count * 3);
        const phases = new Float32Array(count);
        for (let i = 0; i < count; i++) {
          const radius = 2.5 + Math.random() * 5;
          const angle = Math.random() * Math.PI * 2;
          positions[i * 3] = Math.cos(angle) * radius;
          positions[i * 3 + 1] = (Math.random() - 0.5) * 7;
          positions[i * 3 + 2] = (Math.random() - 0.5) * 4;
          phases[i] = Math.random() * Math.PI * 2;
        }
        const particleGeometry = new THREE.BufferGeometry();
        particleGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        const particles = new THREE.Points(
          particleGeometry,
          new THREE.PointsMaterial({
            color,
            size: 0.035,
            transparent: true,
            opacity: 0.78,
            sizeAttenuation: true,
          }),
        );
        particles.visible = false;
        root.add(particles);

        const resize = () => {
          if (!host || !renderer) return;
          const width = Math.max(1, host.clientWidth);
          const height = Math.max(1, host.clientHeight);
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 700 ? 1.25 : 1.6));
          renderer.setSize(width, height, false);
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
        };
        resize();
        if (host) {
          resizeObserver = new ResizeObserver(resize);
          resizeObserver.observe(host);
        }
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const startTime = performance.now() / 1000;
        const animate = (now: number) => {
          if (!renderer) return;
          const current = live.current;
          const activeScene = current.sceneName;
          const activeMode = current.mode;
          const activeBpm = current.bpm;
          const activePlaying = current.playing;
          const t = reducedMotion ? 0 : (now / 1000 - startTime) * (activePlaying ? 1 : 0.2);
          const pos = useProgressStore.getState().currentTime;
          const phase = activeBpm ? ((pos * activeBpm) / 60) % 1 : 0;
          const fallbackPulse =
            activeMode === "real"
              ? 0
              : (activeBpm ? Math.max(0, 1 - phase * 3) : 0.12) * (activePlaying ? 1 : 0.2);
          const b = bands.current;
          const bass = activeMode === "real" ? b.bass : fallbackPulse * 0.78;
          const mids = activeMode === "real" ? b.mids : fallbackPulse * 0.45;
          const treble = activeMode === "real" ? b.treble : fallbackPulse * 0.28;
          shader.uniforms.uTime.value = t;
          shader.uniforms.uBass.value = bass;
          shader.uniforms.uMids.value = mids;
          shader.uniforms.uTreble.value = treble;
          root.rotation.y = reducedMotion ? 0 : t * (activeScene === "orbit" ? 0.14 : 0.055);
          root.rotation.x = reducedMotion ? 0 : Math.sin(t * 0.16) * 0.1;
          sphere.visible = wire.visible = activeScene === "orbit";
          avatar.visible = activeScene === "dancer";
          particles.visible = activeScene === "particles" || activeScene === "dancer";
          for (const bar of bars) bar.visible = activeScene === "spectrum";
          if (activeScene === "orbit") {
            sphere.scale.setScalar(1 + bass * 0.24);
            wire.rotation.y = -t * 0.11;
          }
          if (activeScene === "spectrum") {
            for (let i = 0; i < bars.length; i++) {
              const band = i < 22 ? bass : i < 46 ? mids : treble;
              const value =
                activeMode === "real"
                  ? b.bass * 0.3 + b.mids * 0.55 + b.treble * 0.15
                  : fallbackPulse;
              const height = 0.18 + value * (0.5 + Math.abs(Math.sin(i * 0.37)) * 2.8) + band * 0.8;
              bars[i].scale.y = height;
              bars[i].position.z = Math.sin(t + i * 0.12) * (0.12 + mids * 0.28);
            }
          }
          if (activeScene === "particles" || activeScene === "dancer") {
            const array = particleGeometry.attributes.position.array as Float32Array;
            for (let i = 0; i < count; i++) {
              array[i * 3 + 1] += (0.002 + treble * 0.018) * (Math.sin(t + phases[i]) * 0.5 + 0.75);
              if (array[i * 3 + 1] > 4) array[i * 3 + 1] = -4;
            }
            particleGeometry.attributes.position.needsUpdate = true;
            particles.scale.setScalar(1 + bass * 0.08);
          }
          if (activeScene === "dancer") {
            avatar.rotation.y = Math.sin(t * 0.42) * 0.14;
            for (const { bone, base, index } of avatarBones) {
              const name = bone.name.toLowerCase();
              if (name.includes("spine") || name.includes("pelvis") || name.includes("hip")) {
                bone.rotation.y = base.y + Math.sin(t * 1.4) * 0.11 + bass * 0.24;
                bone.rotation.z = base.z + Math.sin(t * 1.1) * (0.035 + mids * 0.08);
              } else if (name.includes("head")) {
                bone.rotation.x = base.x + Math.sin(t * 1.6) * (0.035 + treble * 0.1);
              } else if (name.includes("arm") || name.includes("forearm")) {
                bone.rotation.z = base.z + Math.sin(t * 1.8 + index) * (0.08 + mids * 0.22);
              } else if (name.includes("thigh") || name.includes("calf")) {
                bone.rotation.x = base.x + Math.sin(t * 1.4 + index) * (0.025 + bass * 0.09);
              }
            }
          }
          camera.position.x = Math.sin(t * 0.12) * (activeScene === "orbit" ? 0.32 : 0.15);
          camera.position.y = Math.cos(t * 0.15) * 0.16;
          camera.lookAt(0, 0, 0);
          renderer.render(scene, camera);
          animation = requestAnimationFrame(animate);
        };
        if (document.visibilityState === "visible") animation = requestAnimationFrame(animate);
        onVisibility = () => {
          cancelAnimationFrame(animation);
          if (document.visibilityState === "visible") animation = requestAnimationFrame(animate);
        };
        document.addEventListener("visibilitychange", onVisibility);

        disposeScene = () => {
          cancelAnimationFrame(animation);
          resizeObserver?.disconnect();
          if (onVisibility) document.removeEventListener("visibilitychange", onVisibility);
          scene.traverse((node) => {
            if (node instanceof THREE.Mesh || node instanceof THREE.Points) {
              node.geometry.dispose();
              const material = node.material;
              if (Array.isArray(material)) material.forEach((item) => item.dispose());
              else material.dispose();
            }
          });
          renderer?.dispose();
        };
      })
      .catch(() => setWebglError(true));

    return () => {
      cancelAnimationFrame(animation);
      resizeObserver?.disconnect();
      if (onVisibility) document.removeEventListener("visibilitychange", onVisibility);
      disposeScene?.();
      cancelled = true;
    };
  }, [canvasRef, bands]);

  return webglError;
}

function SceneCanvas({
  sceneName,
  bands,
  mode,
  track,
  playing,
}: {
  sceneName: SceneName;
  bands: typeof analysisBandsRef;
  mode: AnalysisMode;
  track: Track | null;
  playing: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const failed = useVisualizerScene(canvasRef, sceneName, bands, mode, track, playing);
  return (
    <div className="border-border bg-background/50 relative min-h-[42vh] overflow-hidden rounded-xl border md:min-h-0 md:flex-1">
      {failed ? (
        <div
          className="absolute inset-0 flex items-center justify-center"
          aria-label="WebGL unavailable; showing an animated fallback"
        >
          <div className="flex h-40 items-end gap-1" aria-hidden>
            {Array.from({ length: 32 }, (_, i) => (
              <span
                key={i}
                className={`bg-primary/80 eq-bar-${(i % 4) + 1} w-1.5 rounded-full`}
                style={{
                  height: `${10 + ((i * 37 + (mode === "real" ? bands.current.mids : 4) * 110) % 85)}%`,
                }}
              />
            ))}
          </div>
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          className="absolute inset-0 size-full"
          aria-label={`${sceneName} 3D music visualization`}
          role="img"
        />
      )}
      <div
        aria-hidden
        className="bg-primary/10 pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_15%,transparent_75%)]"
      />
    </div>
  );
}

const SCENES: Array<{ id: SceneName; name: string; description: string; icon: typeof Orbit }> = [
  {
    id: "dancer",
    name: "Dancer",
    description: "Rigged model moves with sound",
    icon: PersonStanding,
  },
  { id: "orbit", name: "Orbit", description: "Sculpted signal", icon: Orbit },
  { id: "spectrum", name: "Spectrum", description: "Frequency halo", icon: AudioLines },
  { id: "particles", name: "Particles", description: "Drifting field", icon: Waves },
];

export function VisualizerStudio() {
  const hydrated = useHydrated();
  const restoredTrack = usePlayerStore(selectCurrentTrack);
  const track = hydrated ? restoredTrack : null;
  const restoredPlaying = usePlayerStore((s) => s.isPlaying);
  const playing = hydrated && restoredPlaying;
  const analysisEnabled = usePlayerStore((s) => s.analysisEnabled);
  const [sceneName, setSceneName] = useState<SceneName>("dancer");
  const [localError, setLocalError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const mode = useAnalysisStore((s) => s.mode);
  const message = useAnalysisStore((s) => s.message);
  const bands = analysisBandsRef;

  const startAnalysis = () => usePlayerStore.getState().setAnalysisEnabled(true);
  useEffect(() => () => usePlayerStore.getState().setAnalysisEnabled(false), []);
  const loadFile = (file?: File) => {
    setLocalError("");
    if (!file) return;
    if (!file.type.startsWith("audio/")) {
      setLocalError("Choose an audio file to play it in the studio.");
      return;
    }
    const streamUrl = URL.createObjectURL(file);
    const title = file.name.replace(/\.[^.]+$/, "") || "Local audio";
    const localTrack: Track = {
      id: `local:${crypto.randomUUID?.() ?? `${Date.now()}`}`,
      providerId: title,
      source: "local",
      title,
      artist: { id: "local:you", name: "This device" },
      duration: 0,
      streamUrl,
      isPlayable: true,
    };
    usePlayerStore.getState().playTracks([localTrack]);
    usePlayerStore.getState().setAnalysisEnabled(true);
  };

  return (
    <section className="-mx-4 -mt-6 flex min-h-[calc(100dvh-3rem)] flex-col px-4 pt-5 pb-8 md:-mx-8 md:-mt-8 md:px-8 md:pt-7">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/"
            className="label-mono text-muted-foreground hover:text-primary inline-flex items-center gap-2"
          >
            <ArrowLeft className="size-3.5" /> Back to listening
          </Link>
          <div className="mt-4 flex items-center gap-3">
            <Disc3 className="text-primary size-6" />
            <div>
              <p className="label-mono text-subtle text-[10px]">VISUALIZER STUDIO / 01</p>
              <h1 className="text-2xl font-medium tracking-[-0.04em] md:text-3xl">
                Sound in motion
              </h1>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "label-mono rounded-full border px-3 py-2 text-[10px]",
              mode === "real"
                ? "border-primary/50 text-primary"
                : mode === "fallback"
                  ? "border-border text-muted-foreground"
                  : "border-border text-subtle",
            )}
          >
            <span
              className={cn(
                "mr-2 inline-block size-1.5 rounded-full",
                mode === "real" ? "bg-primary animate-pulse" : "bg-muted-foreground",
              )}
            />
            {mode === "real"
              ? "REAL AUDIO REACTIVE"
              : mode === "fallback"
                ? "BPM FALLBACK"
                : "ANALYSIS STANDBY"}
          </span>
          {!analysisEnabled && <Button onClick={startAnalysis}>Enable analysis</Button>}
        </div>
      </header>

      <div className="grid flex-1 gap-4 md:min-h-[65vh] md:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex min-h-0 flex-col gap-4">
          <SceneCanvas
            sceneName={sceneName}
            bands={bands}
            mode={mode}
            track={track}
            playing={playing}
          />
          <div className="border-border bg-card/70 flex flex-wrap items-center justify-between gap-4 rounded-xl border px-4 py-3">
            <div className="min-w-0">
              <p className="label-mono text-subtle text-[10px]">NOW PLAYING</p>
              <p className="mt-1 truncate text-sm font-medium">
                {track?.title ?? "Choose a track or add a local file"}
              </p>
              <p className="text-muted-foreground truncate text-xs">
                {track?.artist.name ?? "Your player continues across pages"}
              </p>
            </div>
            <PlayerControls />
          </div>
        </div>

        <aside className="border-border bg-card/60 flex flex-col gap-5 rounded-xl border p-4 md:p-5">
          <div>
            <p className="label-mono text-subtle mb-3 text-[10px]">SCENE SELECT</p>
            <div className="grid grid-cols-3 gap-2 md:grid-cols-1">
              {SCENES.map(({ id, name, description, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={sceneName === id}
                  onClick={() => setSceneName(id)}
                  className={cn(
                    "border-border flex items-center gap-3 rounded-lg border p-3 text-left transition-colors",
                    sceneName === id ? "bg-muted border-primary/50" : "hover:bg-muted/60",
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4 shrink-0",
                      sceneName === id ? "text-primary" : "text-muted-foreground",
                    )}
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{name}</span>
                    <span className="text-subtle hidden text-[11px] md:block">{description}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="border-border border-t pt-4">
            <p className="label-mono text-subtle mb-3 text-[10px]">AUDIO SOURCE</p>
            <input
              ref={fileRef}
              type="file"
              accept="audio/*"
              className="sr-only"
              onChange={(event) => loadFile(event.currentTarget.files?.[0])}
            />
            <Button className="w-full" onClick={() => fileRef.current?.click()}>
              <Upload /> Play a local file
            </Button>
            <p className="text-subtle mt-2 text-[11px] leading-relaxed">
              Local files are analyzed directly in your browser and aren’t uploaded.
            </p>
            {localError && (
              <p role="alert" className="text-destructive mt-2 text-xs">
                {localError}
              </p>
            )}
          </div>

          <div className="border-border border-t pt-4">
            <div className="flex items-center gap-2">
              <CircleHelp className="text-muted-foreground size-3.5" />
              <p className="label-mono text-subtle text-[10px]">ANALYSIS MODE</p>
            </div>
            <p className="text-muted-foreground mt-2 text-xs leading-relaxed">
              {mode === "real"
                ? "Bass, midrange, and treble are read from a silent analysis tap. Playback stays on the existing player."
                : mode === "fallback"
                  ? message ||
                    (track?.bpm
                      ? `Motion follows ${track.bpm} BPM metadata. This provider does not expose readable audio.`
                      : "This source has no readable frequency data. Ambient motion is shown until a track with BPM metadata is available.")
                  : "Enable analysis to check whether this source exposes audio frequencies."}
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}
