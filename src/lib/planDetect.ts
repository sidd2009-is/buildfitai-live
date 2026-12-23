/**
 * Honest client-side image luminance/edge projection helper (FREE, offline, NO fake AI).
 * Scans dark horizontal & vertical line densities on an uploaded floor plan image to assist
 * manual room tracing over the image.
 */

export interface DetectedGuideLines {
  /** Normalised 0..1 vertical wall positions (X coordinates from left). */
  vLines: number[];
  /** Normalised 0..1 horizontal wall positions (Y coordinates from top). */
  hLines: number[];
  darkRatio: number;
  note: string;
}

function pickPeaks(scores: number[], minGap: number, thresholdFactor = 0.55): number[] {
  const maxVal = Math.max(...scores, 0);
  if (maxVal < 0.08) return [];
  const threshold = Math.max(0.12, maxVal * thresholdFactor);
  const candidates: { idx: number; val: number }[] = [];

  for (let i = 1; i < scores.length - 1; i++) {
    if (scores[i] >= threshold && scores[i] >= scores[i - 1] && scores[i] >= scores[i + 1]) {
      candidates.push({ idx: i, val: scores[i] });
    }
  }

  candidates.sort((a, b) => b.val - a.val);
  const chosen: number[] = [];
  for (const c of candidates) {
    if (chosen.every((existing) => Math.abs(existing - c.idx) >= minGap)) {
      chosen.push(c.idx);
    }
    if (chosen.length >= 10) break;
  }

  return chosen.sort((a, b) => a - b);
}

/** Runs real pixel-level dark-line projection scanning in-browser on the uploaded image. */
export async function detectWallLinesAssist(imageDataUrl: string): Promise<DetectedGuideLines> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = 240;
      const h = Math.max(80, Math.round((img.height / Math.max(1, img.width)) * w));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve({ vLines: [], hLines: [], darkRatio: 0, note: "Canvas unavailable — trace manually." });
        return;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      const data = ctx.getImageData(0, 0, w, h).data;
      const colDark = new Array<number>(w).fill(0);
      const rowDark = new Array<number>(h).fill(0);
      let totalDark = 0;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          if (lum < 135) {
            colDark[x] += 1;
            rowDark[y] += 1;
            totalDark += 1;
          }
        }
      }

      const colScores = colDark.map((v) => v / h);
      const rowScores = rowDark.map((v) => v / w);

      const vIdx = pickPeaks(colScores, Math.max(10, Math.round(w * 0.08)));
      const hIdx = pickPeaks(rowScores, Math.max(10, Math.round(h * 0.08)));

      const vLines = vIdx.map((i) => Number((i / w).toFixed(3)));
      const hLines = hIdx.map((i) => Number((i / h).toFixed(3)));
      const darkRatio = totalDark / (w * h);

      const found = vLines.length + hLines.length;
      resolve({
        vLines,
        hLines,
        darkRatio,
        note:
          found >= 4
            ? `Client-side pixel scan found ${vLines.length} vertical and ${hLines.length} horizontal dark-line guides (NOT AI). Use them as snapping reference while tracing/verifying rooms.`
            : "Low contrast or photo glare detected — only a few guide lines found. Trace rooms manually over your image.",
      });
    };
    img.onerror = () =>
      resolve({ vLines: [], hLines: [], darkRatio: 0, note: "Could not scan image — trace manually." });
    img.src = imageDataUrl;
  });
}
