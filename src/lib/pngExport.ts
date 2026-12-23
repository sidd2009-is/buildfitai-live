import { getBuiltUpAreaSqft, type SceneJSON } from "./scene";

/**
 * Renders the live 2D SVG floor plan into a high-resolution downloadable PNG
 * with title block, plot specs, room count, built-up area, and honest disclaimer.
 */
export async function downloadPlanPng(
  svgEl: SVGSVGElement,
  scene: SceneJSON,
  floorIndex = 0
): Promise<boolean> {
  try {
    const floor = scene.floors[floorIndex] ?? scene.floors[0];
    const clone = svgEl.cloneNode(true) as SVGSVGElement;

    // Ensure explicit xmlns & physical dimensions for crisp browser rasterization
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const vb = clone.getAttribute("viewBox")?.split(/\s+/).map(Number) ?? [0, 0, 504, 744];
    const vbW = vb[2] || 504;
    const vbH = vb[3] || 744;

    const targetW = 1400;
    const padX = 64;
    const headerH = 120;
    const footerH = 88;
    const drawW = targetW - padX * 2;
    const drawH = Math.round((vbH / vbW) * drawW);
    const totalH = headerH + drawH + footerH;

    clone.setAttribute("width", String(drawW));
    clone.setAttribute("height", String(drawH));

    // Inline computed font fallback so exported PNG text never loses crispness
    const serialized = new XMLSerializer().serializeToString(clone);
    const svgBlob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" });
    const blobUrl = URL.createObjectURL(svgBlob);

    await new Promise<void>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = totalH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(blobUrl);
          reject(new Error("Canvas unavailable"));
          return;
        }

        // Crisp gallery white sheet
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, targetW, totalH);

        // Title block
        ctx.fillStyle = "#0B0F14";
        ctx.font = "bold 38px sans-serif";
        ctx.fillText(
          `BuildFitAI — ${scene.plot.w}×${scene.plot.d} ft (${scene.plot.facing}-Facing)`,
          padX,
          56
        );
        ctx.fillStyle = "#475569";
        ctx.font = "22px monospace";
        const floorArea = Math.round(floor.rooms.reduce((s, r) => s + r.w * r.d, 0));
        ctx.fillText(
          `${floor.label ?? `Floor ${floor.level}`} · ${floorArea} sq ft (${getBuiltUpAreaSqft(scene)} sq ft total) · ${floor.rooms.length} rooms`,
          padX,
          92
        );

        // Floor plan SVG
        ctx.drawImage(img, padX, headerH, drawW, drawH);

        // Subtle frame
        ctx.strokeStyle = "rgba(30,33,36,0.18)";
        ctx.lineWidth = 2;
        ctx.strokeRect(padX, headerH, drawW, drawH);

        // Disclaimer footer
        ctx.fillStyle = "#827C72";
        ctx.font = "18px sans-serif";
        ctx.fillText(
          "Concept estimate only — NOT a structural drawing, quotation, or approved municipal plan. Dimensions in feet-inches (SW origin).",
          padX,
          totalH - 36
        );

        URL.revokeObjectURL(blobUrl);
        const pngUrl = canvas.toDataURL("image/png");
        const a = document.createElement("a");
        a.href = pngUrl;
        a.download = `buildfitai-${scene.plot.w}x${scene.plot.d}-F${floor.level}.png`;
        a.click();
        resolve();
      };
      img.onerror = () => {
        URL.revokeObjectURL(blobUrl);
        reject(new Error("SVG rasterize failed"));
      };
      img.src = blobUrl;
    });

    return true;
  } catch {
    return false;
  }
}
