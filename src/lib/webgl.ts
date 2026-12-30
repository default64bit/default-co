"use client";

import { useSyncExternalStore } from "react";

let cachedWebGL2: boolean | null = null;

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

export function useHasWebGL2(): boolean {
  return useSyncExternalStore(subscribeNoop, getWebGL2Snapshot, getServerSnapshot);
}
