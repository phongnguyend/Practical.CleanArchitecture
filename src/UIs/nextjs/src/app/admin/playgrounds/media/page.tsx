"use client";

import { useEffect, useRef } from "react";
import { mountMedia } from "@/mediaCapture";

export default function MediaPlayground() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => mountMedia(root.current!), []);
  return (
    <section ref={root} aria-label="Media playground">
      <div data-menu="">
        <h1>Media</h1>
        <p>Capture and preview locally. Only share what you choose.</p>
        <div className="media-tools">
          <div className="media-tool">
            <button type="button" data-tool="photo" aria-label="Take picture" data-summary="Capture a still image" data-hint="Frame your shot, then capture a still image." className="btn">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d="M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0"/></svg>
              Take picture
            </button>
          </div>
          <div className="media-tool">
            <button type="button" data-tool="voice" aria-label="Record voice" data-summary="Save a voice memo" data-hint="Record a voice memo with your microphone." className="btn">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d="M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6"/></svg>
              Record voice
            </button>
          </div>
          <div className="media-tool">
            <button type="button" data-tool="video" aria-label="Record video" data-summary="Film with sound" data-hint="Record video with sound from your camera and microphone." className="btn">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d="M2 5h13v14H2z M15 10l7-4v12l-7-4"/></svg>
              Record video
            </button>
          </div>
          <div className="media-tool">
            <button type="button" data-tool="screen" aria-label="Record screen" data-summary="Record, review and share" data-hint="Record locally, review, then choose where to share. Hide private information before starting." className="btn">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d="M2 4h20v14H2z M8 22h8M12 18v4M12 15V7m-4 4 4-4 4 4"/></svg>
              Record screen
            </button>
          </div>
          <div className="media-tool">
            <button type="button" data-tool="qr" aria-label="Scan QR" data-summary="Read a code with the camera" data-hint="Point the camera at a QR code. Links will not open automatically." className="btn">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d="M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h3v3h4m0-3v1m-7 3v3h3m4 0h-1"/></svg>
              Scan QR
            </button>
          </div>
          <div className="media-tool">
            <button type="button" data-tool="signature" aria-label="Draw signature" data-summary="Sign with a finger, pen or mouse" data-hint="Sign inside the box with your finger, pen or mouse." className="btn">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d="M3 17l3-6L16 1l5 5-10 10-8 1z M13 4l5 5M3 21h18"/></svg>
              Draw signature
            </button>
          </div>
        </div>
      </div>
      <div data-surface="" hidden>
        <button type="button" data-back="" className="btn btn-secondary mb-3" aria-label="Back to Media">&larr; Back to Media</button>
        <h1 data-title=""></h1>
        <p data-description=""></p>
        <div data-preview="" className="text-break"></div>
        <div data-actions="" className="d-flex flex-wrap gap-2"></div>
        <div className="mt-3" role="status"></div>
      </div>
    </section>
  );
}
