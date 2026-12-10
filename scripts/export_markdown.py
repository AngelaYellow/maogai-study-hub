import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_STUDY = ROOT / "exports" / "01_三层原话精讲与答案版"
OUT_DRILL = ROOT / "exports" / "02_无答案纯粹刷题卷"


def clean_cloze(s: str) -> str:
    return re.sub(r"\{\{(.+?)\}\}", r"**\1**", s)


def export_all() -> None:
    OUT_STUDY.mkdir(parents=True, exist_ok=True)
    OUT_DRILL.mkdir(parents=True, exist_ok=True)
    files = sorted((ROOT / "content" / "chapters").glob("ch??.json"))

    for fp in files:
        ch = json.loads(fp.read_text(encoding="utf-8"))
        cid = ch["chapter_id"]
        safe_title = re.sub(r'[\\/:*?"<>|]', "", ch["title"])

        # 1. Study + Answer version
        s_lines = [
            f"# {ch['title']}（{ch['pages']}）",
            "",
            "## 一、本章宏观逻辑",
            *[f"{i+1}. {line}" for i, line in enumerate(ch["overview"]["chapter_thesis_lines"])],
            "",
            "## 二、核心定性金句与防雷红线",
        ]
        for dj in ch["overview"]["directory_judgments"]:
            hats = " / ".join(dj["hats"])
            s_lines.append(f"- **{dj['subject']}**（{dj['page_ref']}）：{hats}")
            s_lines.append(f"  - 抓手：{dj['remember']}｜防雷：{dj['dont_confuse']}")
        s_lines.append("")
        s_lines.append("## 三、分目教材原话精讲")
        for n in ch["knowledge_nodes"]:
            s_lines.append(f"### {n['subsection_title']}（{n['pages']}）")
            s_lines.append(f"> 逻辑定位：{n['logic_role']}")
            s_lines.append("")
            for kp in n["knowledge_points"]:
                s_lines.append(f"#### {kp['kp_title']}（{kp.get('priority', '')} · {kp['textbook_loc']}）")
                s_lines.append(f"> 原话：{clean_cloze(kp['verbatim_quote'])}")
                s_lines.append("")

        s_lines.append("## 四、四题型精编题库（含答案与原话解析）")
        d_lines = [f"# {ch['title']} · 四题型刷题卷（无答案）", ""]

        for idx, q in enumerate(ch["questions"], 1):
            t_label = {"single": "单选", "indefinite": "五选不定项", "tf": "判断", "blank": "填空"}[q["type"]]
            head = f"{idx}. 【{t_label} · {q.get('source_label', '')}】{q['stem']}"
            s_lines.append(head)
            d_lines.append(head)
            for k, v in (q.get("options") or {}).items():
                s_lines.append(f"   - {k}. {v}")
                d_lines.append(f"   - {k}. {v}")
            ans_disp = "正确" if (q["type"] == "tf" and q["answer"] == "T") else "错误" if (q["type"] == "tf" and q["answer"] == "F") else q["answer"]
            s_lines.append(f"   - **标准答案**：{ans_disp}")
            s_lines.append(f"   - **原话依据**：{q['verbatim_ref']}")
            s_lines.append(f"   - **避坑解析**：{q['explanation']}")
            s_lines.append("")
            d_lines.append("")

        (OUT_STUDY / f"{cid}_{safe_title}_原话精讲与答案版.md").write_text("\n".join(s_lines), encoding="utf-8")
        (OUT_DRILL / f"{cid}_{safe_title}_刷题卷（无答案）.md").write_text("\n".join(d_lines), encoding="utf-8")
        print(f"[EXPORT] {cid} exported ({len(ch['questions'])} questions)")


if __name__ == "__main__":
    export_all()
