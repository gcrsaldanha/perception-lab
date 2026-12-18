/**
 * Keep a 2D level's drawing between the top bar and the bottom controls, also when the hint or the
 * buttons change height. Returns a function that stops following.
 */
export function fitBetweenBars(el: HTMLElement, pill?: HTMLElement): () => void {
  const fit = () => {
    const top = document.getElementById("top")?.getBoundingClientRect().bottom ?? 0;
    const bottom = document.getElementById("bottom")?.getBoundingClientRect().top ?? innerHeight;
    Object.assign(el.style, { top: `${top + 8}px`, height: `${Math.max(bottom - top - 16, 100)}px` });
    if (pill) pill.style.top = `${top + 4}px`;
  };
  const ro = new ResizeObserver(fit);
  for (const id of ["top", "bottom"]) {
    const n = document.getElementById(id);
    if (n) ro.observe(n);
  }
  addEventListener("resize", fit);
  fit();
  return () => {
    ro.disconnect();
    removeEventListener("resize", fit);
  };
}
