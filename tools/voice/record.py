# record.py <model> <lines.json> <outdir> <part> <parts> [threads]: records what is not there yet; safe to stop and start again
import sys; sys.path.insert(0, sys.argv[1] + '/../dml')
import sys, os, re, json, time, numpy as np, onnxruntime as ort, soundfile as sf
from kokoro_onnx import Kokoro
M, L, O, part, parts = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]); T = int(sys.argv[6]) if len(sys.argv) > 6 else 6
D = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(); TENS = 'x x twenty thirty forty fifty sixty seventy eighty ninety'.split()
two = lambda n: D[n] if n < 20 else TENS[n // 10] + ('-' + D[n % 10] if n % 10 else '')
def year(m):
    n = int(m[0]); a, b = divmod(n, 100); return two(a) + (' hundred' if b == 0 else ' oh ' + D[b] if b < 10 else ' ' + two(b))
SAY = {'Brrr': 'bɹˈɜːː', 'Laennec': 'lɐˈnɛk', 'Blyth': 'blˈaɪθ', 'Shh': 'ʃːː', 'Brr': 'bɹˈɜː', 'Pesse': 'pˈɛsə'}
o = ort.SessionOptions(); o.intra_op_num_threads = T; o.add_session_config_entry('session.intra_op.allow_spinning', '0')
o.enable_mem_pattern = False
k = Kokoro.from_session(ort.InferenceSession(M + '/kokoro-v1.0.onnx', o, providers=[('DmlExecutionProvider', {'device_id': int(os.environ.get('GPU', '0'))}), 'CPUExecutionProvider']), M + '/voices-v1.0.bin'); v = k.get_voice_style('af_heart')
def phon(t):
    t = re.sub(r'\b1[4-9]\d\d\b(?! (years|times|miles|feet))', year, t); out = []
    for bit in re.split(r'\b(' + '|'.join(SAY) + r')\b', t):
        if bit in SAY: out.append(SAY[bit])
        elif bit.strip(): out.append(k.tokenizer.phonemize(bit, 'en-us') if re.search(r'\w', bit) else bit.strip())
    return re.sub(r' ([.,!?])', r'\1', ' '.join(out))
def trim(a, r):
    e = np.abs(a) > 0.012; i = np.flatnonzero(e)
    if not len(i): return a
    a = a[max(0, i[0] - int(0.05 * r)):i[-1] + int(0.16 * r)].copy(); n = int(0.02 * r); a[:n] *= np.linspace(0, 1, n); a[-n:] *= np.linspace(1, 0, n); return a
lines = json.load(open(L, encoding='utf8'))[part::parts]; os.makedirs(O, exist_ok=True); t0 = time.time(); n = 0; total = 0
for l in lines:
    f = f"{O}/{l['id']}.mp3"
    if os.path.exists(f): continue
    a, r = k.create(phon(l['text']), voice=v, speed=0.88, lang='en-us', is_phonemes=True); a = trim(np.asarray(a, dtype=np.float32).squeeze(), r)
    loud = np.sqrt(np.mean(a[np.abs(a) > 0.02] ** 2)) if (np.abs(a) > 0.02).any() else 0.1; a = a * min(0.13 / loud, 0.95 / np.abs(a).max())
    sf.write(f + '.part', a, r, format='MP3', bitrate_mode='VARIABLE', compression_level=0.9); os.replace(f + '.part', f); n += 1; total += len(a) / r
print(part, n, 'clips', round(total), 's of speech in', round(time.time() - t0), 's')
