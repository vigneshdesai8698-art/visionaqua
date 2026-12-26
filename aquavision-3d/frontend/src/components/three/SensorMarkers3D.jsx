import React, { useMemo } from 'react';
import { Html } from '@react-three/drei';
import * as THREE from 'three';

const STATUS_COLORS = {
  normal: '#10b981',
  warning: '#f59e0b',
  critical: '#f43f5e',
  offline: '#64748b',
};

export function SensorMarkers3D({
  topology,
  sensors = [],
  selectedItem,
  onSelect,
  showLabels = true,
  activeSourceNodeId = null,
}) {
  const sensorByMp = useMemo(() => {
    const map = {};
    for (const s of sensors) {
      map[s.mp_id] = s;
    }
    return map;
  }, [sensors]);

  const monitoringNodes = useMemo(() => {
    if (!topology?.nodes) return [];
    return topology.nodes.filter((n) => Boolean(n.mp_id));
  }, [topology]);

  return (
    <group name="sensor-markers">
      {monitoringNodes.map((node) => {
        const s = sensorByMp[node.mp_id];
        const status =
          s?.connection_status === 'offline' ? 'offline' : s?.water_status || 'normal';
        const color = STATUS_COLORS[status] || STATUS_COLORS.normal;
        const isSelected = selectedItem?.kind === 'node' && selectedItem?.data?.id === node.id;
        const isSource = activeSourceNodeId === node.id;
        const yOffset =
          node.type === 'overhead_tank'
            ? 1.55
            : node.type === 'underground_tank'
              ? 1.45
              : 0.72;

        return (
          <group
            key={node.id}
            position={[node.position[0], node.position[1] + yOffset, node.position[2]]}
          >
            {/* Interactive glowing beacon orb */}
            <mesh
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
              <sphereGeometry args={[isSelected || isSource ? 0.24 : 0.18, 16, 16]} />
              <meshStandardMaterial
                color={isSource ? '#fb7185' : color}
                emissive={isSource ? '#f43f5e' : color}
                emissiveIntensity={1.5}
                toneMapped={false}
              />
            </mesh>

            {/* Outer pulse halo */}
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.25, 0.34, 24]} />
              <meshBasicMaterial
                color={isSource ? '#fb7185' : color}
                transparent
                opacity={isSelected || isSource ? 0.9 : 0.45}
                side={THREE.DoubleSide}
              />
            </mesh>

            {/* Clean floating pill badge */}
            {(showLabels || isSelected || isSource || status !== 'normal') && (
              <Html
                position={[0, 0.48, 0]}
                center
                distanceFactor={20}
                style={{ pointerEvents: 'auto' }}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect({ kind: 'node', data: node });
                  }}
                  className={`flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-mono font-semibold backdrop-blur-md shadow-lg whitespace-nowrap transition hover:scale-105 ${
                    isSelected
                      ? 'border-white bg-sky-500/90 text-slate-950'
                      : isSource
                        ? 'border-rose-400 bg-rose-950/90 text-rose-200'
                        : status === 'critical'
                          ? 'border-rose-400/80 bg-rose-950/90 text-rose-200'
                          : status === 'warning'
                            ? 'border-amber-400/80 bg-amber-950/90 text-amber-200'
                            : 'border-cyan-400/45 bg-[#061224]/85 text-cyan-200'
                  }`}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: isSource ? '#fb7185' : color }}
                  />
                  {node.mp_id}
                  {isSource ? ' • EVENT' : ''}
                </button>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
}
