"use client";

import { useGLTF } from "@react-three/drei";
import React, { Suspense, use, useContext, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { getAssetUrl, getBasicModelPath } from "@/lib/assets";
import type * as THREE from "three";
import { fitModel } from "./fitModel";
import { modelLoading, useModelStage } from "./modelLoading";
import { Rapids } from "./sea/Rapids";
import { Shoreline } from "./sea/Shoreline";
import { SkyShadow } from "./sea/SkyShadow";
import { dressClouds } from "./sky/dressClouds";
import { setArc, StoryArc } from "./storyArc";

// Served from our own public/ instead of drei's default (a Google CDN): one less host to
// reach before the detailed models can show up. Basic models don't need it at all: they're packed
// with meshopt, whose decoder is already part of our own code.
useGLTF.setDecoderPath("/draco/");

export class ModelErrorBoundary extends React.Component<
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
  const arc = useContext(StoryArc);

  const layer = useMemo(() => {
    const model = scene.clone();
    // What the sea does around it isn't part of the model: on the map the site draws it, and by itself in
    // the modal there's no sea at all. The strip where waves break, the running water, whose shader knows
    // nothing about being resized, and the shadow of an island in the sky.
    const [shore, flow, shade] = ["shore", "flow", "shade"].map((name) => {
      const piece = (model.getObjectByName(name) as THREE.Mesh | undefined) ?? null;
      piece?.removeFromParent();
      return fitTo === undefined ? piece : null;
    });
    if (fitTo !== undefined) fitModel(model, fitTo);

    return { model, shore, flow, shade, undress: dressClouds(model) };
  }, [scene, fitTo]);
  useEffect(() => () => layer.undress?.(), [layer]);

  // Before the first frame, so a piece from later on never flashes by.
  useLayoutEffect(() => setArc(layer.model, arc), [layer, arc]);

  return layer;
}

/** Tells the rest of the map that nobody has to wait for this basic layer anymore. */
function Settled({ path }: { path: string }) {
  useEffect(() => modelLoading.settle(path), [path]);
  return null;
}

/** Keeps the Suspense around it showing its fallback. */
function Wait({ until }: { until: Promise<never> }) {
  return use(until);
}

function Detailed(props: LayerProps) {
  return <primitive object={useModel(props).model} />;
}

function BasicThenDetailed({ path, fitTo, detailed }: LayerProps & { detailed: boolean }) {
  const { model, shore, flow, shade } = useModel({ path: getBasicModelPath(path), fitTo });
  const basic = <primitive object={model} />;
  const [never] = useState(() => new Promise<never>(() => {}));

  return (
    <>
      {/* Only the basic layer carries them, and they stay when the detailed one takes over. */}
      {shore && <Shoreline strip={shore} />}
      {flow && <Rapids stream={flow} />}
      {shade && <SkyShadow shape={shade} />}
      <ModelErrorBoundary fallback={basic}>
        {/* The basic layer is the fallback even while nobody asks for the details. Were it outside until then, asking
            would unmount it and mount it again, and a 3D object can't be in two <primitive> at once: the one
            leaving takes the object's link to the scene with it. */}
        <Suspense fallback={basic}>
          {detailed ? <Detailed path={path} fitTo={fitTo} /> : <Wait until={never} />}
        </Suspense>
      </ModelErrorBoundary>
    </>
  );
}

/**
 * A model in two layers: the basic one (same shape, colors and place, minus the small
 * pieces) shows first, and the detailed one replaces it when it arrives. On the map, modelLoading.ts
 * says when each may start; by itself, in the modal, both come right away. The detailed download only
 * starts once the basic layer is in, so on a slow connection the two never compete. If the detailed
 * one fails, the basic one stays.
 */
export function LayeredModel(props: LayerProps) {
  const onMap = props.fitTo === undefined;
  const stage = useModelStage(props.path);
  if (onMap && stage === "waiting") return null;

  const settled = onMap && <Settled path={props.path} />;
  // Without a basic layer there's nothing else to show, so this one doesn't wait to be asked.
  const detailedOnly = (
    <>
      {settled}
      <ModelErrorBoundary fallback={null}>
        <Suspense fallback={null}>
          <Detailed {...props} />
        </Suspense>
      </ModelErrorBoundary>
    </>
  );

  return (
    <ModelErrorBoundary key={props.path} fallback={detailedOnly}>
      <Suspense fallback={null}>
        <BasicThenDetailed {...props} detailed={!onMap || stage === "detailed"} />
        {settled}
      </Suspense>
    </ModelErrorBoundary>
  );
}
