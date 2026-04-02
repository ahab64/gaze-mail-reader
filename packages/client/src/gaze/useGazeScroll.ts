import { useEffect, useRef } from "react";
import { useGaze } from "./GazeProvider";
import { useConfig } from "../config/ConfigProvider";

/**
 * Rand-Scroll-Hook: Wenn der Nutzer an den oberen oder unteren Rand
 * eines Containers schaut, scrollt dieser automatisch.
 *
 * Wichtig für Blicksteuerung, da klassisches Mausrad-Scrollen nicht
 * möglich ist. Die Randzone (edgeSize) und Geschwindigkeit (speed)
 * sind über gazemail.config.json anpassbar.
 */
export function useGazeScroll(
  containerRef: React.RefObject<HTMLElement | null>,
  options?: { edgeSize?: number; scrollSpeed?: number }
) {
  const gaze = useGaze();
  const config = useConfig();
  const animRef = useRef<number>(0);
  const edgeSize = options?.edgeSize ?? config.scroll.edgeSize;
  const scrollSpeed = options?.scrollSpeed ?? config.scroll.speed;

  useEffect(() => {
    // Rand-Scroll per Config deaktivierbar (z.B. wenn Pfeil-Buttons genutzt werden)
    if (!config.scroll.edgeScrollEnabled) return;
    if (!gaze.isTracking) return;
    const container = containerRef.current;
    if (!container) return;

    function tick() {
      const el = containerRef.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();

      // Check if gaze is within the horizontal bounds of the container
      if (gaze.x < rect.left || gaze.x > rect.right) {
        animRef.current = requestAnimationFrame(tick);
        return;
      }

      if (gaze.y < rect.top + edgeSize && gaze.y >= rect.top) {
        // Blick nahe Oberkante → nach oben scrollen
        el.scrollTop -= scrollSpeed;
      } else if (gaze.y > rect.bottom - edgeSize && gaze.y <= rect.bottom) {
        // Blick nahe Unterkante → nach unten scrollen
        el.scrollTop += scrollSpeed;
      }

      animRef.current = requestAnimationFrame(tick);
    }

    animRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animRef.current);
  }, [gaze.x, gaze.y, gaze.isTracking, containerRef, edgeSize, scrollSpeed, config.scroll.edgeScrollEnabled]);
}
