"""Basic, read-only checks for the static website."""
from pathlib import Path
import re
import sys

root = Path(__file__).resolve().parents[1]
required = (
    "README.md", "index.html", "AGENTS.md",
    ".github/ISSUE_TEMPLATE/task.yml",
    ".github/pull_request_template.md", "scripts/check_site.py",
)
errors = [f"Missing or empty: {p}" for p in required
          if not (root / p).is_file() or not (root / p).stat().st_size]
if (root / "index.html").is_file():
    html = (root / "index.html").read_text(encoding="utf-8-sig")
    patterns = (
        r"^\s*<!doctype\s+html\s*>",
        r"<html\b[^>]*>", r"<head\b[^>]*>", r"</head\s*>",
        r"<title\b[^>]*>\s*[^<]+</title\s*>",
        r"<body\b[^>]*>", r"</body\s*>\s*</html\s*>\s*$",
    )
    for pattern in patterns:
        if not re.search(pattern, html, re.IGNORECASE):
            errors.append(f"Missing HTML structure: {pattern}")
if errors:
    print("\n".join(errors), file=sys.stderr)
    sys.exit(1)
print("Required files and basic HTML structure: OK")
