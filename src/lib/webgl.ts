let supported: boolean | undefined;

/** Whether this browser can draw in 3D: it may be too old, or have hardware acceleration turned off.
 *  Asked once, since each try takes one of the few contexts a page can have. */
export function hasWebGL() {
  if (supported === undefined) {
    const context = document.createElement("canvas").getContext("webgl2");
    supported = Boolean(context);
    context?.getExtension("WEBGL_lose_context")?.loseContext();
  }

  return supported;
}
