import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Builds a clean rounded-corner polyline curve from 3D waypoints so pipes have
 * crisp straight runs with realistic smooth elbows.
 */
function buildPipeCurve(waypoints) {
  const pts = waypoints.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  if (pts.length === 2) {
    return new THREE.LineCurve3(pts[0], pts[1]);
  }
  const path = new THREE.CurvePath();
  const radius = 0.24;

  let current = pts[0].clone();
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const corner = pts[i];
    const next = pts[i + 1];

    const v1 = new THREE.Vector3().subVectors(corner, prev);
    const v2 = new THREE.Vector3().subVectors(next, corner);
    const len1 = v1.length();
    const len2 = v2.length();
    const r = Math.min(radius, len1 * 0.35, len2 * 0.35);

    const startBend = corner.clone().addScaledVector(v1.clone().normalize(), -r);
    const endBend = corner.clone().addScaledVector(v2.clone().normalize(), r);

    if (current.distanceTo(startBend) > 0.01) {
      path.add(new THREE.LineCurve3(current, startBend));
    }
    path.add(new THREE.QuadraticBezierCurve3(startBend, corner.clone(), endBend));
    current = endBend;
  }
  const last = pts[pts.length - 1];
  if (current.distanceTo(last) > 0.01) {
    path.add(new THREE.LineCurve3(current, last));
  }
  return path;
}

function getPipeRadius(diameterMm = 75) {
  return THREE.MathUtils.clamp((diameterMm / 100) * 0.14, 0.065, 0.165);
}

/** Animated water particles flowing strictly along each directed pipe curve */
function PipeParticles({ pipes, edgeEventMap, simTime, plumeColor, isSimActive }) {
  const particlesPerPipe = 7;
  const totalCount = pipes.length * particlesPerPipe;
  const meshRef = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);
  const cleanColor = useMemo(() => new THREE.Color('#38d3ff'), []);
  const contamColor = useMemo(() => new THREE.Color(plumeColor || '#f59e0b'), [plumeColor]);

  useFrame((state) => {
    if (!meshRef.current) return;
    const elapsed = state.clock.getElapsedTime();
    let idx = 0;

    for (let pIdx = 0; pIdx < pipes.length; pIdx++) {
      const pipe = pipes[pIdx];
      const event = edgeEventMap[pipe.id];
      const speed = Math.max(0.18, (pipe.velocity_mps || 0.85) * 0.38);

      let plumeFront = -1;
      if (isSimActive && event && simTime >= event.start_time_s) {
        const dur = Math.max(0.2, event.duration_s);
        plumeFront = THREE.MathUtils.clamp((simTime - event.start_time_s) / dur, 0, 1);
      }

      for (let k = 0; k < particlesPerPipe; k++) {
        const u = ((k / particlesPerPipe) + elapsed * speed) % 1;
        const pos = pipe.curve.getPointAt(u);
        const tangent = pipe.curve.getTangentAt(u);
        const scale = pipe.radius * (plumeFront >= 0 && u <= plumeFront ? 0.56 : 0.42);

        dummy.position.copy(pos);
        dummy.lookAt(pos.x + tangent.x, pos.y + tangent.y, pos.z + tangent.z);
        dummy.scale.set(scale, scale, scale * 2.1);
        dummy.updateMatrix();
        meshRef.current.setMatrixAt(idx, dummy.matrix);

        if (plumeFront >= 0 && u <= plumeFront) {
          tempColor.copy(contamColor);
        } else {
          tempColor.copy(cleanColor);
        }
        meshRef.current.setColorAt(idx, tempColor);
        idx++;
      }
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) {
      meshRef.current.instanceColor.needsUpdate = true;
    }
  });

  return (
    <instancedMesh ref={meshRef} args={[null, null, totalCount]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshStandardMaterial
        color="#ffffff"
        emissive="#1e90ff"
        emissiveIntensity={1.25}
        toneMapped={false}
        roughness={0.2}
      />
    </instancedMesh>
  );
}

/** Single transparent pipe + directional flow arrows + optional animated plume core */
function PipeSegment({ pipe, isSelected, onSelect, event, simTime, plumeColor, isSimActive }) {
  const outerGeo = useMemo(
    () => new THREE.TubeGeometry(pipe.curve, 36, pipe.radius, 14, false),
    [pipe.curve, pipe.radius]
  );

  // Direction arrows positioned along the pipe
  const arrowData = useMemo(() => {
    const spots = pipe.length_m > 16 ? [0.25, 0.5, 0.75] : [0.5];
    const up = new THREE.Vector3(0, 1, 0);
    return spots.map((t) => {
      const pos = pipe.curve.getPointAt(t);
      const tan = pipe.curve.getTangentAt(t).normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(up, tan);
      return { t, pos, quat };
    });
  }, [pipe.curve, pipe.length_m]);

  // Compute dynamic plume progress along the curve
  const plumeProgress = useMemo(() => {
    if (!isSimActive || !event || simTime < event.start_time_s) return 0;
    const dur = Math.max(0.2, event.duration_s);
    return THREE.MathUtils.clamp((simTime - event.start_time_s) / dur, 0, 1);
  }, [isSimActive, event, simTime]);

  const plumeCurve = useMemo(() => {
    if (plumeProgress <= 0.02) return null;
    const samples = 24;
    const pts = [];
    for (let i = 0; i <= samples; i++) {
      const u = (i / samples) * plumeProgress;
      pts.push(pipe.curve.getPointAt(u));
    }
    return new THREE.CatmullRomCurve3(pts);
  }, [pipe.curve, plumeProgress]);

  const plumeGeo = useMemo(() => {
    if (!plumeCurve) return null;
    return new THREE.TubeGeometry(plumeCurve, 22, pipe.radius * 0.64, 10, false);
  }, [plumeCurve, pipe.radius]);

  useEffect(() => () => outerGeo.dispose(), [outerGeo]);
  useEffect(() => {
    return () => {
      if (plumeGeo) plumeGeo.dispose();
    };
  }, [plumeGeo]);

  const activePlume = plumeProgress > 0.02;

  return (
    <group>
      {/* Transparent outer pipe casing */}
      <mesh
        geometry={outerGeo}
        onClick={(e) => {
          e.stopPropagation();
          onSelect({ kind: 'edge', data: pipe });
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <meshPhysicalMaterial
          color={isSelected ? '#7ce8ff' : activePlume ? plumeColor : '#38bdf8'}
          transparent
          opacity={isSelected ? 0.5 : activePlume ? 0.34 : 0.22}
          roughness={0.12}
          metalness={0.1}
          emissive={isSelected ? '#38d3ff' : activePlume ? plumeColor : '#0284c7'}
          emissiveIntensity={isSelected ? 0.75 : activePlume ? 0.35 : 0.16}
          depthWrite={false}
        />
      </mesh>

      {/* Colored contamination plume core animating inside the pipe */}
      {plumeGeo && (
        <mesh geometry={plumeGeo}>
          <meshStandardMaterial
            color={plumeColor}
            emissive={plumeColor}
            emissiveIntensity={1.45}
            transparent
            opacity={0.72 * (event?.intensity || 0.9) + 0.18}
            toneMapped={false}
          />
        </mesh>
      )}

      {/* Flow direction chevron cones */}
      {arrowData.map((a) => (
        <mesh key={a.t} position={a.pos} quaternion={a.quat}>
          <coneGeometry args={[pipe.radius * 0.62, pipe.radius * 1.45, 8]} />
          <meshStandardMaterial
            color={activePlume && a.t <= plumeProgress ? plumeColor : '#7ce8ff'}
            emissive={activePlume && a.t <= plumeProgress ? plumeColor : '#0ea5e9'}
            emissiveIntensity={0.85}
            transparent
            opacity={0.8}
          />
        </mesh>
      ))}
    </group>
  );
}

function TankNode({ node, isSelected, onSelect, isAffected, isProtected, plumeColor }) {
  const isOverhead = node.type === 'overhead_tank';
  const fillColor = isAffected ? plumeColor : isProtected ? '#10b981' : '#0ea5e9';
  const rimColor = isSelected ? '#ffffff' : isAffected ? plumeColor : isProtected ? '#34d399' : '#38d3ff';

  return (
    <group
      position={node.position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect({ kind: 'node', data: node });
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {isOverhead ? (
        <>
          {/* Outer cylindrical glass shell */}
          <mesh castShadow>
            <cylinderGeometry args={[1.15, 1.15, 2.0, 28]} />
            <meshPhysicalMaterial
              color={rimColor}
              transparent
              opacity={isSelected ? 0.38 : 0.2}
              roughness={0.12}
              metalness={0.2}
              depthWrite={false}
            />
          </mesh>
          {/* Inner animated water volume */}
          <mesh position={[0, -0.18, 0]}>
            <cylinderGeometry args={[1.02, 1.02, 1.48, 28]} />
            <meshStandardMaterial
              color={fillColor}
              emissive={fillColor}
              emissiveIntensity={isAffected ? 0.85 : 0.32}
              transparent
              opacity={0.72}
              roughness={0.15}
            />
          </mesh>
          {/* Top & bottom steel rings */}
          <mesh position={[0, 1.0, 0]}>
            <cylinderGeometry args={[1.2, 1.2, 0.14, 28]} />
            <meshStandardMaterial color="#1e3a5f" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, -1.0, 0]}>
            <cylinderGeometry args={[1.2, 1.2, 0.16, 28]} />
            <meshStandardMaterial color="#1e3a5f" metalness={0.7} roughness={0.3} />
          </mesh>
        </>
      ) : (
        <>
          {/* Underground Sump Tank */}
          <mesh castShadow>
            <boxGeometry args={[2.8, 1.9, 2.2]} />
            <meshPhysicalMaterial
              color={rimColor}
              transparent
              opacity={isSelected ? 0.36 : 0.2}
              roughness={0.18}
              metalness={0.15}
              depthWrite={false}
            />
          </mesh>
          {/* Inner Sump Water */}
          <mesh position={[0, -0.2, 0]}>
            <boxGeometry args={[2.55, 1.32, 1.95]} />
            <meshStandardMaterial
              color={fillColor}
              emissive={fillColor}
              emissiveIntensity={isAffected ? 0.85 : 0.3}
              transparent
              opacity={0.7}
              roughness={0.2}
            />
          </mesh>
          {/* Concrete Rim Frame */}
          <mesh position={[0, 0.96, 0]}>
            <boxGeometry args={[2.95, 0.12, 2.35]} />
            <meshStandardMaterial color="#1e3a5f" metalness={0.5} roughness={0.45} />
          </mesh>
        </>
      )}

      {(isAffected || isSelected) && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.06, 0]}>
          <ringGeometry args={[isOverhead ? 1.3 : 1.7, isOverhead ? 1.52 : 1.95, 32]} />
          <meshBasicMaterial
            color={isSelected ? '#7ce8ff' : plumeColor}
            transparent
            opacity={0.85}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </group>
  );
}

function PumpNode({ node, isSelected, onSelect, isIsolated, isAffected, plumeColor }) {
  const rotorRef = useRef();
  useFrame((_s, delta) => {
    if (rotorRef.current && !isIsolated) {
      rotorRef.current.rotation.z += delta * 5.2;
    }
  });
  const baseColor = isIsolated ? '#ef4444' : isAffected ? plumeColor : isSelected ? '#7ce8ff' : '#38bdf8';

  return (
    <group
      position={node.position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect({ kind: 'node', data: node });
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Pump casing */}
      <mesh castShadow>
        <cylinderGeometry args={[0.52, 0.52, 0.55, 20]} />
        <meshStandardMaterial
          color="#0f294a"
          emissive={baseColor}
          emissiveIntensity={isSelected || isIsolated ? 0.85 : 0.25}
          metalness={0.7}
          roughness={0.28}
        />
      </mesh>
      {/* Spinning impeller indicator */}
      <group ref={rotorRef} position={[0, 0, 0.34]}>
        <mesh>
          <boxGeometry args={[0.62, 0.1, 0.08]} />
          <meshStandardMaterial color={baseColor} emissive={baseColor} emissiveIntensity={1.1} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <boxGeometry args={[0.62, 0.1, 0.08]} />
          <meshStandardMaterial color={baseColor} emissive={baseColor} emissiveIntensity={1.1} />
        </mesh>
      </group>
      {/* Base mount */}
      <mesh position={[0, -0.38, 0]}>
        <boxGeometry args={[0.95, 0.2, 0.7]} />
        <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.4} />
      </mesh>
    </group>
  );
}

function GenericNode({ node, isSelected, onSelect, isIsolated, isAffected, isProtected, plumeColor }) {
  let color = '#38d3ff';
  let emissive = '#0ea5e9';
  let radius = 0.28;

  if (node.type === 'inlet') {
    color = '#22d3ee';
    radius = 0.38;
  } else if (node.type === 'valve') {
    color = isIsolated ? '#ef4444' : '#34d399';
    emissive = isIsolated ? '#ef4444' : '#10b981';
    radius = 0.32;
  } else if (node.type === 'outlet') {
    color = isAffected ? plumeColor : isProtected ? '#10b981' : '#38bdf8';
    emissive = isAffected ? plumeColor : isProtected ? '#10b981' : '#0284c7';
    radius = 0.34;
  } else if (node.type === 'junction') {
    color = isAffected ? plumeColor : '#60a5fa';
    emissive = isAffected ? plumeColor : '#2563eb';
    radius = 0.26;
  }

  if (isSelected) {
    color = '#ffffff';
    emissive = '#7ce8ff';
  }

  return (
    <group
      position={node.position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect({ kind: 'node', data: node });
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {node.type === 'valve' ? (
        <>
          <mesh>
            <octahedronGeometry args={[radius, 0]} />
            <meshStandardMaterial
              color={color}
              emissive={emissive}
              emissiveIntensity={isIsolated ? 1.4 : 0.65}
              metalness={0.5}
              roughness={0.25}
            />
          </mesh>
          {/* Valve wheel */}
          <mesh position={[0, 0.38, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.24, 0.045, 10, 20]} />
            <meshStandardMaterial color={isIsolated ? '#ef4444' : '#f59e0b'} metalness={0.6} roughness={0.3} />
          </mesh>
          {isIsolated && (
            <mesh>
              <sphereGeometry args={[0.56, 16, 16]} />
              <meshBasicMaterial color="#ef4444" transparent opacity={0.24} wireframe />
            </mesh>
          )}
        </>
      ) : node.type === 'outlet' ? (
        <>
          <mesh>
            <cylinderGeometry args={[0.22, 0.28, 0.34, 16]} />
            <meshStandardMaterial
              color={color}
              emissive={emissive}
              emissiveIntensity={isAffected ? 1.35 : isProtected ? 0.9 : 0.5}
              metalness={0.45}
              roughness={0.25}
            />
          </mesh>
          {(isAffected || isProtected || isSelected) && (
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.18, 0]}>
              <ringGeometry args={[0.42, 0.58, 24]} />
              <meshBasicMaterial
                color={isAffected ? plumeColor : isProtected ? '#10b981' : '#ffffff'}
                side={THREE.DoubleSide}
                transparent
                opacity={0.9}
              />
            </mesh>
          )}
        </>
      ) : (
        <mesh>
          <sphereGeometry args={[radius, 18, 18]} />
          <meshStandardMaterial
            color={color}
            emissive={emissive}
            emissiveIntensity={isAffected || isSelected ? 1.2 : 0.55}
            metalness={0.4}
            roughness={0.25}
          />
        </mesh>
      )}
    </group>
  );
}

export function WaterNetwork3D({
  topology,
  selectedItem,
  onSelect,
  activeSimulation,
  simTime = 0,
  isSimActive = false,
  protectedOutletIds = [],
}) {
  const pipes = useMemo(() => {
    if (!topology?.edges) return [];
    return topology.edges.map((edge) => ({
      ...edge,
      curve: buildPipeCurve(edge.waypoints),
      radius: getPipeRadius(edge.diameter_mm),
    }));
  }, [topology]);

  const edgeEventMap = useMemo(() => {
    const map = {};
    if (isSimActive && activeSimulation?.edge_events) {
      for (const ev of activeSimulation.edge_events) {
        map[ev.edge_id] = ev;
      }
    }
    return map;
  }, [isSimActive, activeSimulation]);

  const affectedNodeSet = useMemo(() => {
    const set = new Set();
    if (isSimActive && activeSimulation?.node_arrivals) {
      for (const na of activeSimulation.node_arrivals) {
        if (simTime >= na.arrival_time_s) {
          set.add(na.node_id);
        }
      }
    }
    return set;
  }, [isSimActive, activeSimulation, simTime]);

  const isolatedSet = useMemo(() => {
    return new Set(activeSimulation?.isolated_nodes || []);
  }, [activeSimulation]);

  const protectedSet = useMemo(() => new Set(protectedOutletIds), [protectedOutletIds]);
  const plumeColor = activeSimulation?.event_profile?.color || '#f59e0b';

  if (!topology) return null;

  return (
    <group name="water-network">
      {pipes.map((pipe) => (
        <PipeSegment
          key={pipe.id}
          pipe={pipe}
          isSelected={selectedItem?.kind === 'edge' && selectedItem?.data?.id === pipe.id}
          onSelect={onSelect}
          event={edgeEventMap[pipe.id]}
          simTime={simTime}
          plumeColor={plumeColor}
          isSimActive={isSimActive}
        />
      ))}

      {/* Instanced flowing water droplets inside transparent pipes */}
      <PipeParticles
        pipes={pipes}
        edgeEventMap={edgeEventMap}
        simTime={simTime}
        plumeColor={plumeColor}
        isSimActive={isSimActive}
      />

      {/* Network Nodes: tanks, pumps, valves, junctions, inlets, outlets */}
      {topology.nodes.map((node) => {
        const isSelected = selectedItem?.kind === 'node' && selectedItem?.data?.id === node.id;
        const isAffected = affectedNodeSet.has(node.id);
        const isIsolated = isolatedSet.has(node.id);
        const isProtected = isSimActive && protectedSet.has(node.id);

        if (node.type === 'underground_tank' || node.type === 'overhead_tank') {
          return (
            <TankNode
              key={node.id}
              node={node}
              isSelected={isSelected}
              onSelect={onSelect}
              isAffected={isAffected}
              isProtected={isProtected}
              plumeColor={plumeColor}
            />
          );
        }
        if (node.type === 'pump') {
          return (
            <PumpNode
              key={node.id}
              node={node}
              isSelected={isSelected}
              onSelect={onSelect}
              isIsolated={isIsolated}
              isAffected={isAffected}
              plumeColor={plumeColor}
            />
          );
        }
        return (
          <GenericNode
            key={node.id}
            node={node}
            isSelected={isSelected}
            onSelect={onSelect}
            isIsolated={isIsolated}
            isAffected={isAffected}
            isProtected={isProtected}
            plumeColor={plumeColor}
          />
        );
      })}
    </group>
  );
}
