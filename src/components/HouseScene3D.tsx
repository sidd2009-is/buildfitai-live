"use client";

import React, { Component, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Line } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import {
  buildColumnGrid,
  buildWallSegments,
  getFootprintBounds,
  isOpenRoomType,
  type WallSegment3D,
} from "@/lib/geometry";
import { getPalette, type Facing, type RoomJSON, type SceneJSON } from "@/lib/scene";
import { FloorPlan2D } from "./FloorPlan2D";

export interface HouseScene3DProps {
  scene: SceneJSON;
  /** Continuous build progress from 0 (plot) through 8 (inside living room cutaway). */
  progress: number;
  nightMode: boolean;
  cameraResetKey?: number;
  selectedRoomId?: string | null;
  enableZoom?: boolean;
  /** Optional floor ceiling filter: hides floors strictly above this level index (null = show all). */
  maxVisibleFloor?: number | null;
  /** Registers a client-side snapshot capture function for AI chat 3D previews. */
  onRegisterCapture?: (fn: (() => string | null) | null) => void;
}

const PLINTH_H = 2.0;
const SLAB_THICK = 0.68;

function reveal(progress: number, start: number, end: number): number {
  if (progress <= start) return 0;
  if (progress >= end) return 1;
  const t = (progress - start) / (end - start);
  return t * t * (3 - 2 * t);
}

function toWorld(xFt: number, yFt: number, plotW: number, plotD: number): [number, number] {
  return [xFt - plotW / 2, -(yFt - plotD / 2)];
}

function createWallGeometry(seg: WallSegment3D, wallH: number): THREE.ExtrudeGeometry {
  const len = seg.end - seg.start;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(len, 0);
  shape.lineTo(len, wallH);
  shape.lineTo(0, wallH);
  shape.closePath();

  for (const op of seg.openings) {
    const x0 = Math.max(0.08, op.start - seg.start);
    const x1 = Math.min(len - 0.08, op.end - seg.start);
    const y0 = Math.max(0, op.sillFt);
    const y1 = Math.min(wallH - 0.25, op.sillFt + op.heightFt);
    if (x1 - x0 < 0.2 || y1 - y0 < 0.2) continue;

    const hole = new THREE.Path();
    hole.moveTo(x0, y0);
    hole.lineTo(x1, y0);
    hole.lineTo(x1, y1);
    hole.lineTo(x0, y1);
    hole.closePath();
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: seg.thicknessFt,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -seg.thicknessFt / 2);
  return geo;
}

function ProceduralWall({
  seg,
  plotW,
  plotD,
  baseY,
  wallH,
  wallColor,
  scaleY,
  opacity = 1,
}: {
  seg: WallSegment3D;
  plotW: number;
  plotD: number;
  baseY: number;
  wallH: number;
  wallColor: string;
  scaleY: number;
  opacity?: number;
}) {
  const geo = useMemo(() => createWallGeometry(seg, wallH), [seg, wallH]);
  useEffect(() => () => geo.dispose(), [geo]);

  if (scaleY <= 0.005 || opacity <= 0.02) return null;

  const isX = seg.axis === "x";
  const [wx, wz] = isX
    ? toWorld(seg.start, seg.coord, plotW, plotD)
    : toWorld(seg.coord, seg.start, plotW, plotD);
  const rotY = isX ? 0 : Math.PI / 2;

  return (
    <mesh
      geometry={geo}
      position={[wx, baseY, wz]}
      rotation={[0, rotY, 0]}
      scale={[1, scaleY, 1]}
      castShadow={opacity > 0.5}
      receiveShadow
    >
      <meshStandardMaterial
        color={wallColor}
        roughness={0.85}
        metalness={0.02}
        transparent={opacity < 0.99}
        opacity={opacity}
      />
    </mesh>
  );
}

function WallOpenings({
  seg,
  plotW,
  plotD,
  baseY,
  nightMode,
  fittingsFactor,
}: {
  seg: WallSegment3D;
  plotW: number;
  plotD: number;
  baseY: number;
  nightMode: boolean;
  fittingsFactor: number;
}) {
  if (fittingsFactor <= 0.01 || seg.openings.length === 0) return null;

  const isX = seg.axis === "x";
  const [wx, wz] = isX
    ? toWorld(seg.start, seg.coord, plotW, plotD)
    : toWorld(seg.coord, seg.start, plotW, plotD);
  const rotY = isX ? 0 : Math.PI / 2;

  return (
    <group position={[wx, baseY, wz]} rotation={[0, rotY, 0]}>
      {seg.openings.map((op, i) => {
        const w = op.end - op.start;
        const cx = op.start - seg.start + w / 2;
        const cy = op.sillFt + op.heightFt / 2;
        const frameDepth = seg.thicknessFt + 0.09;

        if (op.kind === "door") {
          const isMain = seg.isExterior && w >= 3.2;
          return (
            <group key={i} position={[cx, cy, 0]} scale={[1, fittingsFactor, 1]}>
              <mesh castShadow>
                <boxGeometry args={[w + 0.14, op.heightFt + 0.1, frameDepth * 0.72]} />
                <meshStandardMaterial color="#2D2723" roughness={0.62} metalness={0.18} />
              </mesh>
              <mesh castShadow position={[0, -0.02, 0]}>
                <boxGeometry args={[w - 0.12, op.heightFt - 0.08, frameDepth * 0.85]} />
                <meshStandardMaterial
                  color={isMain ? "#72432A" : "#8A5B3E"}
                  roughness={0.55}
                  metalness={0.05}
                />
              </mesh>
              {isMain && (
                <mesh position={[w * 0.28, 0.05, frameDepth * 0.48]}>
                  <boxGeometry args={[0.1, 1.5, 0.1]} />
                  <meshStandardMaterial color="#D4A657" roughness={0.28} metalness={0.8} />
                </mesh>
              )}
            </group>
          );
        }

        return (
          <group key={i} position={[cx, cy, 0]} scale={[fittingsFactor, fittingsFactor, 1]}>
            {seg.isExterior && (
              <mesh position={[0, -op.heightFt / 2 - 0.08, 0]} castShadow>
                <boxGeometry args={[w + 0.5, 0.16, seg.thicknessFt + 0.35]} />
                <meshStandardMaterial color="#3E3B38" roughness={0.72} />
              </mesh>
            )}
            <mesh>
              <boxGeometry args={[w + 0.08, op.heightFt + 0.08, frameDepth * 0.75]} />
              <meshStandardMaterial color="#2A2E33" roughness={0.52} metalness={0.38} />
            </mesh>
            <mesh>
              <boxGeometry
                args={[
                  Math.max(0.2, w - 0.22),
                  Math.max(0.2, op.heightFt - 0.22),
                  frameDepth * 0.84,
                ]}
              />
              <meshStandardMaterial
                color={nightMode ? "#FFD99B" : "#84A7BC"}
                emissive={nightMode ? "#FFA84D" : "#000000"}
                emissiveIntensity={nightMode ? 1.55 : 0}
                roughness={0.12}
                metalness={0.32}
              />
            </mesh>
            {w >= 3.2 && (
              <mesh>
                <boxGeometry args={[0.1, op.heightFt - 0.1, frameDepth * 0.9]} />
                <meshStandardMaterial color="#2A2E33" roughness={0.5} metalness={0.4} />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}

/** Low-poly architectural interior blocks — visible during Stage 9 inside cutaway or floor peel. */
function RoomFurniture({
  room,
  plotW,
  plotD,
  baseY,
  visibleF,
  nightMode,
}: {
  room: RoomJSON;
  plotW: number;
  plotD: number;
  baseY: number;
  visibleF: number;
  nightMode: boolean;
}) {
  if (visibleF <= 0.02) return null;
  const [cx, cz] = toWorld(room.x + room.w / 2, room.y + room.d / 2, plotW, plotD);
  const s = visibleF;

  if (room.type === "living") {
    return (
      <group position={[cx, baseY + 0.12, cz]} scale={[s, s, s]}>
        {/* Woven area rug */}
        <mesh position={[0, 0.03, 0]} receiveShadow>
          <boxGeometry args={[Math.min(room.w - 2.2, 8.5), 0.06, Math.min(room.d - 2.2, 6.2)]} />
          <meshStandardMaterial color="#D9CEBF" roughness={0.95} />
        </mesh>
        {/* Main sofa */}
        <group position={[-1.4, 0.75, 1.3]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[5.4, 1.2, 2.3]} />
            <meshStandardMaterial color="#C8B9A6" roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.85, 0.85]} castShadow>
            <boxGeometry args={[5.4, 1.15, 0.58]} />
            <meshStandardMaterial color="#B5A48F" roughness={0.88} />
          </mesh>
          {/* Accent terracotta cushions */}
          <mesh position={[-1.8, 0.8, 0.35]} castShadow>
            <boxGeometry args={[0.9, 0.85, 0.35]} />
            <meshStandardMaterial color="#B85A3A" roughness={0.85} />
          </mesh>
          <mesh position={[1.7, 0.8, 0.35]} castShadow>
            <boxGeometry args={[0.9, 0.85, 0.35]} />
            <meshStandardMaterial color="#4E6352" roughness={0.85} />
          </mesh>
        </group>
        {/* Chaise side lounge */}
        <mesh position={[-3.2, 0.65, -0.8]} castShadow receiveShadow>
          <boxGeometry args={[2.0, 1.05, 2.6]} />
          <meshStandardMaterial color="#C2B29E" roughness={0.88} />
        </mesh>
        {/* Oak coffee table */}
        <mesh position={[-0.2, 0.62, -0.5]} castShadow receiveShadow>
          <boxGeometry args={[2.9, 0.42, 1.65]} />
          <meshStandardMaterial color="#7C5438" roughness={0.55} />
        </mesh>
        {/* TV console + sleek screen */}
        <mesh position={[room.w / 2 - 2.1, 0.75, -0.2]} castShadow>
          <boxGeometry args={[1.1, 1.25, 4.4]} />
          <meshStandardMaterial color="#5A3D2B" roughness={0.58} />
        </mesh>
        <mesh position={[room.w / 2 - 2.0, 2.35, -0.2]} castShadow>
          <boxGeometry args={[0.16, 2.1, 3.8]} />
          <meshStandardMaterial
            color="#1A1E22"
            emissive={nightMode ? "#4F789E" : "#000000"}
            emissiveIntensity={nightMode ? 0.65 : 0}
            roughness={0.22}
          />
        </mesh>
        {/* Warm floor lamp */}
        <group position={[1.8, 0, 1.5]}>
          <mesh position={[0, 2.2, 0]}>
            <cylinderGeometry args={[0.06, 0.08, 4.4, 6]} />
            <meshStandardMaterial color="#3A342E" metalness={0.5} />
          </mesh>
          <mesh position={[0, 4.4, 0]}>
            <cylinderGeometry args={[0.45, 0.62, 0.9, 10]} />
            <meshStandardMaterial
              color="#FFF0D2"
              emissive="#FFB866"
              emissiveIntensity={nightMode ? 2.2 : 0.45}
            />
          </mesh>
        </group>
        {/* Indoor potted fiddle-leaf */}
        <group position={[-3.3, 0, -2.8]}>
          <mesh position={[0, 0.65, 0]} castShadow>
            <cylinderGeometry args={[0.42, 0.34, 1.3, 8]} />
            <meshStandardMaterial color="#D5B89E" roughness={0.8} />
          </mesh>
          <mesh position={[0, 2.0, 0]} castShadow>
            <dodecahedronGeometry args={[0.85, 0]} />
            <meshStandardMaterial color="#4D6E49" roughness={0.85} />
          </mesh>
        </group>
      </group>
    );
  }

  if (room.type === "bedroom") {
    const bedW = Math.min(5.6, room.w - 2.6);
    const bedD = Math.min(6.4, room.d - 2.8);
    return (
      <group position={[cx, baseY + 0.12, cz]} scale={[s, s, s]}>
        <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[bedW, 1.1, bedD]} />
          <meshStandardMaterial color="#735139" roughness={0.62} />
        </mesh>
        <mesh position={[0, 1.28, 0.1]} castShadow receiveShadow>
          <boxGeometry args={[bedW - 0.3, 0.55, bedD - 0.5]} />
          <meshStandardMaterial color="#EFEAE2" roughness={0.92} />
        </mesh>
        {/* Throw blanket */}
        <mesh position={[0, 1.56, -bedD * 0.18]} castShadow>
          <boxGeometry args={[bedW - 0.25, 0.12, bedD * 0.42]} />
          <meshStandardMaterial color="#B85A3A" roughness={0.9} />
        </mesh>
        {/* Headboard + pillows */}
        <mesh position={[0, 1.9, bedD / 2 - 0.18]} castShadow>
          <boxGeometry args={[bedW + 0.3, 2.4, 0.32]} />
          <meshStandardMaterial color="#593E2B" roughness={0.6} />
        </mesh>
        <mesh position={[-bedW * 0.23, 1.66, bedD / 2 - 1.0]}>
          <boxGeometry args={[1.45, 0.38, 0.95]} />
          <meshStandardMaterial color="#FCFBF8" roughness={0.92} />
        </mesh>
        <mesh position={[bedW * 0.23, 1.66, bedD / 2 - 1.0]}>
          <boxGeometry args={[1.45, 0.38, 0.95]} />
          <meshStandardMaterial color="#FCFBF8" roughness={0.92} />
        </mesh>
      </group>
    );
  }

  if (room.type === "dining") {
    return (
      <group position={[cx, baseY + 0.12, cz]} scale={[s, s, s]}>
        <mesh position={[0, 1.4, 0]} castShadow receiveShadow>
          <boxGeometry args={[5.0, 0.25, 2.8]} />
          <meshStandardMaterial color="#6D4A31" roughness={0.5} />
        </mesh>
        {[-1.6, 0, 1.6].map((ox) => (
          <React.Fragment key={ox}>
            <mesh position={[ox, 0.95, 1.75]} castShadow>
              <boxGeometry args={[0.95, 1.4, 0.85]} />
              <meshStandardMaterial color="#A8957E" roughness={0.85} />
            </mesh>
            <mesh position={[ox, 0.95, -1.75]} castShadow>
              <boxGeometry args={[0.95, 1.4, 0.85]} />
              <meshStandardMaterial color="#A8957E" roughness={0.85} />
            </mesh>
          </React.Fragment>
        ))}
      </group>
    );
  }

  if (room.type === "kitchen") {
    return (
      <group position={[cx, baseY + 0.12, cz]} scale={[s, s, s]}>
        {/* L-shaped counter + dark granite top */}
        <mesh position={[0, 1.35, room.d / 2 - 1.3]} castShadow receiveShadow>
          <boxGeometry args={[Math.max(2.5, room.w - 1.6), 2.7, 1.9]} />
          <meshStandardMaterial color="#E6DFD3" roughness={0.65} />
        </mesh>
        <mesh position={[0, 2.75, room.d / 2 - 1.3]} castShadow>
          <boxGeometry args={[Math.max(2.6, room.w - 1.5), 0.18, 2.05]} />
          <meshStandardMaterial color="#2D3135" roughness={0.35} />
        </mesh>
      </group>
    );
  }

  return null;
}

function LowPolyTree({
  position,
  scale = 1,
  visibleFactor,
}: {
  position: [number, number, number];
  scale?: number;
  visibleFactor: number;
}) {
  if (visibleFactor <= 0.01) return null;
  const s = scale * visibleFactor;
  return (
    <group position={position} scale={[s, s, s]}>
      <mesh position={[0, 1.8, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.22, 0.34, 3.6, 7]} />
        <meshStandardMaterial color="#6D513C" roughness={0.9} />
      </mesh>
      <mesh position={[0, 4.4, 0]} castShadow>
        <dodecahedronGeometry args={[1.9, 0]} />
        <meshStandardMaterial color="#4D6B4A" roughness={0.86} />
      </mesh>
      <mesh position={[1.0, 3.9, 0.7]} castShadow>
        <dodecahedronGeometry args={[1.25, 0]} />
        <meshStandardMaterial color="#5F7E58" roughness={0.86} />
      </mesh>
      <mesh position={[-0.9, 4.8, -0.6]} castShadow>
        <dodecahedronGeometry args={[1.15, 0]} />
        <meshStandardMaterial color="#3F5C3D" roughness={0.88} />
      </mesh>
    </group>
  );
}

function facingCameraSign(facing: Facing): [number, number] {
  if (facing === "W") return [-1, -0.78];
  if (facing === "N") return [0.72, -1];
  if (facing === "S") return [0.72, 1];
  return [1, -0.78];
}

function StageCameraRig({
  progress,
  cameraResetKey,
  scene,
  enableZoom,
}: {
  progress: number;
  cameraResetKey: number;
  scene: SceneJSON;
  enableZoom: boolean;
}) {
  const { camera, size } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const userInteractingRef = useRef(false);
  const targetPos = useMemo(() => new THREE.Vector3(), []);
  const targetLook = useMemo(() => new THREE.Vector3(), []);
  const lastProgressRef = useRef(progress);
  const lastResetRef = useRef(cameraResetKey);

  const floorCount = scene.floors.length;
  const heightBoost = Math.max(0, (floorCount - 1) * 7.5);
  const scale = Math.max(scene.plot.w, scene.plot.d) / 50;
  const [sx, sz] = facingCameraSign(scene.plot.facing);

  // Pull camera gently back on portrait/narrow panes so the entire house fits cleanly
  const aspect = size.width / Math.max(1, size.height);
  const exteriorFit = aspect < 1.35 ? Math.min(2.05, 1.38 / Math.max(0.6, aspect)) : 1.15;

  // Locate living room center for cinematic Stage 9 inside-living-room cutaway glide
  const livingRoom =
    scene.floors[0]?.rooms.find((r) => r.type === "living") ?? scene.floors[0]?.rooms[0];
  const [livX, livZ] = livingRoom
    ? toWorld(
        livingRoom.x + livingRoom.w / 2,
        livingRoom.y + livingRoom.d / 2,
        scene.plot.w,
        scene.plot.d
      )
    : [0, 0];

  const waypoints = useMemo(
    () => [
      { pos: [sx * 44 * scale * exteriorFit, 36 * scale * exteriorFit + heightBoost * 0.6, sz * 44 * scale * exteriorFit], look: [0, 0, 0] }, // 0 plot
      { pos: [sx * 40 * scale * exteriorFit, 33 * scale * exteriorFit + heightBoost * 0.5, sz * 38 * scale * exteriorFit], look: [0, 0.5, 0] }, // 1 blueprint
      { pos: [sx * 42 * scale * exteriorFit, 22 * scale * exteriorFit + heightBoost * 0.6, sz * 40 * scale * exteriorFit], look: [0, 2, 0] }, // 2 plinth
      { pos: [sx * 40 * scale * exteriorFit, 20 * scale * exteriorFit + heightBoost * 0.9, sz * 38 * scale * exteriorFit], look: [0, 4.8 + heightBoost * 0.35, 0] }, // 3 columns
      { pos: [sx * 39 * scale * exteriorFit, 19 * scale * exteriorFit + heightBoost, sz * 37 * scale * exteriorFit], look: [0, 5.2 + heightBoost * 0.4, 0] }, // 4 walls
      { pos: [sx * 42 * scale * exteriorFit, 22 * scale * exteriorFit + heightBoost * 1.1, sz * 36 * scale * exteriorFit], look: [0, 6.2 + heightBoost * 0.45, 0] }, // 5 slab
      { pos: [sx * 40 * scale * exteriorFit, 17 * scale * exteriorFit + heightBoost * 1.0, sz * 34 * scale * exteriorFit], look: [0, 5.4 + heightBoost * 0.4, 0] }, // 6 paint
      { pos: [sx * 38 * scale * exteriorFit, 15 * scale * exteriorFit + heightBoost * 0.9, sz * 31 * scale * exteriorFit], look: [0, 5.0 + heightBoost * 0.35, 0] }, // 7 exterior + gate
      { pos: [livX + sx * 19, 25.5, livZ + sz * 18], look: [livX - sx * 1.5, 2.2, livZ + 2.5] }, // 8 cinematic dollhouse cutaway straight into furnished living/dining/kitchen!
    ],
    [scale, sx, sz, heightBoost, livX, livZ, exteriorFit]
  );

  useFrame((_, delta) => {
    const progressChanged = Math.abs(progress - lastProgressRef.current) > 0.015;
    const resetChanged = cameraResetKey !== lastResetRef.current;

    if (progressChanged || resetChanged) {
      userInteractingRef.current = false;
      lastProgressRef.current = progress;
      lastResetRef.current = cameraResetKey;
    }

    if (userInteractingRef.current) return;

    const clamped = Math.max(0, Math.min(8, progress));
    const idx = Math.floor(clamped);
    const nextIdx = Math.min(8, idx + 1);
    const frac = clamped - idx;
    const smoothFrac = frac * frac * (3 - 2 * frac);

    const a = waypoints[idx];
    const b = waypoints[nextIdx];

    targetPos.set(
      THREE.MathUtils.lerp(a.pos[0], b.pos[0], smoothFrac),
      THREE.MathUtils.lerp(a.pos[1], b.pos[1], smoothFrac),
      THREE.MathUtils.lerp(a.pos[2], b.pos[2], smoothFrac)
    );
    targetLook.set(
      THREE.MathUtils.lerp(a.look[0], b.look[0], smoothFrac),
      THREE.MathUtils.lerp(a.look[1], b.look[1], smoothFrac),
      THREE.MathUtils.lerp(a.look[2], b.look[2], smoothFrac)
    );

    const damp = 1 - Math.exp(-delta * 5.2);
    camera.position.lerp(targetPos, damp);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(targetLook, damp);
      controlsRef.current.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      enableZoom={enableZoom}
      minDistance={10}
      maxDistance={130}
      minPolarAngle={0.2}
      maxPolarAngle={Math.PI / 2 - 0.04}
      onStart={() => {
        userInteractingRef.current = true;
      }}
    />
  );
}

function RoadAndCompound({
  plotW,
  plotD,
  facing,
  plasterHex,
  accentHex,
  trimHex,
  paintF,
  fittingsF,
  nightMode,
}: {
  plotW: number;
  plotD: number;
  facing: Facing;
  plasterHex: string;
  accentHex: string;
  trimHex: string;
  paintF: number;
  fittingsF: number;
  nightMode: boolean;
}) {
  const isEW = facing === "E" || facing === "W";
  const roadPos: [number, number, number] =
    facing === "E"
      ? [plotW / 2 + 6, -0.02, 0]
      : facing === "W"
        ? [-plotW / 2 - 6, -0.02, 0]
        : facing === "N"
          ? [0, -0.02, -plotD / 2 - 6]
          : [0, -0.02, plotD / 2 + 6];

  const roadSize: [number, number] = isEW
    ? [12, Math.max(160, plotD * 3)]
    : [Math.max(160, plotW * 3), 12];
  const gateWidth = Math.min(10, (isEW ? plotD : plotW) * 0.28);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={roadPos} receiveShadow>
        <planeGeometry args={roadSize} />
        <meshStandardMaterial color={nightMode ? "#262D35" : "#4E5154"} roughness={0.9} />
      </mesh>
      {Array.from({ length: 12 }).map((_, i) => {
        const offset = -48 + i * 8.8;
        const p: [number, number, number] = isEW
          ? [roadPos[0], 0.01, offset]
          : [offset, 0.01, roadPos[2]];
        return (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={p}>
            <planeGeometry args={isEW ? [0.35, 3.4] : [3.4, 0.35]} />
            <meshStandardMaterial color="#D8CFC0" roughness={0.85} />
          </mesh>
        );
      })}

      {paintF > 0.01 && (
        <group>
          {facing !== "S" ? (
            <mesh position={[0, 1.9 * paintF, plotD / 2 - 0.25]} castShadow receiveShadow>
              <boxGeometry args={[plotW, 3.8 * paintF, 0.5]} />
              <meshStandardMaterial color={plasterHex} roughness={0.85} />
            </mesh>
          ) : (
            <>
              <mesh position={[-(gateWidth / 2 + (plotW - gateWidth) / 4), 1.9 * paintF, plotD / 2 - 0.25]} castShadow>
                <boxGeometry args={[(plotW - gateWidth) / 2, 3.8 * paintF, 0.5]} />
                <meshStandardMaterial color={plasterHex} roughness={0.85} />
              </mesh>
              <mesh position={[gateWidth / 2 + (plotW - gateWidth) / 4, 1.9 * paintF, plotD / 2 - 0.25]} castShadow>
                <boxGeometry args={[(plotW - gateWidth) / 2, 3.8 * paintF, 0.5]} />
                <meshStandardMaterial color={plasterHex} roughness={0.85} />
              </mesh>
              <mesh position={[0, 1.85 * paintF, plotD / 2 - 0.3]} castShadow>
                <boxGeometry args={[gateWidth - 0.6, 3.5 * paintF, 0.24]} />
                <meshStandardMaterial color={trimHex} roughness={0.45} metalness={0.55} />
              </mesh>
            </>
          )}

          {facing !== "N" ? (
            <mesh position={[0, 1.9 * paintF, -plotD / 2 + 0.25]} castShadow receiveShadow>
              <boxGeometry args={[plotW, 3.8 * paintF, 0.5]} />
              <meshStandardMaterial color={plasterHex} roughness={0.85} />
            </mesh>
          ) : (
            <>
              <mesh position={[-(gateWidth / 2 + (plotW - gateWidth) / 4), 1.9 * paintF, -plotD / 2 + 0.25]} castShadow>
                <boxGeometry args={[(plotW - gateWidth) / 2, 3.8 * paintF, 0.5]} />
                <meshStandardMaterial color={plasterHex} roughness={0.85} />
              </mesh>
              <mesh position={[gateWidth / 2 + (plotW - gateWidth) / 4, 1.9 * paintF, -plotD / 2 + 0.25]} castShadow>
                <boxGeometry args={[(plotW - gateWidth) / 2, 3.8 * paintF, 0.5]} />
                <meshStandardMaterial color={plasterHex} roughness={0.85} />
              </mesh>
              <mesh position={[0, 1.85 * paintF, -plotD / 2 + 0.3]} castShadow>
                <boxGeometry args={[gateWidth - 0.6, 3.5 * paintF, 0.24]} />
                <meshStandardMaterial color={trimHex} roughness={0.45} metalness={0.55} />
              </mesh>
            </>
          )}

          {facing !== "W" ? (
            <mesh position={[-plotW / 2 + 0.25, 1.9 * paintF, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.5, 3.8 * paintF, plotD]} />
              <meshStandardMaterial color={plasterHex} roughness={0.85} />
            </mesh>
          ) : (
            <>
              <mesh position={[-plotW / 2 + 0.25, 1.9 * paintF, plotD / 4 + gateWidth / 4]} castShadow>
                <boxGeometry args={[0.5, 3.8 * paintF, (plotD - gateWidth) / 2]} />
                <meshStandardMaterial color={plasterHex} roughness={0.85} />
              </mesh>
              <mesh position={[-plotW / 2 + 0.25, 1.9 * paintF, -(plotD / 4 + gateWidth / 4)]} castShadow>
                <boxGeometry args={[0.5, 3.8 * paintF, (plotD - gateWidth) / 2]} />
                <meshStandardMaterial color={plasterHex} roughness={0.85} />
              </mesh>
              <mesh position={[-plotW / 2 + 0.3, 1.85 * paintF, 0]} castShadow>
                <boxGeometry args={[0.24, 3.5 * paintF, gateWidth - 0.6]} />
                <meshStandardMaterial color={trimHex} roughness={0.45} metalness={0.55} />
              </mesh>
            </>
          )}

          {facing !== "E" ? (
            <mesh position={[plotW / 2 - 0.25, 1.9 * paintF, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.5, 3.8 * paintF, plotD]} />
              <meshStandardMaterial color={plasterHex} roughness={0.85} />
            </mesh>
          ) : (
            <>
              <mesh position={[plotW / 2 - 0.25, 1.9 * paintF, plotD / 4 + gateWidth / 4]} castShadow>
                <boxGeometry args={[0.5, 3.8 * paintF, (plotD - gateWidth) / 2]} />
                <meshStandardMaterial color={plasterHex} roughness={0.85} />
              </mesh>
              <mesh position={[plotW / 2 - 0.25, 1.9 * paintF, -(plotD / 4 + gateWidth / 4)]} castShadow>
                <boxGeometry args={[0.5, 3.8 * paintF, (plotD - gateWidth) / 2]} />
                <meshStandardMaterial color={plasterHex} roughness={0.85} />
              </mesh>
              {[-gateWidth / 2, gateWidth / 2].map((oz, gi) => (
                <group key={gi} position={[plotW / 2 - 0.3, 0, oz]}>
                  <mesh position={[0, 2.4 * paintF, 0]} castShadow>
                    <boxGeometry args={[1.25, 4.8 * paintF, 1.25]} />
                    <meshStandardMaterial color={accentHex} roughness={0.7} />
                  </mesh>
                  {fittingsF > 0.2 && (
                    <mesh position={[0, 5.0, 0]}>
                      <boxGeometry args={[0.55, 0.4, 0.55]} />
                      <meshStandardMaterial
                        color={nightMode ? "#FFE4AD" : "#F5F0E6"}
                        emissive={nightMode ? "#FFB454" : "#000000"}
                        emissiveIntensity={nightMode ? 2.4 : 0}
                      />
                    </mesh>
                  )}
                </group>
              ))}
              <mesh position={[plotW / 2 - 0.3, 1.85 * paintF, 0]} castShadow>
                <boxGeometry args={[0.24, 3.5 * paintF, gateWidth - 0.8]} />
                <meshStandardMaterial color={trimHex} roughness={0.45} metalness={0.55} />
              </mesh>
              {Array.from({ length: 7 }).map((_, si) => (
                <mesh
                  key={si}
                  position={[
                    plotW / 2 - 0.16,
                    1.85 * paintF,
                    -gateWidth * 0.36 + si * (gateWidth * 0.12),
                  ]}
                >
                  <boxGeometry args={[0.1, 3.1 * paintF, 0.14]} />
                  <meshStandardMaterial color="#6D4A32" roughness={0.55} />
                </mesh>
              ))}
            </>
          )}
        </group>
      )}
    </group>
  );
}

function FloorStructure({
  scene,
  floorIndex,
  baseY,
  progress,
  nightMode,
  selectedRoomId,
  hideRoofForCutaway,
}: {
  scene: SceneJSON;
  floorIndex: number;
  baseY: number;
  progress: number;
  nightMode: boolean;
  selectedRoomId?: string | null;
  hideRoofForCutaway: boolean;
}) {
  const { plot } = scene;
  const floor = scene.floors[floorIndex];
  const wallH = floor.heightFt;
  const palette = getPalette(scene.style.frontColour);
  const isTopFloor = floorIndex === scene.floors.length - 1;

  const wallSegments = useMemo(() => buildWallSegments(scene, floorIndex), [scene, floorIndex]);
  const columns = useMemo(() => buildColumnGrid(scene, floorIndex), [scene, floorIndex]);
  const enclosedBounds = useMemo(
    () => getFootprintBounds(scene, true, floorIndex),
    [scene, floorIndex]
  );
  const stairRoom = floor.rooms.find((r) => r.type === "stair");

  const columnsF = reveal(progress, 2.35 + floorIndex * 0.12, 3.25 + floorIndex * 0.12);
  const wallsF = reveal(progress, 3.35 + floorIndex * 0.14, 4.35 + floorIndex * 0.14);
  const slabF = reveal(progress, 4.4 + floorIndex * 0.12, 5.35 + floorIndex * 0.12);
  const paintF = reveal(progress, 5.4, 6.25);
  const fittingsF = reveal(progress, 6.3, 7.25);
  const interiorF = reveal(progress, 6.6, 7.8);

  const wallColor = useMemo(() => {
    const brick = new THREE.Color("#B46346");
    const plaster = new THREE.Color(palette.plasterHex);
    return `#${brick.lerp(plaster, paintF).getHexString()}`;
  }, [palette.plasterHex, paintF]);

  const roofLift = hideRoofForCutaway ? reveal(progress, 7.25, 7.95) : 0;
  const wallCutScale = hideRoofForCutaway ? 1 - roofLift * 0.56 : 1;
  const showRoof = slabF > 0.01 && roofLift < 0.92;
  const roofOpacity = Math.max(0, 1 - roofLift * 1.15);

  return (
    <group>
      {/* Dynamic RCC Columns */}
      {columnsF > 0.01 && (
        <group>
          {columns.map((pt, i) => {
            const [cx, cz] = toWorld(pt.x, pt.y, plot.w, plot.d);
            const colH = wallH * columnsF * wallCutScale;
            return (
              <mesh
                key={`c-${floorIndex}-${i}`}
                position={[cx, baseY + colH / 2, cz]}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[0.8, colH, 0.8]} />
                <meshStandardMaterial
                  color={paintF > 0.2 ? palette.plasterHex : "#A7A29A"}
                  roughness={0.82}
                />
              </mesh>
            );
          })}
        </group>
      )}

      {/* Extruded walls with real door & window cutouts (section-cut cleanly at Stage 9) */}
      {wallsF > 0.01 &&
        wallSegments.map((seg) => (
          <ProceduralWall
            key={seg.id}
            seg={seg}
            plotW={plot.w}
            plotD={plot.d}
            baseY={baseY}
            wallH={wallH}
            wallColor={wallColor}
            scaleY={wallsF * wallCutScale}
          />
        ))}

      {/* Doors & Window Glazing (hidden when walls section-cut down for interior cutaway) */}
      {fittingsF > 0.01 &&
        wallCutScale > 0.85 &&
        wallSegments.map((seg) => (
          <WallOpenings
            key={`op-${seg.id}`}
            seg={seg}
            plotW={plot.w}
            plotD={plot.d}
            baseY={baseY}
            nightMode={nightMode}
            fittingsFactor={fittingsF}
          />
        ))}

      {/* Glass balcony railings on open balcony rooms */}
      {slabF > 0.2 &&
        floor.rooms
          .filter((r) => r.type === "balcony")
          .map((bal) => {
            const [bx, bz] = toWorld(bal.x + bal.w / 2, bal.y + bal.d / 2, plot.w, plot.d);
            return (
              <group key={`bal-${bal.id}`} position={[bx, baseY + 0.15, bz]}>
                {/* Front East glass rail */}
                <mesh position={[bal.w / 2 - 0.15, 1.6, 0]}>
                  <boxGeometry args={[0.16, 3.1, bal.d]} />
                  <meshStandardMaterial color="#87ACC0" transparent opacity={0.45} roughness={0.12} />
                </mesh>
                <mesh position={[bal.w / 2 - 0.15, 3.2, 0]}>
                  <boxGeometry args={[0.26, 0.18, bal.d + 0.1]} />
                  <meshStandardMaterial color="#2D3136" metalness={0.45} roughness={0.35} />
                </mesh>
                {/* North edge glass rail */}
                <mesh position={[0, 1.6, -bal.d / 2 + 0.15]}>
                  <boxGeometry args={[bal.w, 3.1, 0.16]} />
                  <meshStandardMaterial color="#87ACC0" transparent opacity={0.45} roughness={0.12} />
                </mesh>
                <mesh position={[0, 3.2, -bal.d / 2 + 0.15]}>
                  <boxGeometry args={[bal.w + 0.1, 0.18, 0.26]} />
                  <meshStandardMaterial color="#2D3136" metalness={0.45} roughness={0.35} />
                </mesh>
              </group>
            );
          })}

      {/* Interior room furniture (revealed nicely during Stage 9 cutaway or floor peel) */}
      {floorIndex === 0 &&
        floor.rooms.map((room) => (
          <RoomFurniture
            key={`furn-${room.id}`}
            room={room}
            plotW={plot.w}
            plotD={plot.d}
            baseY={baseY}
            visibleF={Math.max(hideRoofForCutaway ? interiorF : 0, selectedRoomId === room.id ? 0.9 : 0.45 * fittingsF)}
            nightMode={nightMode}
          />
        ))}

      {/* Floor Slab / Pergola / Roof Parapet */}
      {showRoof && (
        <group position={[0, (1 - slabF) * 4.0 + roofLift * 4.5, 0]}>
          {floor.rooms.map((room) => {
            const [cx, cz] = toWorld(room.x + room.w / 2, room.y + room.d / 2, plot.w, plot.d);
            if (room.type === "sitout" && isTopFloor) {
              const slatCount = Math.max(3, Math.floor(room.d / 1.7));
              return (
                <group key={`roof-${room.id}`} position={[cx, baseY + wallH + 0.34, cz]}>
                  <mesh position={[0, 0, -room.d / 2 + 0.3]} castShadow>
                    <boxGeometry args={[room.w + 0.4, 0.68, 0.65]} />
                    <meshStandardMaterial color={paintF > 0.1 ? palette.trimHex : "#9E9990"} roughness={0.7} />
                  </mesh>
                  <mesh position={[room.w / 2 - 0.3, 0, 0]} castShadow>
                    <boxGeometry args={[0.65, 0.68, room.d + 0.4]} />
                    <meshStandardMaterial color={paintF > 0.1 ? palette.trimHex : "#9E9990"} roughness={0.7} />
                  </mesh>
                  {Array.from({ length: slatCount }).map((_, si) => (
                    <mesh
                      key={si}
                      position={[
                        0,
                        0.06,
                        -room.d / 2 + 0.9 + si * ((room.d - 1.8) / Math.max(1, slatCount - 1)),
                      ]}
                      castShadow
                    >
                      <boxGeometry args={[Math.max(1, room.w - 0.6), 0.3, 0.3]} />
                      <meshStandardMaterial color={paintF > 0.1 ? "#7B4F33" : "#9E9990"} roughness={0.62} />
                    </mesh>
                  ))}
                </group>
              );
            }

            return (
              <mesh
                key={`slab-${room.id}`}
                position={[cx, baseY + wallH + SLAB_THICK / 2, cz]}
                castShadow={roofOpacity > 0.5}
                receiveShadow
              >
                <boxGeometry args={[room.w + 0.85, SLAB_THICK, room.d + 0.85]} />
                <meshStandardMaterial
                  color={paintF > 0.15 ? palette.plasterHex : "#A9A49C"}
                  roughness={0.8}
                  transparent={roofOpacity < 0.98}
                  opacity={roofOpacity}
                />
              </mesh>
            );
          })}

          {/* Exterior terracotta accent coping band on top floor parapet */}
          {isTopFloor &&
            (() => {
              const [bcx, bcz] = toWorld(enclosedBounds.cx, enclosedBounds.cy, plot.w, plot.d);
              const bw = enclosedBounds.width + 0.9;
              const bd = enclosedBounds.depth + 0.9;
              const topY = baseY + wallH + SLAB_THICK + 0.95;
              return (
                <group position={[bcx, topY, bcz]}>
                  <mesh position={[0, 0, bd / 2 - 0.22]} castShadow>
                    <boxGeometry args={[bw, 1.9, 0.44]} />
                    <meshStandardMaterial color={paintF > 0.15 ? palette.plasterHex : "#A39E96"} transparent={roofOpacity < 0.98} opacity={roofOpacity} />
                  </mesh>
                  <mesh position={[0, 0, -bd / 2 + 0.22]} castShadow>
                    <boxGeometry args={[bw, 1.9, 0.44]} />
                    <meshStandardMaterial color={paintF > 0.15 ? palette.plasterHex : "#A39E96"} transparent={roofOpacity < 0.98} opacity={roofOpacity} />
                  </mesh>
                  <mesh position={[bw / 2 - 0.22, 0, 0]} castShadow>
                    <boxGeometry args={[0.44, 1.9, bd]} />
                    <meshStandardMaterial color={paintF > 0.15 ? palette.plasterHex : "#A39E96"} transparent={roofOpacity < 0.98} opacity={roofOpacity} />
                  </mesh>
                  <mesh position={[-bw / 2 + 0.22, 0, 0]} castShadow>
                    <boxGeometry args={[0.44, 1.9, bd]} />
                    <meshStandardMaterial color={paintF > 0.15 ? palette.plasterHex : "#A39E96"} transparent={roofOpacity < 0.98} opacity={roofOpacity} />
                  </mesh>
                  <mesh position={[bw / 2 + 0.06, 0.72, 0]} castShadow>
                    <boxGeometry args={[0.26, 0.48, bd + 0.2]} />
                    <meshStandardMaterial color={paintF > 0.15 ? palette.accentHex : "#8A847C"} transparent={roofOpacity < 0.98} opacity={roofOpacity} />
                  </mesh>
                </group>
              );
            })()}

          {/* Staircase Mumty + Water Tank on top floor */}
          {isTopFloor &&
            stairRoom &&
            roofLift < 0.4 &&
            (() => {
              const [sx, sz] = toWorld(
                stairRoom.x + stairRoom.w / 2,
                stairRoom.y + stairRoom.d / 2,
                plot.w,
                plot.d
              );
              const mw = Math.max(4, stairRoom.w);
              const md = Math.max(4, stairRoom.d);
              return (
                <group position={[sx, baseY + wallH + SLAB_THICK, sz]}>
                  <mesh position={[0, 3.6, 0]} castShadow receiveShadow>
                    <boxGeometry args={[mw, 7.2, md]} />
                    <meshStandardMaterial color={paintF > 0.15 ? palette.plasterHex : "#A7A29A"} roughness={0.82} />
                  </mesh>
                  <mesh position={[0, 7.45, 0]} castShadow>
                    <boxGeometry args={[mw + 0.9, 0.5, md + 0.9]} />
                    <meshStandardMaterial color={paintF > 0.15 ? palette.accentHex : "#8A847C"} roughness={0.72} />
                  </mesh>
                  <mesh position={[0, 9.1, 0]} castShadow>
                    <cylinderGeometry args={[1.5, 1.5, 2.8, 16]} />
                    <meshStandardMaterial color="#2E3236" roughness={0.55} />
                  </mesh>
                </group>
              );
            })()}
        </group>
      )}
    </group>
  );
}

function BuildStoryRig({
  scene,
  progress,
  nightMode,
  selectedRoomId,
  maxVisibleFloor,
}: {
  scene: SceneJSON;
  progress: number;
  nightMode: boolean;
  selectedRoomId?: string | null;
  maxVisibleFloor: number | null;
}) {
  const { plot } = scene;
  const palette = getPalette(scene.style.frontColour);
  const gf = scene.floors[0];
  const blueprintF = reveal(progress, 0.35, 1.15);
  const plinthF = reveal(progress, 1.4, 2.25);
  const wallsF = reveal(progress, 3.35, 4.35);
  const paintF = reveal(progress, 5.4, 6.25);
  const fittingsF = reveal(progress, 6.3, 7.25);

  const visibleFloors = useMemo(() => {
    if (maxVisibleFloor === null) return scene.floors;
    return scene.floors.filter((_, idx) => idx <= maxVisibleFloor);
  }, [scene.floors, maxVisibleFloor]);

  // Compute cumulative baseY for each floor cleanly
  const floorBaseYs = useMemo(() => {
    const out: number[] = [];
    let y = PLINTH_H;
    for (let i = 0; i < scene.floors.length; i++) {
      out.push(y);
      y += scene.floors[i].heightFt + SLAB_THICK;
    }
    return out;
  }, [scene.floors]);

  const plotBorderPts: [number, number, number][] = useMemo(
    () => [
      [-plot.w / 2, 0.08, plot.d / 2],
      [plot.w / 2, 0.08, plot.d / 2],
      [plot.w / 2, 0.08, -plot.d / 2],
      [-plot.w / 2, 0.08, -plot.d / 2],
      [-plot.w / 2, 0.08, plot.d / 2],
    ],
    [plot.w, plot.d]
  );

  const treeSpots: [number, number, number][] = useMemo(() => {
    if (plot.facing === "E") {
      return [
        [toWorld(plot.w - 2.6, 5.5, plot.w, plot.d)[0], 0, toWorld(plot.w - 2.6, 5.5, plot.w, plot.d)[1]],
        [toWorld(plot.w - 2.6, plot.d - 4.5, plot.w, plot.d)[0], 0, toWorld(plot.w - 2.6, plot.d - 4.5, plot.w, plot.d)[1]],
      ];
    }
    if (plot.facing === "N") {
      return [
        [toWorld(4.2, plot.d - 2.8, plot.w, plot.d)[0], 0, toWorld(4.2, plot.d - 2.8, plot.w, plot.d)[1]],
        [toWorld(plot.w - 4.2, plot.d - 2.8, plot.w, plot.d)[0], 0, toWorld(plot.w - 4.2, plot.d - 2.8, plot.w, plot.d)[1]],
      ];
    }
    return [
      [toWorld(2.8, 4.5, plot.w, plot.d)[0], 0, toWorld(2.8, 4.5, plot.w, plot.d)[1]],
      [toWorld(plot.w - 2.8, plot.d - 4.5, plot.w, plot.d)[0], 0, toWorld(plot.w - 2.8, plot.d - 4.5, plot.w, plot.d)[1]],
    ];
  }, [plot.facing, plot.w, plot.d]);

  const gfBounds = useMemo(() => getFootprintBounds(scene, true, 0), [scene]);
  const isSingleFloorCutaway = visibleFloors.length === 1 && progress > 7.15;

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
        <planeGeometry args={[280, 280]} />
        <meshStandardMaterial color={nightMode ? "#131A24" : "#E8EDF1"} roughness={0.95} />
      </mesh>

      <RoadAndCompound
        plotW={plot.w}
        plotD={plot.d}
        facing={plot.facing}
        plasterHex={palette.plasterHex}
        accentHex={palette.accentHex}
        trimHex={palette.trimHex}
        paintF={paintF}
        fittingsF={fittingsF}
        nightMode={nightMode}
      />

      {/* Plot lawn */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <planeGeometry args={[plot.w, plot.d]} />
        <meshStandardMaterial
          color={nightMode ? "#1B2E26" : paintF > 0.2 ? "#C2D3C5" : "#CFD7DE"}
          roughness={0.94}
        />
      </mesh>
      <Line
        points={plotBorderPts}
        color={nightMode ? "#CBD5E1" : "#0F172A"}
        lineWidth={1.8}
        dashed
        dashSize={1.2}
        gapSize={0.8}
      />

      {/* Blueprint lines */}
      {blueprintF > 0.01 && (
        <group position={[0, 0.14, 0]}>
          {gf.rooms.map((room) => {
            const [x0, z0] = toWorld(room.x, room.y, plot.w, plot.d);
            const [x1, z1] = toWorld(room.x + room.w, room.y + room.d, plot.w, plot.d);
            const isSelected = selectedRoomId === room.id;
            const pts: [number, number, number][] = [
              [x0, 0, z0],
              [x1, 0, z0],
              [x1, 0, z1],
              [x0, 0, z1],
              [x0, 0, z0],
            ];
            return (
              <group key={room.id}>
                <Line
                  points={pts}
                  color={isSelected ? "#0F766E" : nightMode ? "#5EEAD4" : "#0F3A5C"}
                  lineWidth={isSelected ? 3.2 : 1.9}
                  transparent
                  opacity={blueprintF * (wallsF > 0.9 ? 0.22 : 0.95)}
                />
                {isSelected && (
                  <mesh
                    rotation={[-Math.PI / 2, 0, 0]}
                    position={[(x0 + x1) / 2, PLINTH_H * plinthF + 0.16, (z0 + z1) / 2]}
                  >
                    <planeGeometry args={[Math.max(0.5, room.w - 0.35), Math.max(0.5, room.d - 0.35)]} />
                    <meshBasicMaterial color="#0F766E" transparent opacity={0.24} />
                  </mesh>
                )}
              </group>
            );
          })}
        </group>
      )}

      {/* Ground plinth slab */}
      {plinthF > 0.01 &&
        gf.rooms.map((room) => {
          const [cx, cz] = toWorld(room.x + room.w / 2, room.y + room.d / 2, plot.w, plot.d);
          const isOpen = isOpenRoomType(room.type);
          return (
            <group key={`plinth-${room.id}`}>
              <mesh position={[cx, (PLINTH_H * plinthF) / 2, cz]} castShadow receiveShadow>
                <boxGeometry args={[room.w + 0.45, PLINTH_H * plinthF, room.d + 0.45]} />
                <meshStandardMaterial color={paintF > 0.1 ? "#77726B" : "#9E978E"} roughness={0.9} />
              </mesh>
              <mesh position={[cx, PLINTH_H * plinthF + 0.05, cz]} receiveShadow>
                <boxGeometry args={[room.w + 0.2, 0.12, room.d + 0.2]} />
                <meshStandardMaterial color={isOpen ? "#CCC3B5" : "#E5DDD0"} roughness={0.82} />
              </mesh>
            </group>
          );
        })}

      {/* All visible floors stacked accurately */}
      {visibleFloors.map((fl, idx) => (
        <FloorStructure
          key={`floor-${fl.level}`}
          scene={scene}
          floorIndex={idx}
          baseY={floorBaseYs[idx]}
          progress={progress}
          nightMode={nightMode}
          selectedRoomId={selectedRoomId}
          hideRoofForCutaway={
            (isSingleFloorCutaway && idx === 0) ||
            (maxVisibleFloor !== null && idx === maxVisibleFloor && progress > 7.2)
          }
        />
      ))}

      {/* Warm Dusk / Interior light */}
      {nightMode && (
        <pointLight
          position={[
            toWorld(plot.facing === "W" ? gfBounds.minX - 2 : gfBounds.maxX + 2, gfBounds.cy, plot.w, plot.d)[0],
            PLINTH_H + 6.5,
            toWorld(gfBounds.cx, plot.facing === "N" ? gfBounds.maxY + 2 : gfBounds.minY - 2, plot.w, plot.d)[1],
          ]}
          color="#FFB866"
          intensity={26}
          distance={30}
          decay={2}
        />
      )}

      {/* Courtyard trees */}
      {treeSpots.map((pos, ti) => (
        <LowPolyTree key={`tree-${ti}`} position={pos} scale={ti === 0 ? 0.95 : 0.72} visibleFactor={fittingsF} />
      ))}
    </group>
  );
}

class CanvasErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function detectWebGL(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const canvas = document.createElement("canvas");
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

function SnapshotBridge({
  onRegisterCapture,
}: {
  onRegisterCapture?: (fn: (() => string | null) | null) => void;
}) {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    if (!onRegisterCapture) return;
    const capture = (): string | null => {
      try {
        gl.render(scene, camera);
        const src = gl.domElement;
        if (!src || src.width === 0 || src.height === 0) return null;
        // Downscale thumbnail cleanly to max 640px wide so chat history stays lightweight
        const maxW = 640;
        const scale = Math.min(1, maxW / src.width);
        const out = document.createElement("canvas");
        out.width = Math.max(1, Math.round(src.width * scale));
        out.height = Math.max(1, Math.round(src.height * scale));
        const ctx = out.getContext("2d");
        if (!ctx) return src.toDataURL("image/jpeg", 0.78);
        ctx.drawImage(src, 0, 0, out.width, out.height);
        return out.toDataURL("image/jpeg", 0.8);
      } catch {
        return null;
      }
    };
    onRegisterCapture(capture);
    return () => onRegisterCapture(null);
  }, [gl, scene, camera, onRegisterCapture]);

  return null;
}

export function HouseScene3D({
  scene,
  progress,
  nightMode,
  cameraResetKey = 0,
  selectedRoomId = null,
  enableZoom = false,
  maxVisibleFloor = null,
  onRegisterCapture,
}: HouseScene3DProps) {
  const [webglReady] = useState<boolean>(() => detectWebGL());

  const fallbackPoster = (
    <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-[var(--paper-muted)] text-center">
      <div className="w-full max-w-[300px] shadow-md rounded-lg overflow-hidden border border-[var(--line)]">
        <FloorPlan2D scene={scene} variant="blueprint" selectedRoomId={selectedRoomId} />
      </div>
      <p className="mt-4 text-xs font-mono uppercase tracking-wider text-[var(--ink-muted)]">
        2D Blueprint fallback · WebGL unavailable on this device
      </p>
    </div>
  );

  if (!webglReady) return fallbackPoster;

  const skyHex = nightMode ? "#0D1520" : "#DCE4EC";
  const fogHex = nightMode ? "#0D1520" : "#DCE4EC";

  return (
    <CanvasErrorBoundary fallback={fallbackPoster}>
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ fov: 36, near: 0.5, far: 380, position: [38, 34, -34] }}
        gl={{ antialias: true, powerPreference: "default", preserveDrawingBuffer: true }}
        className="w-full h-full touch-pan-y"
        role="img"
        aria-label={`Interactive 3D model of a ${scene.plot.w} by ${scene.plot.d} foot ${scene.floors.length}-floor ${scene.plot.facing}-facing house`}
      >
        <color attach="background" args={[skyHex]} />
        <fog attach="fog" args={[fogHex, 72, 200]} />

        <hemisphereLight
          args={
            nightMode ? ["#4C688C", "#131922", 0.55] : ["#FFFFFF", "#C6D0DA", 0.9]
          }
        />
        <directionalLight
          position={nightMode ? [-22, 32, -20] : [36, 48, -28]}
          intensity={nightMode ? 0.58 : 2.15}
          color={nightMode ? "#9AB8DC" : "#FFF3DE"}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-left={-45}
          shadow-camera-right={45}
          shadow-camera-top={45}
          shadow-camera-bottom={-45}
          shadow-camera-near={5}
          shadow-camera-far={170}
          shadow-bias={-0.0005}
        />
        <directionalLight
          position={[-24, 18, 28]}
          intensity={nightMode ? 0.25 : 0.45}
          color={nightMode ? "#617FA6" : "#DCE7F2"}
        />

        <StageCameraRig
          progress={progress}
          cameraResetKey={cameraResetKey}
          scene={scene}
          enableZoom={enableZoom}
        />
        <BuildStoryRig
          scene={scene}
          progress={progress}
          nightMode={nightMode}
          selectedRoomId={selectedRoomId}
          maxVisibleFloor={maxVisibleFloor}
        />
        <SnapshotBridge onRegisterCapture={onRegisterCapture} />
      </Canvas>
    </CanvasErrorBoundary>
  );
}

export default HouseScene3D;
