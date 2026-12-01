import unittest

from build_seo_pages import render_project


class BuildSeoPagesTests(unittest.TestCase):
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
