/**
 * 그림 시트(한 장에 모은 아이콘·배지)가 디코드되지 않는 환경이면 문서에 표시를 남긴다.
 * CSS 배경은 실패해도 조용히 빈 칸이라, 표시를 보고 index.html의 대신 모양을 그린다.
 */
type Probe = { onerror: ((...a: never[]) => unknown) | null; src: string };

export function watchSheet(url: string, flag: string, make: () => Probe = () => new Image() as Probe, root: { classList: { add(c: string): void } } | null = typeof document === "undefined" ? null : document.documentElement): void {
  if (!root) return;
  const probe = make();
  probe.onerror = () => root.classList.add(flag);
  probe.src = url;
}
