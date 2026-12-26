"use client";

import { useGLTF } from "@react-three/drei";
import React, { Suspense, useMemo } from "react";
import { getAssetUrl, getBasicModelPath } from "@/lib/assets";
import { fitModel } from "./fitModel";

// Served from our own public/ instead of drei's default (a Google CDN): one less host to
// reach before the detailed models can show up. Basic models don't need it at all.
useGLTF.setDecoderPath("/draco/");

class ModelErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

interface LayerProps {
  path: string;
  /** Diameter to resize and center the model to. Without it, it's drawn exactly as authored. */
  fitTo?: number;
}

function useModel({ path, fitTo }: LayerProps) {
  const { scene } = useGLTF(getAssetUrl(path));

  return useMemo(() => {
    const clone = scene.clone();
    return fitTo === undefined ? clone : fitModel(clone, fitTo);
  }, [scene, fitTo]);
}

function Detailed(props: LayerProps) {
  return <primitive object={useModel(props)} />;
}

function BasicThenDetailed({ path, fitTo }: LayerProps) {
  const basic = <primitive object={useModel({ path: getBasicModelPath(path), fitTo })} />;

  return (
    <ModelErrorBoundary fallback={basic}>
      <Suspense fallback={basic}>
        <Detailed path={path} fitTo={fitTo} />
      </Suspense>
    </ModelErrorBoundary>
  );
}

/**
 * A model in two layers: the basic one (same shape, colors and place, minus the small
 * pieces) shows first, and the detailed one replaces it when it arrives. The detailed
 * download only starts once the basic layer is in, so on a slow connection the two never
 * compete. If the detailed one fails, the basic one stays.
 */
export function LayeredModel(props: LayerProps) {
  const detailedOnly = (
    <ModelErrorBoundary fallback={null}>
      <Suspense fallback={null}>
        <Detailed {...props} />
      </Suspense>
    </ModelErrorBoundary>
  );

  return (
    <ModelErrorBoundary key={props.path} fallback={detailedOnly}>
      <Suspense fallback={null}>
        <BasicThenDetailed {...props} />
      </Suspense>
    </ModelErrorBoundary>
  );
}
