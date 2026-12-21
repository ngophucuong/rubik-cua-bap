"""File nghe thử để bố mẹ chọn giọng cô (chạy trong GitHub Actions, lỗi thì bỏ qua).
Ghi ra public/voice/so-sanh/<giong>-<n>.mp3"""
import os, subprocess, sys, urllib.request

OUT = 'public/voice/so-sanh'
SAMPLES = ['Hai màu ở cạnh, ba màu ở góc.', 'Trắng nhìn trắng, xanh nhìn xanh. Lật thì ra, vào lại từ phía kia.', 'Con tự xoay Rubik ảo nhé!']
os.makedirs(OUT, exist_ok=True)

def try_(name, fn):
    try:
        fn(); print('ok', name)
    except Exception as e:
        print('lỗi', name, e, file=sys.stderr)

def gtts():
    from gtts import gTTS
    for i, t in enumerate(SAMPLES, 1):
        gTTS(t, lang='vi').save(f'{OUT}/google-{i}.mp3')

def piper():
    base = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/vi/vi_VN/vais1000/medium/vi_VN-vais1000-medium.onnx'
    for suf in ('', '.json'):
        if not os.path.exists('/tmp/vais' + suf):
            urllib.request.urlretrieve(base + suf, '/tmp/vais.onnx' + suf)
    for i, t in enumerate(SAMPLES, 1):
        subprocess.run(['piper', '--model', '/tmp/vais.onnx', '--output_file', '/tmp/p.wav'], input=t.encode(), check=True)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/p.wav', '-b:a', '64k', f'{OUT}/piper-{i}.mp3'], check=True)

try_('google', gtts)
try_('piper', piper)
