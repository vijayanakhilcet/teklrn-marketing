"use client";

import { createContext, useContext, useRef, useState, ReactNode } from "react";

type VideoController = {
  register: (id: string, play: () => void, pause: () => void) => void;
  unregister: (id: string) => void;
  requestPlay: (id: string) => void;
  activeId: string | null;
};

const VideoContext = createContext<VideoController | null>(null);

export function VideoProvider({ children }: { children: ReactNode }) {
  const players = useRef<Map<string, { play: () => void; pause: () => void }>>(new Map());
  const [activeId, setActiveId] = useState<string | null>(null);

  const register = (id: string, play: () => void, pause: () => void) => {
    players.current.set(id, { play, pause });
  };
  const unregister = (id: string) => {
    players.current.delete(id);
  };
  const requestPlay = (id: string) => {
    if (activeId === id) return;
    if (activeId) players.current.get(activeId)?.pause();
    players.current.get(id)?.play();
    setActiveId(id);
  };

  return (
    <VideoContext.Provider value={{ register, unregister, requestPlay, activeId }}>
      {children}
    </VideoContext.Provider>
  );
}

export function useVideoController() {
  const ctx = useContext(VideoContext);
  if (!ctx) throw new Error("useVideoController must be used within VideoProvider");
  return ctx;
}