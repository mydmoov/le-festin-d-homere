import sqlite3
import unittest

from app import get_ranking, majority_order


class RankingTest(unittest.TestCase):
    def test_even_number_uses_lower_grade(self):
        self.assertEqual(majority_order(["divin", "bof"])[0], 4)

    def test_tie_removes_one_median_at_a_time(self):
        first = majority_order(["divin", "bien", "moyen"])
        second = majority_order(["divin", "bien", "bof"])
        self.assertEqual(first[0], second[0])
        self.assertLess(first, second)

    def test_original_grade_only_applies_before_first_vote(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.executescript("""
            CREATE TABLE restaurants (id, name, tier);
            CREATE TABLE votes (restaurant_id, voter, tier);
            INSERT INTO restaurants VALUES (1, 'Mario', 'bof');
        """)
        self.assertEqual(get_ranking(db)[0]["tier"], "bof")
        db.execute("INSERT INTO votes VALUES (1, 'Alice', 'divin')")
        result = get_ranking(db)[0]
        self.assertEqual(result["tier"], "divin")
        self.assertEqual(sum(result["counts"].values()), 1)
