"""Thu sẵn giọng cô cho các câu cố định: giọng nữ miền Bắc của Google Dịch (gTTS), anh Cường chọn 21/12.
Câu nào Google lỗi thì thu bằng edge-tts (vi-VN-HoaiMyNeural) để không thiếu.
Chạy trong GitHub Actions trước khi build. Thiếu mạng hoặc lỗi thì bỏ qua: app tự dùng giọng máy.
File đặt tên theo khoá câu nên câu cũ không phải thu lại (có cache)."""
import asyncio, hashlib, json, os, re, shutil, sys

ENGINE = 'gtts-vi'
VOICE = 'vi-VN-HoaiMyNeural'
RATE = '-8%'
PITCH = '+4Hz'
OUT = 'public/voice'

def key(seg: str) -> str:
    # PHẢI giống voiceKey() trong src/voiceSegments.ts
    s = re.sub(r'\s+', ' ', seg).strip()
    s = re.sub(r'[.!?…,:;]+$', '', s).strip()
    return s.lower()

def speakable(seg: str) -> str:
    s = seg.replace('⭐', ' ngôi sao ').replace('🏠', ' nhà ').replace('×2', ' hai lần ')
    s = re.sub(r'[\U0001F300-\U0001FAFF\u2600-\u27BF\u2190-\u21FF\u2B00-\u2BFF\uFE0F]', ' ', s)
    s = s.replace('–', ',')
    return re.sub(r'\s+', ' ', s).strip()

def fname(k: str) -> str:
    return hashlib.sha1(f'{ENGINE}|{k}'.encode()).hexdigest()[:14] + '.mp3'

async def main():
    import edge_tts
    os.makedirs(OUT, exist_ok=True)
    lines = []
    for f in ('scripts/voice-lines.txt', 'scripts/voice-extra.txt', 'scripts/voice-lesson.txt'):
        if os.path.exists(f):
            lines += [l.strip() for l in open(f, encoding='utf-8') if l.strip()]
    index, todo = {}, []
    for l in lines:
        k = key(l)
        t = speakable(l)
        if not k or len(t) < 2:
            continue
        fn = fname(k)
        index[k] = fn
        if not os.path.exists(os.path.join(OUT, fn)) and all(fn != x for _, x in todo):
            todo.append((t, fn))
    print(f'{len(index)} câu, cần thu mới {len(todo)}')
    sem = asyncio.Semaphore(6)
    fails = 0
    gfail = 0
    from gtts import gTTS
    import time
    def google(t, path):
        nonlocal gfail
        for attempt in range(4):
            try:
                gTTS(t, lang='vi').save(path)
                if os.path.getsize(path) > 500:
                    return True
            except Exception as e:  # noqa
                time.sleep(2 * (attempt + 1))
        gfail += 1
        return False
    async def edge(t, fn):
        nonlocal fails
        async with sem:
            for attempt in range(3):
                try:
                    await edge_tts.Communicate(t, VOICE, rate=RATE, pitch=PITCH).save(os.path.join(OUT, fn))
                    if os.path.getsize(os.path.join(OUT, fn)) > 500:
                        return
                except Exception as e:  # noqa
                    await asyncio.sleep(1 + attempt)
            fails += 1
            try: os.remove(os.path.join(OUT, fn))
            except OSError: pass
    left = []
    for i, (t, fn) in enumerate(todo):
        if not google(t, os.path.join(OUT, fn)):
            left.append((t, fn))
        time.sleep(0.25)
    print(f'Google lỗi {gfail} câu, thu bù bằng Hoài My')
    await asyncio.gather(*(edge(t, fn) for t, fn in left))
    index = {k: v for k, v in index.items() if os.path.exists(os.path.join(OUT, v))}
    # xoá file cũ không còn dùng
    keep = set(index.values()) | {'index.json'}
    for f in os.listdir(OUT):
        if f not in keep and not f.startswith('mau-'):
            os.remove(os.path.join(OUT, f))
    json.dump({'voice': ENGINE, 'files': index}, open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    # 3 file mẫu có tên dễ nhớ để bố mẹ nghe thử
    samples = ['Hai màu ở cạnh, ba màu ở góc.', 'Trắng nhìn trắng, xanh nhìn xanh. Lật thì ra, vào lại từ phía kia.', 'Con tự xoay Rubik ảo nhé!']
    for i, t in enumerate(samples, 1):
        if not google(speakable(t), os.path.join(OUT, f'mau-{i}.mp3')):
            await edge(speakable(t), f'mau-{i}.mp3')
    print(f'xong: {len(index)} file, lỗi {fails}')

try:
    asyncio.run(main())
except Exception as e:
    print('Không thu được giọng (app sẽ dùng giọng máy):', e, file=sys.stderr)
