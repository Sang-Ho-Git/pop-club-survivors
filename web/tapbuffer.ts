/** 던지기 톡 쥐기: 쿨다운이 끝나기 직전에 누른 것을 버리지 않고 잠깐 쥐었다가 끝나는 틱에 던진다 */
export const TAP_BUFFER = 0.15;

/** 시뮬 틱마다 부른다. 0보다 크면 톡을 다음 틱까지 쥐고(지금까지 쥔 시간), 0이면 놓는다(이번 틱에 던지거나 너무 일러서 버림) */
export const keepTap = (held: number, cd: number, dt: number): number => (cd > dt && held + dt < TAP_BUFFER ? held + dt : 0);
