import type { Metadata } from "next";
import { StudioWorkspace } from "@/components/StudioWorkspace";

export const metadata: Metadata = {
  title: "BuildFitAI Studio — Edit 2D Floor Plan & Sync 3D Live",
  description:
    "Switch 1/2/3BHK Indian home presets, drag and resize rooms in 2D SVG, and inspect live 3D geometry, validator checks, and indicative cost ranges.",
};

export default function StudioPage() {
  return <StudioWorkspace />;
}
