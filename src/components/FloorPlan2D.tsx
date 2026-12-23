"use client";

import React, { useMemo, useRef, useState } from "react";
import { ROOM_FILL, getPalette, type RoomJSON, type SceneJSON } from "@/lib/scene";

export type ResizeHandle = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

interface FloorPlan2DProps {
  scene: SceneJSON;
  floorIndex?: number;
  selectedRoomId?: string | null;
  onSelectRoom?: (room: RoomJSON) => void;
  onMoveRoom?: (roomId: string, x: number, y: number, commit: boolean) => void;
  onResizeRoom?: (
    roomId: string,
    rect: { x: number; y: number; w: number; d: number },
    commit: boolean
  ) => void;
  onMoveOpening?: (
    roomId: string,
    kind: "doors" | "windows",
    openingIdx: number,
    pos: number,
    commit: boolean
  ) => void;
  svgRefExternal?: React.RefObject<SVGSVGElement | null>;
  variant?: "paper" | "blueprint";
  showGrid?: boolean;
  className?: string;
}

function snapHalf(v: number): number {
  return Math.round(v * 2) / 2;
}

/** Formats feet as crisp architectural feet-inches (e.g., 10.5 -> 10'-6"). */
export function formatFtIn(ftVal: number): string {
  const totalInches = Math.round(ftVal * 12);
  const feet = Math.floor(totalInches / 12);
  const inches = Math.abs(totalInches % 12);
  return `${feet}'-${inches}"`;
}

type DragState =
  | {
      mode: "move";
      roomId: string;
      startClientX: number;
      startClientY: number;
      origX: number;
      origY: number;
      w: number;
      d: number;
      moved: boolean;
    }
  | {
      mode: "resize";
      roomId: string;
      handle: ResizeHandle;
      startClientX: number;
      startClientY: number;
      origX: number;
      origY: number;
      origW: number;
      origD: number;
      moved: boolean;
    }
  | {
      mode: "opening";
      roomId: string;
      kind: "doors" | "windows";
      idx: number;
      wall: "N" | "S" | "E" | "W";
      wallLen: number;
      opW: number;
      origPos: number;
      startClientX: number;
      startClientY: number;
      moved: boolean;
    };

export function FloorPlan2D({
  scene,
  floorIndex = 0,
  selectedRoomId = null,
  onSelectRoom,
  onMoveRoom,
  onResizeRoom,
  onMoveOpening,
  svgRefExternal,
  variant = "paper",
  showGrid = false,
  className = "",
}: FloorPlan2DProps) {
  const { plot } = scene;
  const floor = scene.floors[Math.min(floorIndex, scene.floors.length - 1)] ?? scene.floors[0];
  const palette = getPalette(scene.style.frontColour);
  const internalRef = useRef<SVGSVGElement | null>(null);
  const svgRef = svgRefExternal ?? internalRef;
  const dragRef = useRef<DragState | null>(null);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);

  const isBlueprint = variant === "blueprint";
  const pad = 6.5;
  const scale = 12;

  const vbW = (plot.w + pad * 2) * scale;
  const vbH = (plot.d + pad * 2) * scale;

  const tx = (xFt: number) => (xFt + pad) * scale;
  const ty = (yFt: number) => (plot.d - yFt + pad) * scale;

  const strokePrimary = isBlueprint ? "#CBD5E1" : "#0F172A";
  const strokeMuted = isBlueprint ? "rgba(148,163,184,0.34)" : "rgba(15,23,42,0.28)";
  const bg = isBlueprint ? "#0B1320" : "#FFFFFF";
  const plotFill = isBlueprint ? "rgba(15,23,42,0.55)" : "#F8FAFC";
  const textPrimary = isBlueprint ? "#F1F5F9" : "#0F172A";
  const textMuted = isBlueprint ? "rgba(148,163,184,0.82)" : "#475569";
  const accent = isBlueprint ? "#2DD4BF" : "#0F766E";

  // Detect rooms with overlaps or out-of-bounds so they visibly highlight red
  const errorRoomIds = useMemo(() => {
    const set = new Set<string>();
    const rooms = floor.rooms;
    for (let i = 0; i < rooms.length; i++) {
      const a = rooms[i];
      if (a.x < 0 || a.y < 0 || a.x + a.w > plot.w + 0.01 || a.y + a.d > plot.d + 0.01) {
        set.add(a.id);
      }
      for (let j = i + 1; j < rooms.length; j++) {
        const b = rooms[j];
        const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const oy = Math.min(a.y + a.d, b.y + b.d) - Math.max(a.y, b.y);
        if (ox > 0.05 && oy > 0.05) {
          set.add(a.id);
          set.add(b.id);
        }
      }
    }
    return set;
  }, [floor.rooms, plot.w, plot.d]);

  const selectedRoom = selectedRoomId
    ? floor.rooms.find((r) => r.id === selectedRoomId) ?? null
    : null;

  const pxPerFt = () => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 1, y: 1 };
    return {
      x: rect.width / (plot.w + pad * 2),
      y: rect.height / (plot.d + pad * 2),
    };
  };

  const handleRoomDown = (e: React.PointerEvent<SVGGElement>, room: RoomJSON) => {
    onSelectRoom?.(room);
    if (!onMoveRoom) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      mode: "move",
      roomId: room.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: room.x,
      origY: room.y,
      w: room.w,
      d: room.d,
      moved: false,
    };
    setActiveDragId(room.id);
  };

  const handleResizeDown = React.useCallback(
    (
      e: React.PointerEvent<SVGRectElement>,
      room: RoomJSON,
      handle: ResizeHandle
    ) => {
      if (!onResizeRoom) return;
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = {
        mode: "resize",
        roomId: room.id,
        handle,
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: room.x,
        origY: room.y,
        origW: room.w,
        origD: room.d,
        moved: false,
      };
      setActiveDragId(room.id);
    },
    [onResizeRoom]
  );

  const handleOpeningDown = (
    e: React.PointerEvent<SVGGElement>,
    room: RoomJSON,
    kind: "doors" | "windows",
    idx: number,
    wall: "N" | "S" | "E" | "W",
    origPos: number,
    opW: number
  ) => {
    if (!onMoveOpening) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      mode: "opening",
      roomId: room.id,
      kind,
      idx,
      wall,
      wallLen: wall === "N" || wall === "S" ? room.w : room.d,
      opW,
      origPos,
      startClientX: e.clientX,
      startClientY: e.clientY,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const scalePx = pxPerFt();
    const dxFt = (e.clientX - drag.startClientX) / scalePx.x;
    const dyFt = -(e.clientY - drag.startClientY) / scalePx.y;

    if (drag.mode === "move" && onMoveRoom) {
      if (Math.hypot(dxFt, dyFt) > 0.2) drag.moved = true;
      if (!drag.moved) return;
      const nx = Math.max(0, Math.min(plot.w - drag.w, snapHalf(drag.origX + dxFt)));
      const ny = Math.max(0, Math.min(plot.d - drag.d, snapHalf(drag.origY + dyFt)));
      onMoveRoom(drag.roomId, nx, ny, false);
      return;
    }

    if (drag.mode === "resize" && onResizeRoom) {
      if (Math.hypot(dxFt, dyFt) > 0.15) drag.moved = true;
      if (!drag.moved) return;
      const minSize = 3;
      let x = drag.origX;
      let y = drag.origY;
      let w = drag.origW;
      let d = drag.origD;
      const h = drag.handle;

      if (h.includes("e")) {
        w = Math.max(minSize, Math.min(plot.w - x, snapHalf(drag.origW + dxFt)));
      }
      if (h.includes("w")) {
        const right = drag.origX + drag.origW;
        const nextX = Math.max(0, Math.min(right - minSize, snapHalf(drag.origX + dxFt)));
        x = nextX;
        w = snapHalf(right - nextX);
      }
      if (h.includes("n")) {
        d = Math.max(minSize, Math.min(plot.d - y, snapHalf(drag.origD + dyFt)));
      }
      if (h.includes("s")) {
        const top = drag.origY + drag.origD;
        const nextY = Math.max(0, Math.min(top - minSize, snapHalf(drag.origY + dyFt)));
        y = nextY;
        d = snapHalf(top - nextY);
      }
      onResizeRoom(drag.roomId, { x, y, w, d }, false);
      return;
    }

    if (drag.mode === "opening" && onMoveOpening) {
      const delta = drag.wall === "N" || drag.wall === "S" ? dxFt : dyFt;
      if (Math.abs(delta) > 0.15) drag.moved = true;
      if (!drag.moved) return;
      const maxPos = Math.max(0.2, drag.wallLen - drag.opW - 0.2);
      const nextPos = Math.max(0.2, Math.min(maxPos, snapHalf(drag.origPos + delta)));
      onMoveOpening(drag.roomId, drag.kind, drag.idx, nextPos, false);
    }
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.moved) {
      if (drag.mode === "move" && onMoveRoom) {
        const room = floor.rooms.find((r) => r.id === drag.roomId);
        if (room) onMoveRoom(drag.roomId, room.x, room.y, true);
      } else if (drag.mode === "resize" && onResizeRoom) {
        const room = floor.rooms.find((r) => r.id === drag.roomId);
        if (room) onResizeRoom(drag.roomId, { x: room.x, y: room.y, w: room.w, d: room.d }, true);
      } else if (drag.mode === "opening" && onMoveOpening) {
        const room = floor.rooms.find((r) => r.id === drag.roomId);
        const op = room?.[drag.kind][drag.idx];
        if (op) onMoveOpening(drag.roomId, drag.kind, drag.idx, op.pos, true);
      }
    }
    dragRef.current = null;
    setActiveDragId(null);
  };

  const roadLabel = `${plot.facing === "E" ? "EAST" : plot.facing === "W" ? "WEST" : plot.facing === "N" ? "NORTH" : "SOUTH"} ROAD`;
  const editable = Boolean(onMoveRoom || onResizeRoom || onMoveOpening);

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${vbW} ${vbH}`}
      className={`w-full h-auto block select-none ${editable ? "touch-none" : ""} ${className}`}
      role="img"
      aria-label={`2D floor plan for ${plot.w} by ${plot.d} foot ${plot.facing}-facing plot`}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <defs>
        <pattern
          id={`hatch-${variant}`}
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="8"
            stroke={isBlueprint ? "rgba(255,255,255,0.06)" : "rgba(30,33,36,0.045)"}
            strokeWidth="1"
          />
        </pattern>
      </defs>

      <rect x="0" y="0" width={vbW} height={vbH} fill={bg} rx={isBlueprint ? 8 : 4} />

      {/* Dynamic road strip */}
      {plot.facing === "E" && (
        <g>
          <rect x={tx(plot.w)} y={ty(plot.d)} width={4.2 * scale} height={plot.d * scale} fill={isBlueprint ? "rgba(255,255,255,0.05)" : "#E2E8F0"} />
          <text x={tx(plot.w + 2.2)} y={ty(plot.d / 2)} fill={textMuted} fontSize="10.5" fontFamily="monospace" letterSpacing="2" textAnchor="middle" transform={`rotate(-90 ${tx(plot.w + 2.2)} ${ty(plot.d / 2)})`}>{roadLabel}</text>
        </g>
      )}
      {plot.facing === "W" && (
        <g>
          <rect x={tx(-4.2)} y={ty(plot.d)} width={4.2 * scale} height={plot.d * scale} fill={isBlueprint ? "rgba(255,255,255,0.05)" : "#E2E8F0"} />
          <text x={tx(-2.2)} y={ty(plot.d / 2)} fill={textMuted} fontSize="10.5" fontFamily="monospace" letterSpacing="2" textAnchor="middle" transform={`rotate(-90 ${tx(-2.2)} ${ty(plot.d / 2)})`}>{roadLabel}</text>
        </g>
      )}
      {plot.facing === "N" && (
        <g>
          <rect x={tx(0)} y={ty(plot.d + 4.2)} width={plot.w * scale} height={4.2 * scale} fill={isBlueprint ? "rgba(255,255,255,0.05)" : "#E2E8F0"} />
          <text x={tx(plot.w / 2)} y={ty(plot.d + 1.8)} fill={textMuted} fontSize="10.5" fontFamily="monospace" letterSpacing="2" textAnchor="middle">{roadLabel}</text>
        </g>
      )}
      {plot.facing === "S" && (
        <g>
          <rect x={tx(0)} y={ty(0)} width={plot.w * scale} height={4.2 * scale} fill={isBlueprint ? "rgba(255,255,255,0.05)" : "#E2E8F0"} />
          <text x={tx(plot.w / 2)} y={ty(-2.4)} fill={textMuted} fontSize="10.5" fontFamily="monospace" letterSpacing="2" textAnchor="middle">{roadLabel}</text>
        </g>
      )}

      {/* Plot boundary */}
      <rect x={tx(0)} y={ty(plot.d)} width={plot.w * scale} height={plot.d * scale} fill={plotFill} stroke={strokePrimary} strokeWidth="2" strokeDasharray="6 4" />
      <rect x={tx(0)} y={ty(plot.d)} width={plot.w * scale} height={plot.d * scale} fill={`url(#hatch-${variant})`} pointerEvents="none" />

      {/* 2 ft snap grid */}
      {showGrid && (
        <g pointerEvents="none" opacity={0.45}>
          {Array.from({ length: Math.floor(plot.w / 2) + 1 }).map((_, i) => (
            <line key={`gx-${i}`} x1={tx(i * 2)} x2={tx(i * 2)} y1={ty(0)} y2={ty(plot.d)} stroke={strokeMuted} strokeWidth={i % 5 === 0 ? "0.9" : "0.45"} />
          ))}
          {Array.from({ length: Math.floor(plot.d / 2) + 1 }).map((_, i) => (
            <line key={`gy-${i}`} x1={tx(0)} x2={tx(plot.w)} y1={ty(i * 2)} y2={ty(i * 2)} stroke={strokeMuted} strokeWidth={i % 5 === 0 ? "0.9" : "0.45"} />
          ))}
        </g>
      )}

      {/* Rooms */}
      {floor.rooms.map((room) => {
        const isSelected = selectedRoomId === room.id;
        const hasError = errorRoomIds.has(room.id);
        const rx = tx(room.x);
        const ry = ty(room.y + room.d);
        const rw = room.w * scale;
        const rd = room.d * scale;
        const fill = isBlueprint
          ? hasError
            ? "rgba(239,68,68,0.26)"
            : isSelected
              ? "rgba(45,212,191,0.2)"
              : "rgba(30,41,59,0.52)"
          : hasError
            ? "rgba(220,38,38,0.14)"
            : isSelected ? palette.plasterHex : ROOM_FILL[room.type];

        return (
          <g
            key={room.id}
            data-room-id={room.id}
            onPointerDown={(e) => handleRoomDown(e, room)}
            style={{ cursor: onMoveRoom ? (activeDragId === room.id ? "grabbing" : "grab") : onSelectRoom ? "pointer" : "default" }}
            role={onSelectRoom ? "button" : undefined}
            tabIndex={onSelectRoom ? 0 : undefined}
            aria-label={`${room.label}, ${formatFtIn(room.w)} by ${formatFtIn(room.d)}`}
            onKeyDown={(e) => {
              if (onSelectRoom && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                onSelectRoom(room);
              }
            }}
          >
            <rect
              x={rx}
              y={ry}
              width={rw}
              height={rd}
              fill={fill}
              stroke={hasError ? "#DC2626" : isSelected ? accent : strokePrimary}
              strokeWidth={hasError || isSelected ? 3.5 : room.type === "sitout" || room.type === "balcony" ? 1.6 : 3}
              strokeDasharray={room.type === "sitout" || room.type === "balcony" ? "5 4" : undefined}
            />

            {room.type === "stair" &&
              Array.from({ length: 7 }).map((_, i) => (
                <line key={i} x1={rx + 4} x2={rx + rw - 4} y1={ry + ((i + 1) * rd) / 8} y2={ry + ((i + 1) * rd) / 8} stroke={strokeMuted} strokeWidth="1.2" pointerEvents="none" />
              ))}

            {/* Draggable Windows */}
            {room.windows.map((win, wi) => {
              const isHoriz = win.wall === "N" || win.wall === "S";
              if (isHoriz) {
                const wy = win.wall === "N" ? ry : ry + rd;
                const wx0 = tx(room.x + win.pos);
                const wx1 = tx(room.x + win.pos + win.w);
                return (
                  <g
                    key={`w-${wi}`}
                    style={{ cursor: onMoveOpening ? "ew-resize" : "default" }}
                    onPointerDown={(e) => handleOpeningDown(e, room, "windows", wi, win.wall, win.pos, win.w)}
                  >
                    <line x1={wx0} y1={wy} x2={wx1} y2={wy} stroke={bg} strokeWidth="7" />
                    <line x1={wx0} y1={wy - 1.5} x2={wx1} y2={wy - 1.5} stroke={accent} strokeWidth="1.8" />
                    <line x1={wx0} y1={wy + 1.5} x2={wx1} y2={wy + 1.5} stroke={accent} strokeWidth="1.8" />
                  </g>
                );
              }
              const wx = win.wall === "W" ? rx : rx + rw;
              const wy0 = ty(room.y + win.pos);
              const wy1 = ty(room.y + win.pos + win.w);
              return (
                <g
                  key={`w-${wi}`}
                  style={{ cursor: onMoveOpening ? "ns-resize" : "default" }}
                  onPointerDown={(e) => handleOpeningDown(e, room, "windows", wi, win.wall, win.pos, win.w)}
                >
                  <line x1={wx} y1={wy0} x2={wx} y2={wy1} stroke={bg} strokeWidth="7" />
                  <line x1={wx - 1.5} y1={wy0} x2={wx - 1.5} y2={wy1} stroke={accent} strokeWidth="1.8" />
                  <line x1={wx + 1.5} y1={wy0} x2={wx + 1.5} y2={wy1} stroke={accent} strokeWidth="1.8" />
                </g>
              );
            })}

            {/* Draggable Doors + swing arcs */}
            {room.doors.map((door, di) => {
              const ds = door.w * scale;
              if (door.wall === "N" || door.wall === "S") {
                const dy = door.wall === "N" ? ry : ry + rd;
                const dx0 = tx(room.x + door.pos);
                const dir = door.wall === "N" ? 1 : -1;
                return (
                  <g
                    key={`d-${di}`}
                    style={{ cursor: onMoveOpening ? "ew-resize" : "default" }}
                    onPointerDown={(e) => handleOpeningDown(e, room, "doors", di, door.wall, door.pos, door.w)}
                  >
                    <line x1={dx0} y1={dy} x2={dx0 + ds} y2={dy} stroke={fill} strokeWidth="8" />
                    <line x1={dx0} y1={dy} x2={dx0} y2={dy + dir * ds * 0.7} stroke={accent} strokeWidth="1.8" />
                    <path d={`M ${dx0 + ds * 0.7} ${dy} A ${ds * 0.7} ${ds * 0.7} 0 0 ${dir === 1 ? 1 : 0} ${dx0} ${dy + dir * ds * 0.7}`} fill="none" stroke={strokeMuted} strokeWidth="1" strokeDasharray="2 2" />
                  </g>
                );
              }
              const dx = door.wall === "W" ? rx : rx + rw;
              const dy0 = ty(room.y + door.pos);
              const dir = door.wall === "E" ? -1 : 1;
              return (
                <g
                  key={`d-${di}`}
                  style={{ cursor: onMoveOpening ? "ns-resize" : "default" }}
                  onPointerDown={(e) => handleOpeningDown(e, room, "doors", di, door.wall, door.pos, door.w)}
                >
                  <line x1={dx} y1={dy0} x2={dx} y2={dy0 - ds} stroke={fill} strokeWidth="8" />
                  <line x1={dx} y1={dy0} x2={dx + dir * ds * 0.7} y2={dy0} stroke={accent} strokeWidth="1.8" />
                  <path d={`M ${dx} ${dy0 - ds * 0.7} A ${ds * 0.7} ${ds * 0.7} 0 0 ${dir === 1 ? 1 : 0} ${dx + dir * ds * 0.7} ${dy0}`} fill="none" stroke={strokeMuted} strokeWidth="1" strokeDasharray="2 2" />
                </g>
              );
            })}

            {/* Room Name + ft-in dimensions + sq ft area */}
            <text x={rx + rw / 2} y={ry + rd / 2 - 9} fill={textPrimary} fontSize={room.w <= 6 ? "8.2" : "10"} fontWeight="600" fontFamily="sans-serif" textAnchor="middle" dominantBaseline="middle" pointerEvents="none">
              {room.label}
            </text>
            <text x={rx + rw / 2} y={ry + rd / 2 + 4} fill={textMuted} fontSize={room.w <= 6 ? "7.2" : "8.2"} fontFamily="monospace" textAnchor="middle" dominantBaseline="middle" pointerEvents="none">
              {formatFtIn(room.w)} × {formatFtIn(room.d)}
            </text>
            <text x={rx + rw / 2} y={ry + rd / 2 + 16} fill={hasError ? "#B91C1C" : accent} fontSize="7.4" fontWeight="600" fontFamily="monospace" textAnchor="middle" dominantBaseline="middle" pointerEvents="none">
              {Math.round(room.w * room.d)} sf
            </text>
          </g>
        );
      })}

      {/* 8-point drag-to-resize handles on selected room (Studio edit mode only) */}
      {onResizeRoom && selectedRoom && (
        <g
          onPointerDown={(e) => {
            const target = e.target as Element | null;
            const handleAttr = target?.getAttribute("data-resize-handle") as ResizeHandle | null;
            if (!handleAttr || !(target instanceof SVGRectElement)) return;
            handleResizeDown(
              e as unknown as React.PointerEvent<SVGRectElement>,
              selectedRoom,
              handleAttr
            );
          }}
        >
          {[
            { h: "nw" as ResizeHandle, cx: tx(selectedRoom.x), cy: ty(selectedRoom.y + selectedRoom.d), cursor: "nwse-resize" },
            { h: "n" as ResizeHandle, cx: tx(selectedRoom.x + selectedRoom.w / 2), cy: ty(selectedRoom.y + selectedRoom.d), cursor: "ns-resize" },
            { h: "ne" as ResizeHandle, cx: tx(selectedRoom.x + selectedRoom.w), cy: ty(selectedRoom.y + selectedRoom.d), cursor: "nesw-resize" },
            { h: "e" as ResizeHandle, cx: tx(selectedRoom.x + selectedRoom.w), cy: ty(selectedRoom.y + selectedRoom.d / 2), cursor: "ew-resize" },
            { h: "se" as ResizeHandle, cx: tx(selectedRoom.x + selectedRoom.w), cy: ty(selectedRoom.y), cursor: "nwse-resize" },
            { h: "s" as ResizeHandle, cx: tx(selectedRoom.x + selectedRoom.w / 2), cy: ty(selectedRoom.y), cursor: "ns-resize" },
            { h: "sw" as ResizeHandle, cx: tx(selectedRoom.x), cy: ty(selectedRoom.y), cursor: "nesw-resize" },
            { h: "w" as ResizeHandle, cx: tx(selectedRoom.x), cy: ty(selectedRoom.y + selectedRoom.d / 2), cursor: "ew-resize" },
          ].map((pt) => (
            <rect
              key={pt.h}
              data-resize-handle={pt.h}
              x={pt.cx - 4.5}
              y={pt.cy - 4.5}
              width={9}
              height={9}
              rx={2}
              fill="#FFFFFF"
              stroke={accent}
              strokeWidth="2"
              style={{ cursor: pt.cursor }}
            />
          ))}
        </g>
      )}

      {/* Outer Width Dimension (ft-in) */}
      <g pointerEvents="none">
        <line x1={tx(0)} y1={ty(plot.d + 2.5)} x2={tx(plot.w)} y2={ty(plot.d + 2.5)} stroke={strokeMuted} strokeWidth="1" />
        <line x1={tx(0)} y1={ty(plot.d + 3.2)} x2={tx(0)} y2={ty(plot.d + 1.8)} stroke={strokeMuted} strokeWidth="1" />
        <line x1={tx(plot.w)} y1={ty(plot.d + 3.2)} x2={tx(plot.w)} y2={ty(plot.d + 1.8)} stroke={strokeMuted} strokeWidth="1" />
        <text x={tx(plot.w / 2)} y={ty(plot.d + 3.4)} fill={textPrimary} fontSize="11" fontWeight="600" fontFamily="monospace" textAnchor="middle">
          {formatFtIn(plot.w)}
        </text>
      </g>

      {/* Outer Depth Dimension (ft-in) */}
      <g pointerEvents="none">
        <line x1={tx(-2.5)} y1={ty(0)} x2={tx(-2.5)} y2={ty(plot.d)} stroke={strokeMuted} strokeWidth="1" />
        <line x1={tx(-3.2)} y1={ty(0)} x2={tx(-1.8)} y2={ty(0)} stroke={strokeMuted} strokeWidth="1" />
        <line x1={tx(-3.2)} y1={ty(plot.d)} x2={tx(-1.8)} y2={ty(plot.d)} stroke={strokeMuted} strokeWidth="1" />
        <text x={tx(-3.6)} y={ty(plot.d / 2)} fill={textPrimary} fontSize="11" fontWeight="600" fontFamily="monospace" textAnchor="middle" transform={`rotate(-90 ${tx(-3.6)} ${ty(plot.d / 2)})`}>
          {formatFtIn(plot.d)}
        </text>
      </g>

      {/* Compass Rose */}
      <g transform={`translate(${tx(plot.w + 2.4)}, ${ty(plot.d + 1.2)})`} pointerEvents="none">
        <circle cx="0" cy="0" r="14" fill="none" stroke={strokeMuted} strokeWidth="1" />
        <polygon points="0,-10 4,2 0,-1 -4,2" fill={accent} />
        <text x="0" y="-17" fill={textPrimary} fontSize="9" fontWeight="700" fontFamily="monospace" textAnchor="middle">N</text>
      </g>
    </svg>
  );
}
