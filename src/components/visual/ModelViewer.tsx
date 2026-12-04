import { useEffect, useRef, useState, type RefObject } from "react";
import type * as THREE from "three";

/**
 * Simple 3‑D model viewer that uses raw Three.js (no extra deps).
 * It loads GLB files from the `public/3d` folder and lets the user orbit
 * around the model with mouse drag. Navigation buttons cycle through the
 * available models.
 */
export function ModelViewer() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [modelIndex, setModelIndex] = useState(0);
  const models = [
    "/3d/Female_Adult_01.glb",
    "/3d/Female_Adult_12.glb",
    "/3d/Male_Adult_06.glb",
  ];

  // Load and render the current model
  useEffect(() => {
    let renderer: THREE.WebGLRenderer | undefined;
    let scene: THREE.Scene | undefined;
    let camera: THREE.PerspectiveCamera | undefined;
    let controls: any;
    let currentModel: THREE.Object3D | undefined;
    let animation: number;
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Dynamically import three and GLTFLoader (already present in the project)
    void Promise.all([
      import("three"),
      import("three/addons/loaders/GLTFLoader.js"),
      import("three/addons/controls/OrbitControls.js"),
    ]).then(([THREE, { GLTFLoader }, { OrbitControls }]) => {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
      camera.position.set(0, 1, 3);
      controls = new OrbitControls(camera, canvas);
      controls.enablePan = false;

      const ambient = new THREE.AmbientLight(0xffffff, 0.8);
      const dir = new THREE.DirectionalLight(0xffffff, 0.5);
      dir.position.set(5, 5, 5);
      scene.add(ambient, dir);

      const loadModel = (url: string) => {
        const loader = new GLTFLoader();
        loader.load(
          url,
          (gltf) => {
            if (currentModel) scene?.remove(currentModel);
            currentModel = gltf.scene;
            scene?.add(currentModel);
            // Center & scale
            const box = new THREE.Box3().setFromObject(currentModel);
            const size = box.getSize(new THREE.Vector3());
            const scale = 2 / Math.max(size.x, size.y, size.z);
            currentModel.scale.setScalar(scale);
            const center = box.getCenter(new THREE.Vector3());
            currentModel.position.sub(center);
          },
          undefined,
          () => console.warn("Failed to load", url),
        );
      };

      loadModel(models[modelIndex]);

      const resize = () => {
        if (!canvas || !renderer || !camera) return;
        const parent = canvas.parentElement;
        if (!parent) return;
        const width = parent.clientWidth;
        const height = parent.clientHeight;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      };
      resize();
      window.addEventListener("resize", resize);

      const animate = () => {
        animation = requestAnimationFrame(animate);
        controls?.update();
        renderer?.render(scene, camera);
      };
      animate();

      // Cleanup
      return () => {
        cancelAnimationFrame(animation);
        window.removeEventListener("resize", resize);
        renderer?.dispose();
        controls?.dispose();
        scene?.clear();
      };
    });

    // Change model when index updates
    return () => {
      // cleanup will be handled by the inner return
    };
  }, [modelIndex]);

  const next = () => setModelIndex((i) => (i + 1) % models.length);
  const prev = () => setModelIndex((i) => (i - 1 + models.length) % models.length);

  return (
    <div className="relative h-full w-full">
      <canvas ref={canvasRef} className="w-full h-full" />
      <button
        onClick={prev}
        className="absolute left-2 top-1/2 -translate-y-1/2 rounded bg-card bg-opacity-70 p-2"
        aria-label="Previous model"
      >
        ◀︎
      </button>
      <button
        onClick={next}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded bg-card bg-opacity-70 p-2"
        aria-label="Next model"
      >
        ▶︎
      </button>
    </div>
  );
}
