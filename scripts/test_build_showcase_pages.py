import json
import tempfile
import unittest
from pathlib import Path

from build_showcase_pages import build_showcase_pages
from build_pretty_urls import build_pretty_urls


TEMPLATE = """<!doctype html>
<html lang="en">
  <head>
    <meta name="description" content="" />
    <title>Photo Showcase | Carson Dibb</title>
    <link rel="icon" type="image/png" href="/assets/images/favicon.png" />
  </head>
  <body>
    <nav class="sidebar-links"><a href="gallery.html">Gallery</a></nav>
    <main class="showcase-main">
      <nav class="breadcrumbs"><ol><li aria-current="page" data-showcase-crumb>Showcase</li></ol></nav>
      <h1 data-showcase-title>SHOWCASE</h1>
    </main>
  </body>
</html>
"""


class BuildShowcasePagesTests(unittest.TestCase):
    def make_site(self, root):
        (root / "assets" / "data").mkdir(parents=True)
        (root / "showcase.html").write_text(TEMPLATE, encoding="utf-8")
        (root / "index.html").write_text("<html><head></head><body></body></html>", encoding="utf-8")
        (root / "gallery.html").write_text("<html><head></head><body></body></html>", encoding="utf-8")
        (root / "404.html").write_text(
            "<html><head></head><body><script>// placeholder</script>\n    <!-- Google Tag Manager -->\n  </body></html>",
            encoding="utf-8",
        )
        (root / "assets" / "data" / "showcases.json").write_text(
            json.dumps(
                [
                    {
                        "slug": "BearLakePhotoshoot",
                        "title": "Bear Lake Photoshoot",
                        "folderUrl": "https://drive.google.com/drive/folders/1Tfum6LN8VjOXXKkahyDECy7cuBYqu6r7?usp=sharing",
                    }
                ]
            ),
            encoding="utf-8",
        )

    def test_generates_per_showcase_page_from_template(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.make_site(root)

            build_showcase_pages(root)

            page = (root / "BearLakePhotoshoot" / "index.html").read_text(encoding="utf-8")
            self.assertIn('<main class="showcase-main" data-showcase="BearLakePhotoshoot">', page)
            self.assertIn("<h1 data-showcase-title>Bear Lake Photoshoot</h1>", page)
            self.assertIn("<title>Bear Lake Photoshoot | Carson Dibb</title>", page)
            self.assertIn('<link rel="canonical" href="https://www.carsondibb.com/BearLakePhotoshoot/" />', page)
            self.assertNotIn("Showcase</a>", page)

    def test_removes_stale_showcase_pages(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.make_site(root)
            build_showcase_pages(root)
            stale = root / "OldShowcase"
            stale.mkdir()
            (stale / "index.html").write_text(
                '<main class="showcase-main" data-showcase="OldShowcase">', encoding="utf-8"
            )

            build_showcase_pages(root)

            self.assertFalse(stale.exists())
            self.assertTrue((root / "BearLakePhotoshoot" / "index.html").is_file())

    def test_private_showcases_are_not_published(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.make_site(root)
            (root / "assets" / "data" / "showcases.json").write_text(
                json.dumps(
                    [
                        {
                            "slug": "BearLakePhotoshoot",
                            "title": "Bear Lake Photoshoot",
                            "folderUrl": "https://drive.google.com/drive/folders/1Tfum6LN8VjOXXKkahyDECy7cuBYqu6r7?usp=sharing",
                            "access": "public",
                        },
                        {
                            "slug": "SecretShoot",
                            "title": "Secret Shoot",
                            "folderUrl": "https://drive.google.com/drive/folders/1Tfum6LN8VjOXXKkahyDECy7cuBYqu6r7?usp=sharing",
                            "access": "private",
                        },
                    ]
                ),
                encoding="utf-8",
            )

            build_showcase_pages(root)

            self.assertTrue((root / "BearLakePhotoshoot" / "index.html").is_file())
            self.assertFalse((root / "SecretShoot" / "index.html").is_file())
            not_found = (root / "404.html").read_text(encoding="utf-8")
            self.assertIn("bearlakephotoshoot", not_found)
            self.assertNotIn("secretshoot", not_found.lower())

    def test_pretty_urls_rewrites_showcase_navigation(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.make_site(root)
            build_showcase_pages(root)

            build_pretty_urls(root)

            page = (root / "BearLakePhotoshoot" / "index.html").read_text(encoding="utf-8")
            self.assertIn('<base href="/" />', page)
            self.assertIn('href="/gallery/"', page)
            self.assertNotIn('meta http-equiv="refresh"', page)
            self.assertEqual(
                TEMPLATE,
                (root / "showcase.html").read_text(encoding="utf-8"),
            )

    def test_vault_page_gets_a_clean_route(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.make_site(root)
            (root / "vault.html").write_text(
                '<html><head><title>Vault</title></head><body><a href="gallery.html">Gallery</a><main data-gate></main></body></html>',
                encoding="utf-8",
            )
            build_showcase_pages(root)

            build_pretty_urls(root)

            vault = (root / "vault" / "index.html").read_text(encoding="utf-8")
            self.assertIn('<base href="/" />', vault)
            self.assertIn('href="/gallery/"', vault)
            self.assertIn("data-gate", vault)
            self.assertIn(
                'content="0;url=/vault/"',
                (root / "vault.html").read_text(encoding="utf-8"),
            )

            not_found = (root / "404.html").read_text(encoding="utf-8")
            self.assertIn('["/vault", "/vault/"]', not_found)
            self.assertIn('["/showcase-admin", "/vault/"]', not_found)


if __name__ == "__main__":
    unittest.main()
