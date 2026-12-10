import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Float, Lightformer, useGLTF } from '@react-three/drei';
import * as THREE from 'three';

const MODEL_URL = '/models/nexora-specialist.glb';

function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

class CanvasErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function CharacterFallback({ message = '3D Interactive Specialist' }) {
  return (
    <div className="nx-3d-fallback text-center p-4">
      <div
        className="mx-auto mb-3 d-flex align-items-center justify-content-center rounded-circle"
        style={{
          width: '140px',
          height: '140px',
          background: 'radial-gradient(circle, rgba(255,138,50,0.28), rgba(20,36,58,0.9))',
          border: '2px solid rgba(255,138,50,0.55)',
        }}
      >
        <i className="bi bi-person-badge-fill" style={{ fontSize: '4.2rem', color: '#FF8A32' }} />
      </div>
      <div className="fw-bold text-white">{message}</div>
      <p className="small mb-0 mt-1" style={{ color: 'rgba(226, 232, 240, 0.78)' }}>
        NEXORA Verified Multi-Service Specialist &mdash; Ready Across All 5 Categories
      </p>
    </div>
  );
}

function SpecialistRig({ reducedMotion, triggerWaveSignal }) {
  const gltf = useGLTF(MODEL_URL);
  const groupRef = useRef(null);
  const entranceRef = useRef(0);
  const currentActionRef = useRef(null);
  const activeTimerRef = useRef(null);

  const mixer = useMemo(() => new THREE.AnimationMixer(gltf.scene), [gltf.scene]);

  const actions = useMemo(() => {
    const map = {};
    (gltf.animations || []).forEach((clip) => {
      const action = mixer.clipAction(clip);
      if (clip.name === 'IdleBreathing') {
        action.setLoop(THREE.LoopRepeat, Infinity);
      } else {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = false;
      }
      map[clip.name] = action;
    });
    return map;
  }, [gltf.animations, mixer]);

  // Enable soft shadows on all meshes inside the GLB scene
  useEffect(() => {
    gltf.scene.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }, [gltf.scene]);

  const playClipWithFade = (clipName, fadeSec = 0.45) => {
    const next = actions[clipName];
    if (!next) return;
    const prev = currentActionRef.current;
    if (prev && prev !== next) {
      next.reset();
      next.play();
      prev.crossFadeTo(next, fadeSec, true);
    } else {
      next.reset().play();
    }
    currentActionRef.current = next;
  };

  // Start IdleBreathing immediately and periodically blend WelcomingGesture / TabletInspect
  useEffect(() => {
    if (!actions.IdleBreathing) return;
    playClipWithFade('IdleBreathing', 0.2);

    if (reducedMotion) {
      return () => mixer.stopAllAction();
    }

    // Play an initial welcoming gesture shortly after entrance
    const initialTimer = setTimeout(() => {
      playClipWithFade('WelcomingGesture', 0.4);
    }, 900);

    const onFinished = (ev) => {
      if (ev.action !== actions.IdleBreathing) {
        playClipWithFade('IdleBreathing', 0.5);
      }
    };
    mixer.addEventListener('finished', onFinished);

    let toggle = 0;
    const cycleInterval = setInterval(() => {
      const clipName = toggle % 2 === 0 ? 'TabletInspect' : 'WelcomingGesture';
      toggle += 1;
      playClipWithFade(clipName, 0.5);
    }, 7500);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(cycleInterval);
      if (activeTimerRef.current) clearTimeout(activeTimerRef.current);
      mixer.removeEventListener('finished', onFinished);
      mixer.stopAllAction();
    };
  }, [actions, mixer, reducedMotion]);

  // Trigger wave when user clicks/taps the character
  useEffect(() => {
    if (triggerWaveSignal > 0 && !reducedMotion && actions.WelcomingGesture) {
      playClipWithFade('WelcomingGesture', 0.35);
    }
  }, [triggerWaveSignal]);

  useFrame((state, delta) => {
    const clampedDelta = Math.min(delta, 0.05);
    if (!reducedMotion) {
      mixer.update(clampedDelta);
    } else {
      mixer.update(0);
    }

    if (groupRef.current) {
      // Smooth entrance scale-up
      entranceRef.current = THREE.MathUtils.lerp(entranceRef.current, 1, 0.08);
      const s = 1.08 * entranceRef.current;
      groupRef.current.scale.set(s, s, s);

      if (!reducedMotion) {
        // Interactive subtle mouse parallax
        const targetRotY = state.pointer.x * 0.26 - 0.12;
        const targetRotX = -state.pointer.y * 0.08;
        groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotY, 0.06);
        groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetRotX, 0.06);
      }
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.04, 0]}>
      <Float
        speed={reducedMotion ? 0 : 1.6}
        rotationIntensity={reducedMotion ? 0 : 0.08}
        floatIntensity={reducedMotion ? 0 : 0.16}
      >
        <primitive object={gltf.scene} />
      </Float>
      {/* Subtle Glowing Pedestal Ring right beneath the boots */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.89, 0]}>
        <ringGeometry args={[0.45, 0.60, 48]} />
        <meshBasicMaterial color="#FF8A32" transparent opacity={0.42} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.90, 0]}>
        <circleGeometry args={[0.45, 48]} />
        <meshBasicMaterial color="#14243A" transparent opacity={0.60} />
      </mesh>
    </group>
  );
}

useGLTF.preload(MODEL_URL);

export default function HeroCharacterCanvas() {
  const [webglReady, setWebglReady] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [waveSignal, setWaveSignal] = useState(0);

  useEffect(() => {
    setWebglReady(supportsWebGL());
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  if (!webglReady) {
    return <CharacterFallback />;
  }

  return (
    <CanvasErrorBoundary fallback={<CharacterFallback />}>
      <div
        className="nx-r3f-canvas-wrap"
        onClick={() => setWaveSignal((v) => v + 1)}
        title="Interactive 3D Specialist — Click to wave"
        role="img"
        aria-label="Animated 3D NEXORA service professional holding a tablet"
      >
        <Suspense fallback={<CharacterFallback message="Loading 3D Specialist..." />}>
          <Canvas
            shadows
            dpr={[1, 2]}
            camera={{ position: [0, 0.16, 3.85], fov: 35 }}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          >
            <ambientLight intensity={0.65} />
            <hemisphereLight args={['#dbeafe', '#0f172a', 0.85]} />
            <directionalLight
              position={[2.5, 4.5, 3.5]}
              intensity={2.1}
              color="#fff7ed"
              castShadow
              shadow-mapSize-width={1024}
              shadow-mapSize-height={1024}
            />
            <pointLight position={[-2.6, 1.8, -1.8]} intensity={2.4} color="#60a5fa" />
            <pointLight position={[2.2, 0.8, -1.2]} intensity={3.2} color="#FF8A32" />

            <SpecialistRig reducedMotion={reducedMotion} triggerWaveSignal={waveSignal} />

            <ContactShadows
              position={[0, -0.94, 0]}
              opacity={0.48}
              scale={3.4}
              blur={2.1}
              far={2.6}
              color="#050b14"
            />
            <Environment resolution={256} frames={1}>
              <Lightformer intensity={2.2} rotation-x={Math.PI / 2} position={[0, 4, 1]} scale={[8, 4, 1]} color="#ffffff" />
              <Lightformer intensity={1.8} rotation-y={Math.PI / 2} position={[-5, 2, 0]} scale={[6, 4, 1]} color="#93c5fd" />
              <Lightformer intensity={2.4} rotation-y={-Math.PI / 2} position={[5, 1.5, 1]} scale={[6, 4, 1]} color="#FF8A32" />
            </Environment>
          </Canvas>
        </Suspense>
      </div>
    </CanvasErrorBoundary>
  );
}
