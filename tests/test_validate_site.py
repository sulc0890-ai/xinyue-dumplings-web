"""Negative tests use in-memory mutations, never modify the checked-in HTML."""
from pathlib import Path
import re
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from validate_site import validate, check_image


class StaticContracts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = (ROOT / "index.html").read_text(encoding="utf-8-sig")

    def changed(self, old, new):
        self.assertIn(old, self.html, "mutation must affect existing source")
        return self.html.replace(old, new, 1)

    def fails_for(self, html, message):
        errors, _ = validate(html, ROOT)
        self.assertTrue(any(message in error for error in errors), errors)

    def test_live_baseline(self):
        errors, counts = validate(self.html, ROOT)
        self.assertEqual(errors, [])
        self.assertGreaterEqual(counts[0], 2)
        self.assertGreaterEqual(counts[1], 8)
        self.assertGreater(counts[2], 0)

    def test_javascript_syntax_error(self):
        self.fails_for(re.sub(r"(<script\b[^>]*>)", r"\1 const = ", self.html, count=1),
                       "JavaScript syntax")

    def test_inline_image_base64_rejected(self):
        self.fails_for(self.changed("data:image/webp;base64,", "data:image/webp;base64,%"), "image:")

    def test_valid_base64_wrong_image_type_rejected(self):
        altered = re.sub(r"data:image/webp;base64,[A-Za-z0-9+/=]+",
                         "data:image/webp;base64,bm90LWEtV2ViUA==", self.html, count=1)
        self.fails_for(altered, "image:")

    def test_webp_invalid_riff(self):
        self.assertFalse(check_image(b"RIFF0000WEBP", "webp"))

    def test_missing_hash_target(self):
        self.fails_for(re.sub(r'href="#[^"]+"', 'href="#invalid-anchor"', self.html, count=1),
                       "missing anchor")

    def test_mismatched_tab_target(self):
        self.fails_for(self.changed('aria-controls="panel-chicken"', 'aria-controls="panel-beef"'),
                       "SKU tab points at a different product")

    def test_mismatched_card_detail(self):
        # Two swapped details preserve preceding count checks while breaking the association.
        s = self.html.replace('data-dish="chicken"', 'data-dish="temporary-key"', 1)
        s = s.replace('data-dish="beef"', 'data-dish="chicken"', 1)
        s = s.replace('data-dish="temporary-key"', 'data-dish="beef"', 1)
        self.fails_for(s, "SKU card detail button points at a different product")

    def test_mismatched_catalogue_name(self):
        s = re.sub(r"""(\bname\s*:\s*["'])([^"']+)(["'])""", r"\1changed SKU name\3", self.html, count=1)
        self.assertNotEqual(s, self.html)
        self.fails_for(s, "SKU name differs")

    def test_mismatched_js_catalogue(self):
        s = re.sub(r"(?m)^(\s*)chicken(\s*:\s*\{)", r"\1unknown\2", self.html, count=1)
        self.fails_for(s, "SKU JS catalogue keys")


if __name__ == "__main__":
    unittest.main()
