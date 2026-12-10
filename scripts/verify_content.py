import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BOOK_DIR = ROOT.parent / "毛概知识库"


def norm(s: str) -> str:
    return re.sub(r"\[\^\d+\]|\[\d+\]|[\s\*\(\)（）“”\"'‘’—\-\u3000#<>《》「」、，。；：！？,.;:!?·]+", "", s)


def verify_all() -> int:
    manifest_doc = json.loads((ROOT / "content" / "chapters_manifest.json").read_text(encoding="utf-8"))
    chapters = manifest_doc.get("chapters", manifest_doc)
    book_map = {m["id"]: m["book_file"] for m in chapters}
    files = sorted((ROOT / "content" / "chapters").glob("ch??.json"))

    if not files:
        print("No chapter JSON files found.")
        return 1

    total_issues = 0

    for fp in files:
        ch_id = fp.stem
        book_filename = book_map[ch_id]
        ch = json.loads(fp.read_text(encoding="utf-8"))
        book = (BOOK_DIR / book_filename).read_text(encoding="utf-8")
        book_norm = norm(book)

        kps = [kp for n in ch["knowledge_nodes"] for kp in n["knowledge_points"]]
        matched = 0
        mismatches = []

        for kp in kps:
            q = re.sub(r"\{\{|\}\}", "", kp["verbatim_quote"])
            chunks = [c.strip() for c in re.split(r"……|\.\.\.", q) if len(norm(c)) >= 8]
            all_ok = True
            for c in chunks:
                cn = norm(c)
                # Check sliding anchor of 16 chars (or full chunk if shorter)
                probe = cn[:16]
                tail_probe = cn[-14:] if len(cn) >= 14 else cn
                if probe not in book_norm or tail_probe not in book_norm:
                    all_ok = False
                    mismatches.append((kp["kp_id"], kp["textbook_loc"], c[:50]))
            if all_ok:
                matched += 1

        qs = ch.get("questions", [])
        type_dist = Counter(q.get("type") for q in qs)
        src_dist = Counter(q.get("source") for q in qs)
        missing_vref = [q["id"] for q in qs if not q.get("verbatim_ref")]
        missing_kp = [q["id"] for q in qs if not q.get("kp_id")]

        # Verify question verbatim_ref against book (skipping explicit external/history extension items)
        q_vref_mismatches = []
        for q in qs:
            if q.get("verbatim_status") == "史实关联拓展":
                continue
            vr = q.get("verbatim_ref", "")
            chunks = [c.strip() for c in re.split(r"……|\.\.\.", vr) if len(norm(c)) >= 10]
            for c in chunks:
                cn = norm(c)
                if cn[:14] not in book_norm:
                    q_vref_mismatches.append((q["id"], c[:40]))

        print(
            f"[{ch_id}] nodes={len(ch['knowledge_nodes'])} kps={len(kps)} | "
            f"verbatim_kp={matched}/{len(kps)} | qs={len(qs)} "
            f"(single={type_dist['single']} tf={type_dist['tf']} blank={type_dist['blank']} indef={type_dist['indefinite']}) | "
            f"src={dict(src_dist)}"
        )

        if mismatches or missing_vref or missing_kp or q_vref_mismatches:
            total_issues += 1
            for m in mismatches[:10]:
                print("   [KP QUOTE MISMATCH]", m)
            for m in q_vref_mismatches[:10]:
                print("   [Q VERBATIM MISMATCH]", m)
            if missing_vref:
                print("   [MISSING VREF]", missing_vref[:10])
            if missing_kp:
                print("   [MISSING KP_ID]", missing_kp[:10])

    print(f"\nVerified {len(files)} chapters. Chapters with warnings: {total_issues}")
    return total_issues


if __name__ == "__main__":
    sys.exit(verify_all())
