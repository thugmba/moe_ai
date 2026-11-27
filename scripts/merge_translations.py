#!/usr/bin/env python3
import json
import os
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
translate_dir = root / 'data/translate'

merged = {}
for i in range(4):
    path = translate_dir / f'batch_{i}_ko.json'
    if not path.exists():
        print(f"Error: {path} does not exist yet.", file=sys.stderr)
        sys.exit(1)
    with open(path, 'r', encoding='utf-8') as f:
        data = json.load(f)
        if isinstance(data, list):
            for item in data:
                merged[item['id']] = item.get('nameKo') or item.get('name_ko') or item.get('ko')
        elif isinstance(data, dict):
            for k, v in data.items():
                if isinstance(v, dict):
                    merged[k] = v.get('nameKo') or v.get('ko') or v.get('name_ko')
                else:
                    merged[k] = v

print(f"Loaded {len(merged)} translated project titles.")

# Check projects_data.json
with open(root / 'projects_data.json', 'r', encoding='utf-8') as f:
    pj = json.load(f)

missing = []
for p in pj:
    pid = p['id']
    if pid not in merged or not merged[pid]:
        missing.append(pid)
    else:
        p['nameKo'] = merged[pid].strip()

if missing:
    print(f"Error: {len(missing)} project IDs missing Korean translation: {missing[:5]}", file=sys.stderr)
    sys.exit(1)

# Write updated projects_data.json
with open(root / 'projects_data.json', 'w', encoding='utf-8') as f:
    json.dump(pj, f, ensure_ascii=False, indent=2)

# Write updated data/projects_data.js
js_code = "window.TPR_PROJECTS=" + json.dumps(pj, ensure_ascii=False, separators=(',', ':')) + ";\n"
with open(root / 'data/projects_data.js', 'w', encoding='utf-8') as f:
    f.write(js_code)

# Also update data/tpr_ai_projects_113_114.json if appropriate
tpr_path = root / 'data/tpr_ai_projects_113_114.json'
if tpr_path.exists():
    with open(tpr_path, 'r', encoding='utf-8') as f:
        tpr = json.load(f)
    for r in tpr:
        if r['id'] in merged:
            r['projectNameKo'] = merged[r['id']].strip()
    with open(tpr_path, 'w', encoding='utf-8') as f:
        json.dump(tpr, f, ensure_ascii=False, indent=2)

print("Successfully merged Korean translations into projects_data.json, data/projects_data.js, and data/tpr_ai_projects_113_114.json!")
