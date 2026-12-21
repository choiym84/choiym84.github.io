import sqlite3
import tempfile
import unittest
from pathlib import Path
from scripts.orders import simulate, submit, prepare, INITIAL, PRICE


class TestOrders(unittest.TestCase):
    def test_concurrent_retry_has_single_fill(self):
        result = simulate([("k",2)]*8, parallel=True)
        self.assertEqual(len(result['fills']), 1)
        self.assertEqual([a["outcome"] for a in result["attempts"]], ["filled"]+["replay"]*7)
        self.assertEqual(result["attempts"][-1]["cash"], 30000)

    def test_payload_mismatch(self):
        result = simulate([("k",1),("k",2)])
        self.assertEqual(result["attempts"][-1]["outcome"], "conflict")
        self.assertEqual(result["attempts"][-1]["shares"], 1)

    def test_reject_replayed(self):
        result = simulate([("k",3),("k",3)])
        self.assertEqual(result["fills"], [])
        self.assertEqual(result["attempts"][1]["original"], "insufficient")
        self.assertEqual(result["attempts"][1]["outcome"], "replay")

    def test_only_one_can_spend(self):
        result = simulate([("k",2),("l",2)], parallel=True)
        self.assertEqual([a["outcome"] for a in result["attempts"]], ["filled","insufficient"])
        self.assertEqual(len(result['orders']), 2)

    def test_exact_cash(self):
        result = simulate([("k",1)], balance=PRICE)
        self.assertEqual(result['attempts'][0]['cash'], 0)

    def test_invalid_quantity(self):
        for qty in [0, -1, 0.1, True]:
            with self.assertRaises(ValueError):
                simulate([("x",qty)])

    def test_failure_rolls_back_debit(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp)/"db"
            prepare(path, INITIAL)
            with sqlite3.connect(path) as db:
                db.execute("""CREATE TRIGGER fail BEFORE INSERT ON fills
                              BEGIN SELECT RAISE(ABORT, 'fail'); END""")
            with self.assertRaises(sqlite3.IntegrityError):
                submit(path, "a", 1)
            with sqlite3.connect(path) as db:
                self.assertEqual(db.execute("SELECT cash FROM account").fetchone()[0], INITIAL)
                self.assertEqual(db.execute("SELECT count(*) FROM orders").fetchone()[0], 0)
