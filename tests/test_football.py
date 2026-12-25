"""Run the browser game's dependency-free checks in the existing CI test step."""
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class TestFootball(unittest.TestCase):
    def test_game(self):
        subprocess.run(["node", "--check", "site/play.js"], cwd=ROOT, check=True)
        subprocess.run(["node", "--test", "tests/football.test.js"], cwd=ROOT, check=True)
