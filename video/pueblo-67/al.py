import numpy as np,subprocess,json
from faster_whisper import WhisperModel
a=np.frombuffer(subprocess.run('ffmpeg -loglevel error -i voz.wav -ac 1 -ar 16000 -f f32le -'.split(),capture_output=True).stdout,np.float32)
w=[(x.word.strip(),round(x.start,2),round(x.end,2)) for g in WhisperModel('small',compute_type='int8',cpu_threads=4).transcribe(a,language='es',word_timestamps=True,beam_size=5)[0] for x in g.words]
json.dump(w,open('w.json','w'),ensure_ascii=False);print(' '.join(f'{x}@{b}' for x,b,c in w))
