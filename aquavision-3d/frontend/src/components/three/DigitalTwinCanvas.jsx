import React, { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { BuildingModel } from './BuildingModel.jsx';
import { WaterNetwork3D } from './WaterNetwork3D.jsx';
import { SensorMarkers3D } from './SensorMarkers3D.jsx';

export const CAMERA_PRESETS = {
  overview: { label: 'Overview', pos: [17, 13, 21], target: [0, 3.4, 0] },
  cutaway: { label: 'Front Cutaway', pos: [0, 4.8, 22], target: [0, 3.8, -0.5] },
  underground: { label: 'Underground', pos: [-11, 2.2, 12], target: [-3.5, -1.3, 0] },
  roof: { label: 'Roof Tanks', pos: [7, 14.5, 10], target: [0, 9.2, -1.5] },
  annex: { label: 'Annex Branch', pos: [15.5, 4.5, 11], target: [6.8, 0.2, 1.8] },
};

function CameraRig({ presetKey, resetToken }) {
  const { camera } = useThree();
  const controlsRef = useRef();
  const targetPos = useRef(new THREE.Vector3(...CAMERA_PRESETS.overview.pos));
  const targetLook = useRef(new THREE.Vector3(...CAMERA_PRESETS.overview.target));
  const transitioning = useRef(false);

  useEffect(() => {
    const preset = CAMERA_PRESETS[presetKey] || CAMERA_PRESETS.overview;
    targetPos.current.set(...preset.pos);
    targetLook.current.set(...preset.target);
    transitioning.current = true;
  }, [presetKey, resetToken]);

  useFrame((_state, delta) => {
    if (!transitioning.current || !controlsRef.current) return;
    const step = Math.min(1, delta * 3.8);
    camera.position.lerp(targetPos.current, step);
    controlsRef.current.target.lerp(targetLook.current, step);
    controlsRef.current.update();
    if (
      camera.position.distanceTo(targetPos.current) < 0.08 &&
      controlsRef.current.target.distanceTo(targetLook.current) < 0.08
    ) {
      transitioning.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      minDistance={5}
      maxDistance={46}
      maxPolarAngle={Math.PI * 0.62}
      onStart={() => {
        transitioning.current = false;
      }}
    />
  );
}

class CanvasErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'WebGL rendering error' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center rounded-2xl border border-rose-400/30 bg-[#061224] p-6 text-center">
          <p className="text-sm font-semibold text-rose-300">3D Viewport Unavailable</p>
          <p className="mt-2 max-w-md text-xs text-slate-400">
            {this.state.message}. Ensure hardware acceleration / WebGL is enabled in your browser.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

export function DigitalTwinCanvas({
  topology,
  sensors = [],
  selectedItem,
  onSelect = () => {},
  cutaway = true,
  showLabels = true,
  cameraPreset = 'overview',
  cameraResetToken = 0,
  activeSimulation = null,
  simTime = 0,
  isSimActive = false,
  protectedOutletIds = [],
}) {
  return (
    <CanvasErrorBoundary>
      <div className="relative h-full w-full overflow-hidden rounded-2xl bg-[#040b18]">
        <Canvas
          shadows
          dpr={[1, 1.8]}
          camera={{ position: CAMERA_PRESETS.overview.pos, fov: 42, near: 0.2, far: 140 }}
          onPointerMissed={() => onSelect(null)}
        >
          <color attach="background" args={['#040b18']} />
          <fog attach="fog" args={['#040b18', 32, 72]} />

          {/* Realistic multi-point studio lighting */}
          <ambientLight intensity={0.42} />
          <hemisphereLight args={['#7dd3fc', '#091529', 0.65]} />
          <directionalLight
            position={[16, 24, 14]}
            intensity={1.35}
            castShadow
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
          />
          <pointLight position={[-10, 4, 8]} intensity={0.55} color="#38d3ff" distance={30} />
          <pointLight position={[10, 10, -8]} intensity={0.45} color="#0ea5e9" distance={26} />

          <BuildingModel cutaway={cutaway} />

          <WaterNetwork3D
            topology={topology}
            selectedItem={selectedItem}
            onSelect={onSelect}
            activeSimulation={activeSimulation}
            simTime={simTime}
            isSimActive={isSimActive}
            protectedOutletIds={protectedOutletIds}
          />

          <SensorMarkers3D
            topology={topology}
            sensors={sensors}
            selectedItem={selectedItem}
            onSelect={onSelect}
            showLabels={showLabels}
            activeSourceNodeId={isSimActive ? activeSimulation?.source_node_id : null}
          />

          <CameraRig presetKey={cameraPreset} resetToken={cameraResetToken} />
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}
