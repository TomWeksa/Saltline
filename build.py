"""Bundle Saltline into a single offline HTML file and a source archive."""
import base64
from pathlib import Path
import re
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "dist"
MIME = {".png": "image/png", ".ttf": "font/ttf"}


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


def media(match):
    path = ROOT / "assets" / match.group(1)
    encoded = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{MIME[path.suffix]};base64,{encoded}"


def script(match):
    code = read(match.group(1)).replace("</script", r"<\/script")
    return "<script>\n" + code + "\n</script>"


def standalone():
    notices = "\n\n".join(read(p) for p in sorted((ROOT / "assets").glob("*OFL.txt")))
    def sheet(match):
        css = re.sub(r"\.\./assets/([\w.-]+)", media, read(match.group(1)))
        notice = "/*\n" + notices + "\n*/\n" if match.group(1) == "src/style.css" else ""
        return "<style>\n" + notice + css + "\n</style>"
    page, links = re.subn(r'<link\s+rel="stylesheet"\s+href="(src/[\w.-]+\.css)"\s*/?>',
                          sheet, read("index.html"))
    page, scripts = re.subn(r'<script\s+src="(src/[\w.-]+\.js)"\s*>\s*</script>', script, page)
    if not links or 'href="src/' in page or not scripts or 'src="src/' in page or '../assets/' in page:
        raise ValueError("Unresolved game assets in portable build")
    return page


def build():
    OUT.mkdir(exist_ok=True)
    html = OUT / "Saltline.html"
    html.write_text(standalone(), encoding="utf-8")
    archive = OUT / "Saltline-source.zip"
    patterns = ("index.html", "build.py", "README.md", "GUIDE.md", ".gitignore", "src/**/*", "server/**/*", "COOP.md", "Saltline-LAN.cmd", "assets/**/*", "tests/**/*")
    with ZipFile(archive, "w", compression=ZIP_DEFLATED) as bundle:
        for pattern in patterns:
            for source in sorted(ROOT.glob(pattern)):
                if not source.is_file() or source.is_symlink() or "__pycache__" in source.parts:
                    continue
                if source.suffix in (".pyc", ".pyo") or source.name == ".DS_Store":
                    continue
                bundle.write(source, Path("Saltline") / source.relative_to(ROOT))
    for path in (html, archive):
        print(path.relative_to(ROOT), f"({path.stat().st_size:,} bytes)")


if __name__ == "__main__":
    build()
