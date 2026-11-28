"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { claimStreamingReward } from "@/lib/actions/streaming";
import { SpotifyReleasePlayer } from "./SpotifyReleasePlayer";

const emptySubscribe = () => () => {};

function useClientOrigin() {
  return useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => ""
  );
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement,
        options: {
          videoId: string;
          playerVars?: Record<string, string | number>;
          events?: { onStateChange?: (event: { data: number }) => void };
        }
      ) => { getCurrentTime: () => number; destroy: () => void };
      PlayerState: { PLAYING: number; PAUSED: number; ENDED: number };
      ready?: (callback: () => void) => void;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

export function FeaturedReleasePlayer({ title, videoId, spotifyTrackId }: { title: string; videoId: string; spotifyTrackId?: string | null }) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const minuteClaimed = useRef(false);
  const completeClaimed = useRef(false);
  const origin = useClientOrigin();
  const [rewardState, setRewardState] = useState<{ videoId: string; text: string } | null>(null);
  const rewardText =
    rewardState?.videoId === videoId ? rewardState.text : "Watch for 1 minute to earn +10 points.";

  useEffect(() => {
    minuteClaimed.current = false;
    completeClaimed.current = false;
  }, [videoId]);

  useEffect(() => {
    if (!origin) return;

    let player: { getCurrentTime: () => number; destroy: () => void } | null = null;
    let disposed = false;
    let pollId: ReturnType<typeof setInterval> | null = null;

    const clearTimer = () => {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
    };
    const claim = async (milestone: "ONE_MINUTE" | "COMPLETED") => {
      const result = await claimStreamingReward(videoId, milestone);
      if (result.awarded > 0) {
        setRewardState({
          videoId,
          text: `+${result.awarded} points earned! ${milestone === "COMPLETED" ? "Thanks for streaming KAIA!" : "Finish the song for +50 more."}`,
        });
      }
    };
    const startTimer = () => {
      if (timer.current) return;
      timer.current = setInterval(() => {
        if (!minuteClaimed.current && (player?.getCurrentTime() ?? 0) >= 60) {
          minuteClaimed.current = true;
          void claim("ONE_MINUTE");
        }
      }, 1000);
    };
    const attachPlayer = () => {
      if (disposed || player || !iframeRef.current || !window.YT?.Player) return;
      player = new window.YT.Player(iframeRef.current, {
        videoId,
        events: {
          onStateChange: ({ data }) => {
            if (disposed || !window.YT) return;
            if (data === window.YT.PlayerState.PLAYING) startTimer();
            else if (data === window.YT.PlayerState.ENDED) {
              clearTimer();
              if (!completeClaimed.current) {
                completeClaimed.current = true;
                void claim("COMPLETED");
              }
            } else if (data === window.YT.PlayerState.PAUSED) clearTimer();
          },
        },
      });
    };

    if (window.YT?.Player) {
      attachPlayer();
    } else {
      const existingScript = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prevReady?.();
        attachPlayer();
      };
      if (!existingScript) {
        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        document.head.appendChild(script);
      }
      pollId = setInterval(() => {
        if (window.YT?.Player) {
          if (pollId) clearInterval(pollId);
          pollId = null;
          attachPlayer();
        }
      }, 250);
    }

    return () => {
      disposed = true;
      clearTimer();
      if (pollId) clearInterval(pollId);
    };
  }, [videoId, origin]);

  const embedSrc = origin
    ? `https://www.youtube.com/embed/${videoId}?enablejsapi=1&rel=0&playsinline=1&origin=${encodeURIComponent(origin)}`
    : null;
  const isLoopbackIp = origin.startsWith("http://127.0.0.1") || origin.startsWith("https://127.0.0.1");
  const localhostUrl = isLoopbackIp ? origin.replace("127.0.0.1", "localhost") + "/dashboard" : null;

  return (
    <section style={{ marginBottom: 24, background: "linear-gradient(135deg, rgba(236,72,153,0.13), rgba(139,92,246,0.13))", border: "1px solid rgba(236,72,153,0.28)", borderRadius: 18, padding: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "start", marginBottom: 14 }}>
        <div>
          <p style={{ color: "#f9a8d4", fontSize: 11, fontWeight: 800, letterSpacing: "0.1em", marginBottom: 4 }}>NOW STREAMING · KAIA LATEST RELEASE</p>
          <h2 style={{ color: "white", fontSize: 19, fontWeight: 800 }}>{title}</h2>
        </div>
        <span style={{ color: "#fde68a", fontSize: 12, fontWeight: 800, whiteSpace: "nowrap" }}>🎵 +10 / +50 PTS</span>
      </div>
      {localhostUrl && (
        <p style={{ color: "#fcd34d", fontSize: 12, marginBottom: 10 }}>
          YouTube blocks embeds on <code>127.0.0.1</code>. Open{" "}
          <a href={localhostUrl} style={{ color: "#93c5fd", textDecoration: "underline" }}>
            {localhostUrl}
          </a>{" "}
          instead to play the video.
        </p>
      )}
      <div style={{ borderRadius: 12, overflow: "hidden", aspectRatio: "16 / 9", background: "#0a0a0f" }}>
        {embedSrc && (
          <iframe
            key={`${videoId}-${origin}`}
            ref={iframeRef}
            width="100%"
            height="100%"
            src={embedSrc}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            style={{ border: 0, width: "100%", height: "100%", display: "block" }}
          />
        )}
      </div>
      <p style={{ color: "#cbd5e1", fontSize: 12, marginTop: 12 }}>{rewardText}</p>
      {spotifyTrackId && <SpotifyReleasePlayer trackId={spotifyTrackId} />}
    </section>
  );
}
