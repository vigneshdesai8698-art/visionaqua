import React from 'react';
import { Grid } from '@react-three/drei';

export function BuildingModel({ cutaway = true }) {
  const slabColor = '#102241';
  const slabEdge = '#22d3ee';
  const wallOpacity = cutaway ? 0.08 : 0.34;
  const frontWallVisible = !cutaway;

  return (
    <group name="building-environment">
      {/* Ground plane & blueprint grid */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[56, 44]} />
        <meshStandardMaterial color="#061224" roughness={0.92} metalness={0.12} />
      </mesh>
      <Grid
        position={[0, 0.01, 0]}
        args={[48, 36]}
        cellSize={1}
        cellThickness={0.5}
        cellColor="#0e2c52"
        sectionSize={4}
        sectionThickness={1}
        sectionColor="#164e7a"
        fadeDistance={36}
        fadeStrength={1.2}
      />

      {/* Underground Utility Vault (cutaway box visible below y = 0) */}
      <group position={[-1.5, -1.65, 0]}>
        {/* Vault concrete floor */}
        <mesh position={[0, -1.25, 0]} receiveShadow>
          <boxGeometry args={[23.5, 0.25, 8.6]} />
          <meshStandardMaterial color="#0b1a30" roughness={0.9} metalness={0.15} />
        </mesh>
        {/* Vault back wall */}
        <mesh position={[0, 0.1, -4.15]}>
          <boxGeometry args={[23.5, 2.8, 0.2]} />
          <meshStandardMaterial color="#0f2544" transparent opacity={0.5} roughness={0.85} />
        </mesh>
        {/* Vault side walls */}
        <mesh position={[-11.65, 0.1, 0]}>
          <boxGeometry args={[0.2, 2.8, 8.5]} />
          <meshStandardMaterial color="#0f2544" transparent opacity={0.35} roughness={0.85} />
        </mesh>
        <mesh position={[11.65, 0.1, 0]}>
          <boxGeometry args={[0.2, 2.8, 8.5]} />
          <meshStandardMaterial color="#0f2544" transparent opacity={0.35} roughness={0.85} />
        </mesh>
        {/* Subtle earth rim highlight */}
        <mesh position={[0, 1.52, 4.18]}>
          <boxGeometry args={[23.5, 0.06, 0.08]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.6} />
        </mesh>
        <mesh position={[0, 1.52, -4.18]}>
          <boxGeometry args={[23.5, 0.06, 0.08]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.4} />
        </mesh>
        {/* Translucent vault front soil glass when NOT in cutaway */}
        {!cutaway && (
          <mesh position={[0, 0.1, 4.15]}>
            <boxGeometry args={[23.5, 2.8, 0.15]} />
            <meshStandardMaterial color="#0b1f3a" transparent opacity={0.52} roughness={0.8} />
          </mesh>
        )}
      </group>

      {/* Main 3-Story Residential / Educational Complex */}
      <group name="main-building" position={[0, 0, 0]}>
        {/* Floor slabs: Ground (y=0.05), Floor 2 (y=2.8), Floor 3 (y=5.6), Roof (y=8.4) */}
        {[0.08, 2.8, 5.6, 8.4].map((y, idx) => (
          <group key={y} position={[0, y, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[13.2, idx === 3 ? 0.28 : 0.22, 8.2]} />
              <meshStandardMaterial
                color={slabColor}
                roughness={0.55}
                metalness={0.35}
                transparent
                opacity={idx === 0 ? 0.55 : idx === 3 ? 0.72 : 0.42}
              />
            </mesh>
            {/* Thin cyan architectural edge trim */}
            <mesh position={[0, 0, 4.12]}>
              <boxGeometry args={[13.22, 0.05, 0.04]} />
              <meshStandardMaterial color={slabEdge} emissive={slabEdge} emissiveIntensity={0.55} />
            </mesh>
            <mesh position={[0, 0, -4.12]}>
              <boxGeometry args={[13.22, 0.05, 0.04]} />
              <meshStandardMaterial color={slabEdge} emissive={slabEdge} emissiveIntensity={0.35} />
            </mesh>
          </group>
        ))}

        {/* Corner & Mid Structural Columns */}
        {[
          [-6.2, -3.7],
          [-6.2, 3.7],
          [6.2, -3.7],
          [6.2, 3.7],
          [0, -3.7],
        ].map(([cx, cz]) => (
          <mesh key={`${cx}-${cz}`} position={[cx, 4.25, cz]} castShadow>
            <boxGeometry args={[0.32, 8.45, 0.32]} />
            <meshStandardMaterial color="#1d3557" metalness={0.5} roughness={0.4} />
          </mesh>
        ))}

        {/* Interior subtle floor divider partitions for realistic depth */}
        {[1.4, 4.2, 7.0].map((y) => (
          <group key={y}>
            <mesh position={[-3.2, y, 0.1]}>
              <boxGeometry args={[0.08, 2.55, 7.2]} />
              <meshStandardMaterial color="#1b3a66" transparent opacity={0.14} />
            </mesh>
            <mesh position={[3.2, y, 0.1]}>
              <boxGeometry args={[0.08, 2.55, 7.2]} />
              <meshStandardMaterial color="#1b3a66" transparent opacity={0.14} />
            </mesh>
          </group>
        ))}

        {/* Back Glass Curtain Wall */}
        <mesh position={[0, 4.25, -4.02]}>
          <boxGeometry args={[12.8, 8.3, 0.08]} />
          <meshPhysicalMaterial
            color="#38bdf8"
            transparent
            opacity={0.09}
            roughness={0.15}
            metalness={0.2}
          />
        </mesh>

        {/* Side Glass Walls */}
        <mesh position={[-6.52, 4.25, 0]}>
          <boxGeometry args={[0.08, 8.3, 7.9]} />
          <meshPhysicalMaterial color="#38bdf8" transparent opacity={wallOpacity} roughness={0.18} />
        </mesh>
        <mesh position={[6.52, 4.25, 0]}>
          <boxGeometry args={[0.08, 8.3, 7.9]} />
          <meshPhysicalMaterial color="#38bdf8" transparent opacity={wallOpacity} roughness={0.18} />
        </mesh>

        {/* Front Glass Facade (hidden in cutaway mode for clear interior inspection) */}
        {frontWallVisible && (
          <group position={[0, 4.25, 4.04]}>
            <mesh>
              <boxGeometry args={[12.8, 8.3, 0.08]} />
              <meshPhysicalMaterial
                color="#7dd3fc"
                transparent
                opacity={0.22}
                roughness={0.1}
                metalness={0.15}
              />
            </mesh>
            {/* Window mullions */}
            {[-4.2, -2.1, 0, 2.1, 4.2].map((mx) => (
              <mesh key={mx} position={[mx, 0, 0.05]}>
                <boxGeometry args={[0.08, 8.3, 0.06]} />
                <meshStandardMaterial color="#1e3a5f" metalness={0.6} roughness={0.35} />
              </mesh>
            ))}
          </group>
        )}

        {/* Roof Parapet Rails */}
        <mesh position={[0, 8.85, -4.02]}>
          <boxGeometry args={[13.2, 0.65, 0.14]} />
          <meshStandardMaterial color="#152c52" metalness={0.45} roughness={0.4} transparent opacity={0.85} />
        </mesh>
        <mesh position={[-6.52, 8.85, 0]}>
          <boxGeometry args={[0.14, 0.65, 8.1]} />
          <meshStandardMaterial color="#152c52" metalness={0.45} roughness={0.4} transparent opacity={0.7} />
        </mesh>
        <mesh position={[6.52, 8.85, 0]}>
          <boxGeometry args={[0.14, 0.65, 8.1]} />
          <meshStandardMaterial color="#152c52" metalness={0.45} roughness={0.4} transparent opacity={0.7} />
        </mesh>

        {/* Overhead Tank Steel Support Frames */}
        {[-3.4, 3.4].map((tx) => (
          <group key={tx} position={[tx, 8.75, -1.6]}>
            {[
              [-0.85, -0.85],
              [0.85, -0.85],
              [-0.85, 0.85],
              [0.85, 0.85],
            ].map(([lx, lz]) => (
              <mesh key={`${lx}-${lz}`} position={[lx, 0.1, lz]}>
                <boxGeometry args={[0.12, 0.7, 0.12]} />
                <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.3} />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* Adjacent Residential Annex Building */}
      <group name="annex-building" position={[10.0, 0, 2.2]}>
        <mesh position={[0, 0.08, 0]} receiveShadow>
          <boxGeometry args={[4.4, 0.18, 4.0]} />
          <meshStandardMaterial color="#102241" roughness={0.6} metalness={0.3} />
        </mesh>
        <mesh position={[0, 2.25, 0]} castShadow>
          <boxGeometry args={[4.1, 4.2, 3.7]} />
          <meshPhysicalMaterial
            color="#38bdf8"
            transparent
            opacity={cutaway ? 0.11 : 0.28}
            roughness={0.2}
            metalness={0.15}
          />
        </mesh>
        <mesh position={[0, 4.4, 0]}>
          <boxGeometry args={[4.4, 0.2, 4.0]} />
          <meshStandardMaterial color="#152c52" metalness={0.45} roughness={0.4} />
        </mesh>
        <mesh position={[0, 4.5, 2.02]}>
          <boxGeometry args={[4.42, 0.05, 0.04]} />
          <meshStandardMaterial color="#22d3ee" emissive="#0ea5e9" emissiveIntensity={0.5} />
        </mesh>
      </group>

      {/* Courtyard Drinking Fountain Pedestal */}
      <group position={[0, 0, 3.6]}>
        <mesh position={[0, 0.35, 0]} castShadow>
          <cylinderGeometry args={[0.42, 0.5, 0.7, 16]} />
          <meshStandardMaterial color="#1e3a5f" metalness={0.55} roughness={0.35} />
        </mesh>
      </group>
    </group>
  );
}
