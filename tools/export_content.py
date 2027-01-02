"""영어 내용을 검수용 CSV로 내보낸다. Node로 게임 파일의 ENG 데이터를 읽는다.
Run:  python tools/export_content.py
"""
import csv, json, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
html = (ROOT / "www" / "index.html").read_text(encoding="utf-8")
start = html.index("const ENG = [")
end = html.index("/* ---------- 단계별 해금", start)
out = subprocess.run(["node", "-"], input=html[start:end] + "\nprocess.stdout.write(JSON.stringify(ENG.map(g => Object.assign(g, { units: g.units.map(u => Object.assign(u, { meta: engMeta(u) })) }))));",
                     capture_output=True, check=True, encoding="utf-8").stdout
rows, meta = [], {}
for st in json.loads(out):
    for u in st["units"]:
        base = [st["name"], u["t"]]
        meta[u["t"]] = u["meta"]
        for w in u.get("w", []):
            rows.append(base + ["단어", w[0], w[1], "", ""])
        for x in u.get("s", []):
            rows.append(base + ["문장", x[0], x[1], "", ""])
        for x in u.get("b", []):
            rows.append(base + ["빈칸", x[0], x[3], x[1], " / ".join(x[2])])
        for x in u.get("talk", []):
            rows.append(base + ["대화", x[0], x[3], x[1], " / ".join(x[2])])
        for x in u.get("r", []):
            rows.append(base + ["읽기", x["p"] + " Q: " + x["q"], x["k"], x["a"], " / ".join(x["o"])])
        for x in u.get("d", []):
            rows.append(base + ["회화", x[0], x[1], x[2] + " (" + x[3] + ")", " / ".join(x[4])])
# 게임과 이야기에 따로 들어 있는 문장도 함께 내보낸다
def chunk(start_mark, end_mark, expr, stubs=""):
    i = html.index(start_mark)
    j = html.index(end_mark, i)
    code = stubs + html[i:j] + f"\nprocess.stdout.write(JSON.stringify({expr}));"
    return json.loads(subprocess.run(["node", "-"], input=code, capture_output=True, check=True, encoding="utf-8").stdout)
for level, items in chunk("const EG_TRAIN = {", "function egTrain", "EG_TRAIN").items():
    for en, ko in items:
        rows.append(["게임", "문장 기차 " + level, "문장", en, ko, "", ""])
for st in chunk("const STORIES = {", "function egStory", "Object.values(STORIES)"):
    for sc in st["scenes"].values():
        rows.append(["게임", "이야기 극장 " + st["t"], "이야기", sc["en"], sc["k"], "", ""])
        for c in sc["c"]:
            rows.append(["게임", "이야기 극장 " + st["t"], "선택지", c[0], c[1], "", ""])
stubs = "const egAlphabet=0,egCatch=0,egCafe=0,egJungle=0,egTrain=0,egSpeak=0;"
for i, ch in enumerate(chunk("const SAGA_WHO = {", "const SAGA_TREE", "SAGA", stubs), 1):
    for line in ch["before"] + ch["after"]:
        rows.append(["이야기 모험", f"{i}장 {ch['t']}", "대사", line[1], line[2], "", ""])
    a = ch["ask"]
    rows.append(["이야기 모험", f"{i}장 {ch['t']}", "대답", a["q"], a["k"], a["a"], " / ".join(a["o"])])
# 단어 산책길: 단계별 주제 단어
i = html.index("const WORD_TRAIL = {")
trail = subprocess.run(["node", "-"], input=html[i:html.index("\n};", i) + 3] + "\nprocess.stdout.write(JSON.stringify(WORD_TRAIL));", capture_output=True, check=True, encoding="utf-8").stdout
NAME = {"2": "3~4학년", "3": "5~6학년", "6": "중학교", "7": "고등학교", "8": "수능 대비"}
for si, text in json.loads(trail).items():
    for line in text.split("\n"):
        head, body = line.split("|")
        for x in body.split(";"):
            rows.append([NAME[si], "단어 산책길 " + head.split(" ", 1)[1], "산책길 단어", *x.split("=", 1), "", ""])
i = html.index("const TRAIL_EX = {")
exs = subprocess.run(["node", "-"], input=html[i:html.index("\n};", i) + 3] + "\nprocess.stdout.write(JSON.stringify(TRAIL_EX));", capture_output=True, check=True, encoding="utf-8").stdout
for si, text in json.loads(exs).items():
    themes = json.loads(trail)[si].split("\n")
    for line, th in zip(text.split("\n"), themes):
        for x in line.split("¶"):
            rows.append([NAME[si], "단어 산책길 " + th.split("|")[0].split(" ", 1)[1], "산책길 예문", *x.split("|"), "", ""])
path = ROOT / "docs" / "content_review.csv"
with path.open("w", encoding="utf-8-sig", newline="") as f:
    w = csv.writer(f)
    w.writerow(["단계", "레슨", "카테고리", "권장 나이", "학습 목표", "유형", "영어", "뜻", "정답", "오답", "검수 결과", "수정 제안"])
    for r in rows:
        m = meta.get(r[1], ["", "", ""])
        w.writerow(r[:2] + list(m) + r[2:])
print(path, len(rows))
