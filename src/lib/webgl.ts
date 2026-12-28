"use client";

import { useSyncExternalStore } from "react";

let cachedWebGL1Or2: boolean | null = null;
let cachedWebGL2: boolean | null = null;

function getWebGLSnapshot(): boolean {
  if (cachedWebGL1Or2 !== null) return cachedWebGL1Or2;
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    cachedWebGL1Or2 = Boolean(
      canvas.getContext("webgl2") ??
        canvas.getContext("webgl") ??
        canvas.getContext("experimental-webgl"),
    );
  } catch {
    cachedWebGL1Or2 = false;
  }
  return cachedWebGL1Or2;
}

function getWebGL2Snapshot(): boolean {
  if (cachedWebGL2 !== null) return cachedWebGL2;
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    cachedWebGL2 = Boolean(canvas.getContext("webgl2"));
  } catch {
    cachedWebGL2 = false;
  }
  return cachedWebGL2;
}

const subscribeNoop = () => () => {};
const getServerSnapshot = () => false;

export function useHasWebGL(): boolean {
  return useSyncExternalStore(subscribeNoop, getWebGLSnapshot, getServerSnapshot);
}

export function useHasWebGL2(): boolean {
  return useSyncExternalStore(subscribeNoop, getWebGL2Snapshot, getServerSnapshot);
}
