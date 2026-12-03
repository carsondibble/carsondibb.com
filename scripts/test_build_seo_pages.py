from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import build_seo_pages
from build_seo_pages import render_project


class BuildSeoPagesTests(unittest.TestCase):
    def test_load_projects_accepts_utf8_bom(self):
        with TemporaryDirectory() as directory:
            projects_file = Path(directory) / "projects.json"
            projects_file.write_bytes(b"\xef\xbb\xbf[]")

            with patch.object(build_seo_pages, "PROJECTS_FILE", projects_file):
                self.assertEqual(build_seo_pages.load_projects(), [])

    def test_configured_cover_is_preserved_when_gallery_photos_exist(self):
        project = {
            "slug": "robotics-competition",
            "title": "Robotics Competition",
            "description": "Photos from the Robotics Competition.",
            "coverFileId": "configured-cover",
        }
        photos = [{"id": "first-gallery-photo", "name": "photo.jpg"}]

        page = render_project(project, photos, api_key_available=True)

        self.assertIn(
            "https://drive.google.com/thumbnail?id=configured-cover&amp;sz=w1000",
            page,
        )
        self.assertIn(
            "https://drive.google.com/thumbnail?id=first-gallery-photo&amp;sz=w1000",
            page,
        )


if __name__ == "__main__":
    unittest.main()
