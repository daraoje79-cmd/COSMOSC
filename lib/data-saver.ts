"use client";

import { useSyncExternalStore } from "react";

const DATA_SAVER_KEY = "cosmosc:data-saver";
const EVENT = "cosmosc:data-saver";

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getSnapshot(): boolean {
  try {
    return localStorage.getItem(DATA_SAVER_KEY) === "1";
  } catch {
    return false;
  }
}

export function useDataSaver(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

export function setDataSaverEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(DATA_SAVER_KEY, enabled ? "1" : "0");
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // storage unavailable
  }
}
