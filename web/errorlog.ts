/** 화면에서 난 오류를 데스크톱 기록(desktop/errorlog.cjs)으로 넘긴다. 웹판에서는 아무것도 하지 않는다. */
export interface ErrorEntry {
  kind: string;
  message: string;
  stack?: string;
  screen?: string;
  size?: string;
  stage?: number;
  character?: string;
}

type Target = { addEventListener(type: string, fn: EventListener): void };

export function watchErrors(send: ((e: ErrorEntry) => void) | undefined, context: () => Partial<ErrorEntry>, target: Target = window): void {
  if (!send) return;
  const report = (kind: string, err: unknown, fallback: string): void => {
    let extra: Partial<ErrorEntry> = {};
    try {
      extra = context();
    } catch {
      // 게임 상태를 못 읽어도 오류는 남긴다
    }
    const e = err as { message?: unknown; stack?: unknown } | null | undefined;
    send({ ...extra, kind, message: String(e?.message ?? fallback), stack: typeof e?.stack === "string" ? e.stack : undefined });
  };
  target.addEventListener("error", (ev) => {
    const { error, message } = ev as ErrorEvent;
    report("error", error, message ?? "unknown error");
  });
  target.addEventListener("unhandledrejection", (ev) => {
    const { reason } = ev as PromiseRejectionEvent;
    report("rejection", reason, String(reason));
  });
}
