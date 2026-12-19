import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def audit_all() -> int:
    files = sorted((ROOT / "content" / "chapters").glob("ch??.json"))
    all_ids = set()
    all_stems = Counter()
    errors = []

    for fp in files:
        ch = json.loads(fp.read_text(encoding="utf-8"))
        ch_id = ch["chapter_id"]
        valid_nodes = {n["node_id"] for n in ch["knowledge_nodes"]}
        valid_kps = {
            kp["kp_id"]
            for n in ch["knowledge_nodes"]
            for kp in n["knowledge_points"]
        }

        for q in ch.get("questions", []):
            qid = q["id"]
            if qid in all_ids:
                errors.append(f"[DUP ID] {qid}")
            all_ids.add(qid)
            all_stems[(q["type"], q["stem"].strip())] += 1

            if q["node_id"] not in valid_nodes:
                errors.append(f"[BAD NODE] {qid} -> {q['node_id']}")
            if q["kp_id"] not in valid_kps:
                errors.append(f"[BAD KP] {qid} -> {q['kp_id']}")

            qt = q["type"]
            ans = q["answer"]
            opts = q.get("options") or {}

            if qt == "single":
                if len(opts) < 4:
                    errors.append(f"[SINGLE OPTS<4] {qid}")
                if len(ans) != 1 or ans not in opts:
                    errors.append(f"[SINGLE BAD ANS] {qid}: {ans}")
            elif qt == "indefinite":
                if list(opts.keys()) not in (["A", "B", "C", "D", "E"], ["A", "B", "C", "D"]):
                    errors.append(f"[INDEF NOT A-D/E] {qid}: {list(opts.keys())}")
                if not ans or any(c not in opts for c in ans) or len(set(ans)) != len(ans):
                    errors.append(f"[INDEF BAD ANS] {qid}: {ans}")
            elif qt == "tf":
                if ans not in ("T", "F"):
                    errors.append(f"[TF BAD ANS] {qid}: {ans}")
            elif qt == "blank":
                blanks = q.get("blanks") or []
                if not blanks:
                    errors.append(f"[BLANK EMPTY] {qid}")
                if not ans.strip():
                    errors.append(f"[BLANK NO ANS] {qid}")
            else:
                errors.append(f"[UNKNOWN TYPE] {qid}: {qt}")

            if not q.get("explanation", "").strip():
                errors.append(f"[NO EXPLANATION] {qid}")

        print(f"[AUDIT] {ch_id}: checked {len(ch.get('questions', []))} questions")

    for (qt, stem), cnt in all_stems.items():
        if cnt > 1:
            errors.append(f"[DUP STEM x{cnt}] ({qt}) {stem[:45]}")

    if errors:
        print(f"\nFOUND {len(errors)} AUDIT ERRORS:")
        for e in errors[:40]:
            print("  ", e)
        return 1

    print(f"\nAUDIT PASSED: {len(all_ids)} total questions, 0 structural/answer errors!")
    return 0


if __name__ == "__main__":
    sys.exit(audit_all())
