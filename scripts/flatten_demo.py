# Turns a Next static export into a flat folder of .html pages with relative paths.
# Usage: python3 scripts/flatten_demo.py out demo
import pathlib, re, shutil, sys
src, dst = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
shutil.rmtree(dst, ignore_errors=True)
dst.mkdir(parents=True)
shutil.copytree(src / "_next", dst / "nx")
for f in src.iterdir():
    if f.is_file() and f.suffix not in (".html", ".txt"):
        shutil.copy(f, dst / f.name)
for f in src.rglob("*.html"):
    rel = f.relative_to(src).with_suffix("")
    name = "-".join(rel.parts)
    if name.endswith("-index"):
        name = name[: -len("-index")]
    shutil.copy(f, dst / f"{name}.html")
for f in dst.rglob("*"):
    if f.suffix not in (".html", ".js", ".css"):
        continue
    s = f.read_text(encoding="utf-8")
    o = s
    if f.suffix == ".css":
        s = s.replace("url(/_next/static/media/", "url(../media/")
    s = s.replace('"/_next/', '"./nx/').replace("\\\"/_next/", "\\\"./nx/").replace("/_next/static", "./nx/static")
    s = re.sub(r'(["(])/(hss-[\w-]+\.png|favicon\.ico)', r"\1./\2", s)
    if s != o:
        f.write_text(s, encoding="utf-8")
print(sorted(p.name for p in dst.glob("*.html")))
