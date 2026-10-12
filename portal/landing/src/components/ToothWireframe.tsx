import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

function Tooth() {
  const meshRef = useRef<THREE.Mesh>(null);
  const laserRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (meshRef.current) {
      meshRef.current.rotation.y = clock.getElapsedTime() * 0.5;
      meshRef.current.rotation.x = Math.sin(clock.getElapsedTime() * 0.3) * 0.1;
    }
    if (laserRef.current) {
      const t = (clock.getElapsedTime() % 3) / 3;
      laserRef.current.position.y = 1.5 - t * 3;
      const mat = laserRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = t < 0.1 || t > 0.9 ? 0 : 0.4;
    }
  });

  return (
    <>
      <ambientLight intensity={0.2} />
      <pointLight position={[5, 5, 5]} intensity={0.5} color="#00C8FF" />
      <pointLight position={[-5, -5, 5]} intensity={0.3} color="#8B5CF6" />

      {/* Tooth shape - using combined geometries */}
      <mesh ref={meshRef}>
        {/* Crown */}
        <group>
          <mesh position={[0, 0.3, 0]}>
            <dodecahedronGeometry args={[0.8, 1]} />
            <meshPhysicalMaterial
              color="#00C8FF"
              wireframe
              emissive="#0044aa"
              emissiveIntensity={0.3}
              transparent
              opacity={0.85}
            />
          </mesh>
          {/* Root */}
          <mesh position={[0, -0.8, 0]}>
            <coneGeometry args={[0.5, 1.2, 8]} />
            <meshPhysicalMaterial
              color="#00C8FF"
              wireframe
              emissive="#0044aa"
              emissiveIntensity={0.2}
              transparent
              opacity={0.6}
            />
          </mesh>
        </group>
      </mesh>

      {/* Laser sweep */}
      <mesh ref={laserRef as any} position={[0, 0, 0]}>
        <planeGeometry args={[4, 0.02]} />
        <meshBasicMaterial color="#00F0FF" transparent opacity={0.4} side={THREE.DoubleSide} />
      </mesh>

      {/* Grid floor */}
      <gridHelper args={[6, 20, '#0a2a3a', '#0a1a2a']} position={[0, -1.8, 0]} />
    </>
  );
}

export default function ToothWireframe() {
  return (
    <Canvas camera={{ position: [0, 0, 4], fov: 45 }} gl={{ alpha: true }}>
      <Tooth />
    </Canvas>
  );
}
