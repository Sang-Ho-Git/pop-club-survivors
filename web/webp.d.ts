declare module "*.webp" {
  const url: string;
  export default url;
}
declare module "*.avif" {
  const url: string;
  export default url;
}
declare module "*.txt" {
  const text: string;
  export default text;
}
/** tools/build-web.mjs가 package.json의 버전으로 바꿔 넣는다 */
declare const __APP_VERSION__: string;
