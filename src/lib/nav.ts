// Links that work both on the live site and in the static demo copy.
// The demo (NEXT_PUBLIC_DEMO=1) is exported as flat .html files that can sit under any path,
// so "/app/pipeline?x=1" becomes "./app-pipeline.html?x=1" there.
export const DEMO = process.env.NEXT_PUBLIC_DEMO === "1";

export function url(path: string) {
  if (!DEMO || !path.startsWith("/")) return path;
  const m = path.match(/^([^?#]*)(.*)$/)!;
  const p = m[1].replace(/^\/|\/$/g, "");
  return `./${p ? p.replace(/\//g, "-") : "index"}.html${m[2]}`;
}

/** The route as the live site names it, also inside the demo copy (".../app-pipeline.html" -> "/app/pipeline"). */
export function routeOf(pathname: string) {
  if (!DEMO) return pathname;
  const name = (pathname.split("/").pop() || "index").replace(/\.html$/, "");
  if (name === "index" || name === "") return "/";
  if (name === "app") return "/app";
  if (name.startsWith("app-")) return "/app/" + name.slice(4);
  return "/" + name;
}
