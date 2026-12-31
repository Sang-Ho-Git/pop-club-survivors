/**
 * 결과 화면을 한 화면에 넣는다. 넘치는 동안 차례로 줄인다:
 * 키운 글을 원래 크기로 → 빽빽한 배치 → 곁다리 줄 숨김 → 다음 목표 두 줄, 한 줄 → 소식 줄 접기 → 그래도 넘치면 창을 줄여 그린다.
 */
const STEPS = ["fit-plain", "fit-tight", "fit-aside", "fit-two", "fit-one", "fit-news"];

const overflow = (): number => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - innerHeight;
const overlayOverflow = (o: HTMLElement): number => Math.max(o.scrollHeight - o.clientHeight, overflow());

export function fitResult(overlay: HTMLElement, moreLabel: (n: number) => string): void {
  const panel = overlay.querySelector<HTMLElement>(":scope > .panel");
  if (!panel?.querySelector(".result-head")) return;
  panel.classList.remove(...STEPS);
  panel.style.zoom = "";
  panel.querySelector(".news-fold")?.remove();
  const over = (): boolean => overlayOverflow(overlay) > 1;
  for (const step of STEPS) {
    if (!over()) return;
    panel.classList.add(step);
    if (step !== "fit-news") continue;
    const lines = panel.querySelectorAll(".unlock-new.line");
    if (lines.length < 2) continue;
    const more = document.createElement("button");
    more.className = "btn ghost news-fold";
    more.textContent = moreLabel(lines.length);
    // 펼치면 그때는 아래로 넘겨 본다
    more.onclick = () => {
      panel.classList.remove("fit-news");
      more.remove();
    };
    lines[0]!.before(more);
  }
  // 마지막 수단: 남은 만큼 창 전체를 줄인다
  for (let i = 0; i < 6 && over(); i++) {
    const now = Number(getComputedStyle(panel).zoom) || 1;
    const h = panel.getBoundingClientRect().height;
    panel.style.zoom = String(Math.max(0.55, now * ((h - overlayOverflow(overlay) - 4) / h)));
  }
}
