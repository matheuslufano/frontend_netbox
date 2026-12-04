"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const HEADER_POINTER_BUFFER = 24;
const TOP_POINTER_REVEAL_HEIGHT = 32;

/** Reveals shared navigation at the top edge and hides it when the pointer leaves.
 * Updates only a DOM attribute and never rerenders the header or its dialogs.
 */
export function useHeaderScrollVisibility(keepVisible = false) {
  const headerRef = useRef<HTMLElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    header.setAttribute("data-scroll-hidden", String(!keepVisible));

    const isInteracting = () => header.matches(":hover, :focus-within");
    const isPointerNearHeader = (event: Pick<PointerEvent, "clientX" | "clientY">) => {
      const bounds = header.getBoundingClientRect();
      return event.clientX >= bounds.left - HEADER_POINTER_BUFFER &&
        event.clientX <= bounds.right + HEADER_POINTER_BUFFER &&
        event.clientY >= bounds.top - HEADER_POINTER_BUFFER &&
        event.clientY <= bounds.bottom + HEADER_POINTER_BUFFER;
    };
    const reveal = () => {
      header.setAttribute("data-scroll-hidden", "false");
    };
    const revealFromTop = (event: PointerEvent) => {
      if (event.clientY <= TOP_POINTER_REVEAL_HEIGHT || isPointerNearHeader(event)) {
        reveal();
      } else if (!keepVisible && !isInteracting()) {
        header.setAttribute("data-scroll-hidden", "true");
      }
    };
    const onMouseEnter = () => {
      header.setAttribute("data-scroll-hidden", "false");
    };
    const onMouseLeave = (event: MouseEvent) => {
      if (!keepVisible && !isInteracting() && !isPointerNearHeader(event)) {
        header.setAttribute("data-scroll-hidden", "true");
      }
    };
    const onFocusOut = () => {
      window.requestAnimationFrame(() => {
        if (!keepVisible && !isInteracting()) {
          header.setAttribute("data-scroll-hidden", "true");
        }
      });
    };

    window.addEventListener("pointermove", revealFromTop, { passive: true });
    header.addEventListener("focusin", reveal);
    header.addEventListener("mouseenter", onMouseEnter);
    header.addEventListener("mouseleave", onMouseLeave);
    header.addEventListener("focusout", onFocusOut);
    return () => {
      window.removeEventListener("pointermove", revealFromTop);
      header.removeEventListener("focusin", reveal);
      header.removeEventListener("mouseenter", onMouseEnter);
      header.removeEventListener("mouseleave", onMouseLeave);
      header.removeEventListener("focusout", onFocusOut);
      header.removeAttribute("data-scroll-hidden");
    };
  }, [pathname, keepVisible]);

  return headerRef;
}
