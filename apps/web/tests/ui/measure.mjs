/** Runs inside the page. Returns what a person would notice as broken. */
export function measure() {
  const out = [];
  const visible = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.opacity !== "0"; };
  const over = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  if (over > 0) out.push(`se sale ${over}px por el lado`);
  const titles = document.querySelectorAll("h1").length;
  if (titles !== 1) out.push(`${titles} títulos h1`);

  // 44px is the smallest target a thumb hits reliably. Links inside a sentence are exempt.
  const small = new Set();
  for (const e of document.querySelectorAll("a, button, select, summary, input:not([type=checkbox]):not([type=range]):not([type=file])")) {
    if (!visible(e) || e.closest(".sr-only, [data-square]") || e.matches("p a, p > span > a")) continue;
    const r = e.getBoundingClientRect();
    if (r.height < 43.5 || r.width < 35.5) small.add(`${(e.getAttribute("aria-label") || e.textContent || e.tagName).trim().slice(0, 24)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  if (small.size) out.push(`botones pequeños: ${[...small].slice(0, 5).join("; ")}`);

  const rgb = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
  const light = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const behind = (e) => {
    const layers = [];
    for (let n = e; n; n = n.parentElement) {
      const s = getComputedStyle(n), c = rgb(s.backgroundColor);
      if ((c[3] ?? 1) > 0) layers.push(c);
      if ((c[3] ?? 1) === 1) break;
    }
    return layers.reverse().reduce((o, c) => o.map((v, i) => v * (1 - (c[3] ?? 1)) + c[i] * (c[3] ?? 1)), [255, 255, 255]);
  };
  const faint = new Set();
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const e = walk.currentNode.parentElement, text = walk.currentNode.textContent.trim();
    if (!text || !visible(e) || e.closest(".sr-only, script, style, [disabled], [data-square], .animate-spin, .animate-pulse") || e.closest("[aria-hidden=true]")?.closest(".aspect-square")) continue;
    const s = getComputedStyle(e), b = behind(e), c = rgb(s.color), a = c[3] ?? 1;
    const [x, y] = [light(c.slice(0, 3).map((v, i) => v * a + b[i] * (1 - a))), light(b)];
    const ratio = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    if (ratio < (parseFloat(s.fontSize) >= 24 ? 3 : 4.5)) faint.add(`${text.slice(0, 20)} ${ratio.toFixed(2)}`);
  }
  if (faint.size) out.push(`poco contraste: ${[...faint].slice(0, 5).join("; ")}`);

  const board = document.querySelector("[data-square=a1]")?.closest(".aspect-square")?.getBoundingClientRect();
  if (board) {
    const nav = document.querySelector("nav[aria-label=Principal]").getBoundingClientRect();
    const floor = nav.top > 50 ? nav.top : innerHeight;
    if (board.bottom + scrollY > floor + 1) out.push(`el tablero no cabe: acaba en ${Math.round(board.bottom + scrollY)} de ${Math.round(floor)}`);
    if (innerWidth < 500 && innerHeight > 800 && board.width / innerWidth < 0.9) out.push(`tablero estrecho: ${Math.round(board.width)}px`);
    if (innerHeight < 500 && board.height / innerHeight < 0.7) out.push(`tablero pequeño en horizontal: ${Math.round(board.height)}px`);
  }
  return out;
}
