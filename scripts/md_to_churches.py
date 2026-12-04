"""배포 교회 49곳(교단·교회명)을 data/churches.json 으로 만든다. 연락처 등 개인정보는 넣지 않는다.
사용법: python3 scripts/md_to_churches.py [주소록_메모추가.md 경로]
"""
import json, pathlib, re, sys

here = pathlib.Path(__file__).resolve().parent.parent
src = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else here.parent / '서천군기독교연합회_교회주소록_메모추가.md'
groups, cur = [], None
for line in src.read_text(encoding='utf-8').splitlines():
    m = re.match(r'^## (.+)$', line)
    if m:
        name = m.group(1).strip()
        cur = None if name == '참고' else {'denom': name, 'churches': []}
        if cur: groups.append(cur)
        continue
    if cur and line.startswith('| ') and not line.startswith('| 교회명') and not line.startswith('|---'):
        cur['churches'].append(line.split('|')[1].strip() + '교회')
out = here / 'data' / 'churches.json'
out.write_text(json.dumps(groups, ensure_ascii=False, indent=1), encoding='utf-8')
print(sum(len(g['churches']) for g in groups), 'churches,', len(groups), 'denoms →', out)
