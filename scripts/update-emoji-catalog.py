# -*- coding: utf-8 -*-
"""Refresh the bundled Unicode 16 emoji catalog and Korean CLDR 46.1 annotations.
Run manually; development and production builds never fetch external data.
"""
import concurrent.futures
import json
from pathlib import Path
import re
import urllib.request

ROOT = Path(__file__).resolve().parent.parent
SOURCES = {
    'emoji': 'https://www.unicode.org/Public/emoji/16.0/emoji-test.txt',
    'ko': 'https://raw.githubusercontent.com/unicode-org/cldr-json/46.1.0/cldr-json/cldr-annotations-full/annotations/ko/annotations.json',
    'derived': 'https://raw.githubusercontent.com/unicode-org/cldr-json/46.1.0/cldr-json/cldr-annotations-derived-full/annotationsDerived/ko/annotations.json',
    'license': 'https://www.unicode.org/license.txt',
}

def fetch(pair):
    key, url = pair
    with urllib.request.urlopen(url, timeout=30) as response:
        return key, response.read().decode('utf-8')

with concurrent.futures.ThreadPoolExecutor() as executor:
    raw = dict(executor.map(fetch, SOURCES.items()))
annotations = {}
for key in ('ko', 'derived'):
    data = json.loads(raw[key])
    annotations.update(next(iter(data.values()))['annotations'])
normalize = lambda value: value.replace('\ufe0f', '')
annotations = {normalize(key): value for key, value in annotations.items()}
groups = {
    'Smileys & Emotion': '표정·감정', 'People & Body': '사람·동작',
    'Animals & Nature': '동물·자연', 'Food & Drink': '음식·음료',
    'Travel & Places': '여행·장소', 'Activities': '활동·취미',
    'Objects': '물건·도구', 'Symbols': '기호', 'Flags': '깃발',
}
entries = []
category = ''
for line in raw['emoji'].splitlines():
    if line.startswith('# group: '):
        category = groups.get(line.removeprefix('# group: '), '')
    if not category or '; fully-qualified' not in line:
        continue
    codes = line.split(';')[0].strip().split()
    # Keep neutral forms so the picker is not dominated by repeated skin tones.
    if any(0x1F3FB <= int(code, 16) <= 0x1F3FF for code in codes):
        continue
    char = ''.join(chr(int(code, 16)) for code in codes)
    english = re.split(r' E[\d.]+ ', line.split('#', 1)[1], maxsplit=1)[1].strip()
    entry = annotations.get(normalize(char), {})
    name = entry.get('tts', [english])[0]
    keywords = ' '.join(dict.fromkeys([english, *entry.get('default', [])]))
    entries.append([char, name, category, keywords])
(ROOT / 'src/lib/emoji-catalog.json').write_text(json.dumps(entries, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
(ROOT / 'public/licenses/unicode.txt').write_text(raw['license'], encoding='utf-8')
print(f'Bundled {len(entries)} Unicode emoji; {sum(1 for _, n, _, _ in entries if any("가" <= ch <= "힣" for ch in n))} Korean labels.')
