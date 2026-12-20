"""Offline tests. Never call a Docker daemon."""

import runpy
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

guard = runpy.run_path(str(Path(__file__).with_name("scentory-disk.py")))[
    "main"
].__globals__
ids = ["sha256:" + format(i, "064x") for i in range(20)]
now = 10**17


class Disk(unittest.TestCase):
    def setUp(self):
        fixture = patch.dict(
            guard, docker=Mock(side_effect=AssertionError("unexpected Docker request"))
        )
        fixture.start()
        self.addCleanup(fixture.stop)

    def test_threshold(self):
        guard["docker"] = Mock(return_value="")
        for free, inodes, allowed in [
            (6 * 2**30 - 1, 40000, False),
            (6 * 2**30, 29999, False),
            (6 * 2**30, 30000, True),
        ]:
            guard["space"] = lambda d: (free, inodes)
            with patch("subprocess.Popen", side_effect=LookupError("launch")) as launch:
                with self.assertRaises(LookupError if allowed else RuntimeError):
                    guard["run_build"]("test", "/")
                self.assertEqual(launch.called, allowed)

    def test_retention(self):
        db = {k: dict(seen=i + 1, healthy=i + 1) for i, k in enumerate(ids[:10])}
        db[ids[2]]["seen"] = now - 1
        self.assertEqual(
            guard["plan"](db, ids[9], ids[8], {ids[1]}, set(ids) - {ids[3]}, now),
            [ids[0], ids[4], ids[5]],
        )
        stages = {
            k: ["build" if i < 8 else "ci", i + 1] for i, k in enumerate(ids[:13])
        }
        stages[ids[9]][1] = now - 1
        self.assertCountEqual(
            guard["stage_plan"](stages, {ids[0]}, set(ids) - {ids[1]}, now),
            ids[2:5] + [ids[8], ids[10]],
        )

    def test_parser(self):
        steps = [
            "Step 1/5 : RUN npm ci --no-audit",
            " ---> Using cache",
            " ---> abcdef012345",
            "Step 2/5 : RUN npm run build && rm -rf .next/cache",
            " ---> 123456789abc",
            "Step 3/5 : RUN npm ci",
            " ---> ffffffffffff",
            "Step 4/5 : COPY . .",
            " ---> aaaaaaaaaaaa",
        ]
        self.assertEqual(
            guard["build_steps"](steps), {"123456789abc": "build", "ffffffffffff": "ci"}
        )

    def test_history(self):
        calls = []

        def fake(*args):
            if args[:2] == ("image", "ls"):
                return "" if args[-1] == "scentory-history" else "\n".join(ids)
            calls.append(args)

        guard.update(
            load=lambda: {k: dict(healthy=i, seen=i) for i, k in enumerate(ids[:8])},
            active=lambda: ids[8],
            tagged=lambda: ids[8],
            docker=fake,
            save=lambda data: None,
        )
        guard["history"]()
        self.assertEqual(
            calls,
            [
                ("image", "tag", ids[8 - n], f"scentory-history:rollback-{n}")
                for n in (3, 2, 1)
            ],
        )

    def test_skip_changed_and_stopped(self):
        calls = []
        guard.update(
            read_stages=lambda: {k: ["build", i + 1] for i, k in enumerate(ids[:8])},
            save_stages=lambda data: None,
            active=lambda: ids[9],
            tagged=lambda: ids[9],
            used=lambda: {ids[0]},
            dangling=lambda: set(ids),
            untagged=lambda k: k != ids[1],
            stage_type=lambda k: "ci" if k == ids[2] else "build",
            docker=lambda *a: calls.append(a),
        )
        guard["stage_collect"](True, ids[9], ids[9])
        self.assertCountEqual(
            calls, [("image", "rm", "--no-prune", k) for k in ids[3:5]]
        )


if __name__ == "__main__":
    unittest.main()
