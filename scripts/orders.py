"""A single-account, fixed-price experiment. No brokerage, network or user data."""
import sqlite3
import tempfile
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from random import Random
from threading import Barrier

PRICE = 35000
INITIAL = 100000


def prepare(path, balance):
    with closing(sqlite3.connect(path)) as db:
        db.executescript("""
        PRAGMA journal_mode = WAL;
        CREATE TABLE account (id INTEGER PRIMARY KEY CHECK(id=1),
                              cash INTEGER NOT NULL CHECK(cash >= 0));
        CREATE TABLE orders (client_key TEXT PRIMARY KEY, quantity INTEGER NOT NULL,
                             result TEXT NOT NULL);
        CREATE TABLE fills (client_key TEXT PRIMARY KEY REFERENCES orders,
                            quantity INTEGER NOT NULL, price INTEGER NOT NULL);
        CREATE TABLE attempts (seq INTEGER PRIMARY KEY, client_key TEXT, quantity INTEGER,
                               outcome TEXT, original TEXT, cash INTEGER, shares INTEGER);
        """)
        db.execute("INSERT INTO account VALUES (1,?)", (balance,))
        db.commit()


def submit(path, key, qty, barrier=None):
    if type(qty) is not int or qty < 1 or not key:
        raise ValueError("A request needs a key and positive integer quantity")
    with closing(sqlite3.connect(path, timeout=20, isolation_level=None)) as db:
        db.execute("PRAGMA foreign_keys = ON")
        if barrier:
            barrier.wait(timeout=10)
        db.execute("BEGIN IMMEDIATE")
        prev = db.execute("SELECT quantity,result FROM orders WHERE client_key=?", (key,)).fetchone()
        if prev:
            outcome = "replay" if prev[0] == qty else "conflict"
            original = prev[1]
        else:
            cost = PRICE * qty
            changed = db.execute("UPDATE account SET cash=cash-? WHERE id=1 AND cash>=?",
                                 (cost, cost)).rowcount
            original = outcome = "filled" if changed == 1 else "insufficient"
            db.execute("INSERT INTO orders VALUES (?,?,?)", (key, qty, outcome))
            if changed:
                db.execute("INSERT INTO fills VALUES (?,?,?)", (key, qty, PRICE))
        db.execute("""INSERT INTO attempts (client_key,quantity,outcome,original,cash,shares)
                      SELECT ?,?,?,?,cash,(SELECT COALESCE(SUM(quantity),0) FROM fills)
                      FROM account WHERE id=1""", (key, qty, outcome, original))
        db.commit()
    return outcome


def simulate(requests, balance=INITIAL, parallel=False):
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp)/"lab.sqlite"
        prepare(path, balance)
        if parallel:
            barrier = Barrier(len(requests))
            with ThreadPoolExecutor(max_workers=len(requests)) as pool:
                tasks = [pool.submit(submit, path, key, qty, barrier) for key, qty in requests]
                for future in tasks:
                    future.result()
        else:
            for key, qty in requests:
                submit(path, key, qty)
        with closing(sqlite3.connect(path)) as db:
            db.row_factory = sqlite3.Row
            def rows(table):
                return [dict(row) for row in db.execute("SELECT * FROM "+table+" ORDER BY rowid")]
            data = {"initial": balance, "price": PRICE, "parallel": parallel,
                    "attempts": rows("attempts"), "orders": rows("orders"), "fills": rows("fills")}
        if len(data["attempts"]) != len(requests) or any(
                a["cash"] + a["shares"] * PRICE != balance for a in data["attempts"]):
            raise RuntimeError("Ledger invariant failed")
        return data


def experiments():
    batch = [(f"ORD-{i:03d}", 1) for i in range(1,251)] * 4
    Random(84).shuffle(batch)
    return {
        "retry": simulate([("A01", 2), ("A01", 2)], parallel=True),
        "change": simulate([("A01", 2), ("A01", 1)]),
        "race": simulate([("A01", 2), ("B02", 2)], parallel=True),
        "batch": simulate(batch, balance=PRICE * 200),
    }
