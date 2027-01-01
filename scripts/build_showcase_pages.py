import html
import json
import re
import shutil
from pathlib import Path
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parents[1]
SITE = "https://www.carsondibb.com"
SHOWCASES_FILE = ROOT / "assets" / "data" / "showcases.json"
PRIVATE_SHOWCASES_FILE = ROOT / "assets" / "data" / "showcases-private.json"
TEMPLATE_FILE = ROOT / "showcase.html"


def escape(value):
    return html.escape(str(value), quote=True)


def load_showcases(showcases_file=SHOWCASES_FILE):
    data = json.loads(Path(showcases_file).read_text(encoding="utf-8-sig"))
    if not isinstance(data, list):
        raise ValueError("showcases.json must contain a list of showcases.")
    return data


def folder_id(folder_url):
    try:
        url = urlsplit(folder_url)
    except ValueError:
        return ""
    if url.scheme != "https" or url.netloc not in {"drive.google.com", "www.drive.google.com"}:
        return ""
    match = re.search(r"/drive/folders/([A-Za-z0-9_-]+)", url.path)
    return match.group(1) if match else ""


def validate_showcases(showcases):
    seen = set()
    for showcase in showcases:
        if not isinstance(showcase, dict):
            raise ValueError(f"Invalid showcase entry: {showcase!r}")
        slug = showcase.get("slug", "")
        title = str(showcase.get("title", "")).strip()
        url = str(showcase.get("folderUrl", "")).strip()
        access = str(showcase.get("access", "public")).strip().lower() or "public"
        if not re.fullmatch(r"[A-Za-z0-9-]+", slug) or not title or not folder_id(url):
            raise ValueError(f"Invalid showcase entry: {showcase!r}")
        if access not in {"public", "private"}:
            raise ValueError(f"Showcase {slug!r} has an invalid access value: {access!r}")
        if slug.lower() in seen:
            raise ValueError(f"Duplicate showcase slug: {slug!r}")
        seen.add(slug.lower())


def is_public(showcase):
    return str(showcase.get("access", "public")).strip().lower() != "private"


def render_showcase(template, showcase):
    title = escape(showcase["title"])
    slug = escape(showcase["slug"])
    page = template
    page = page.replace("<title>Photo Showcase | Carson Dibb</title>", f"<title>{title} | Carson Dibb</title>")
    page = page.replace(
        '<meta name="description" content="" />',
        f'<meta name="description" content="Photos from {title}, photographed by Carson Dibb." />',
    )
    page = page.replace('<h1 data-showcase-title>SHOWCASE</h1>', f'<h1 data-showcase-title>{title}</h1>')
    page = page.replace(
        '<li aria-current="page" data-showcase-crumb>Showcase</li>',
        f'<li aria-current="page" data-showcase-crumb>{title}</li>',
    )
    page = page.replace(
        '<main class="showcase-main">',
        f'<main class="showcase-main" data-showcase="{slug}">',
    )
    page = page.replace(
        '<link rel="icon"',
        f'<link rel="canonical" href="{SITE}/{slug}/" />\n    <link rel="icon"',
    )
    return page


def render_404_redirect(showcases):
    routes = [
        ["/" + showcase["slug"].lower(), "/" + showcase["slug"].lower() + "/"]
        for showcase in showcases
        if showcase.get("slug") and showcase.get("title") and is_public(showcase)
    ]
    routes.extend(
        [
            ["/vault", "/vault/"],
            ["/showcase-admin", "/vault/"],
            ["/showcase-admin.html", "/vault/"],
        ]
    )
    payload = json.dumps(routes).replace("</", "<\\/")
    return (
        "    <!-- showcaseStart -->\n"
        "    <script>\n"
        "      (() => {\n"
        f"        const routes = {payload};\n"
        "        const path = window.location.pathname.replace(/\\/+$/, '').toLowerCase();\n"
        "        const match = routes.find(([from]) => from === path);\n"
        "        if (match) window.location.replace(match[1] + window.location.search + window.location.hash);\n"
        "      })();\n"
        "    </script>\n"
        "    <!-- showcaseEnd -->\n"
    )


def update_404(root, showcases):
    not_found = root / "404.html"
    if not not_found.is_file():
        return
    raw = not_found.read_bytes().decode("utf-8")
    eol = "\r\n" if "\r\n" in raw else "\n"
    document = raw.replace("\r\n", "\n")
    document = re.sub(
        r"[ \t]*<!-- showcaseStart -->.*?<!-- showcaseEnd -->\n?",
        "",
        document,
        flags=re.DOTALL,
    )
    block = render_404_redirect(showcases)
    if block:
        marker = "<!-- Google Tag Manager -->"
        if marker not in document:
            raise ValueError("404.html has no Google Tag Manager marker to insert showcase routes before.")
        block = block.replace("    <!-- showcaseStart -->", "<!-- showcaseStart -->", 1)
        document = document.replace(marker, block + "    " + marker, 1)
    not_found.write_bytes(document.replace("\n", eol).encode("utf-8"))


def build_showcase_pages(root=ROOT, showcases_file=None):
    root = Path(root)
    data_dir = root / "assets" / "data"
    if showcases_file:
        showcases_file = Path(showcases_file)
    else:
        # The full list (public + private) lives in showcases-private.json when present;
        # only the public subset is written to the deployed showcases.json.
        private_source = data_dir / "showcases-private.json"
        showcases_file = private_source if private_source.is_file() else data_dir / "showcases.json"
    showcases = load_showcases(showcases_file)
    validate_showcases(showcases)
    public_showcases = [showcase for showcase in showcases if is_public(showcase)]
    public_data = [
        {key: value for key, value in showcase.items() if key not in {"access"}}
        for showcase in public_showcases
    ]
    (data_dir / "showcases.json").write_text(
        json.dumps(public_data, indent=4, ensure_ascii=False) + "\n",
        encoding="utf-8",
        newline="\n",
    )
    template = (root / "showcase.html").read_text(encoding="utf-8")

    wanted = set()
    for showcase in public_showcases:
        output = root / showcase["slug"] / "index.html"
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(
            render_showcase(template, showcase),
            encoding="utf-8",
            newline="\n",
        )
        wanted.add(showcase["slug"].lower())

    for entry in root.iterdir():
        if not entry.is_dir() or not (entry / "index.html").is_file():
            continue
        document = (entry / "index.html").read_text(encoding="utf-8")
        if "data-showcase=" in document and entry.name.lower() not in wanted:
            shutil.rmtree(entry)

    update_404(root, public_showcases)
    public_count = len(wanted)
    private_count = len(showcases) - public_count
    print(f"Generated {public_count} public showcase pages ({private_count} private not published).")


if __name__ == "__main__":
    build_showcase_pages()