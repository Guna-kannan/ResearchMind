import os,sys,pathlib
os.environ.update(LOCAL_LLM='1',DENSE='1')
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'ai-service'))
from main import ask
docs=[dict(id=str(i),name=f'Example {i}',chunks=[dict(page=1,text=t)]) for i,t in enumerate(['The authors used a survey of 20 students. A limitation was the small sample size.','The authors interviewed 12 teachers. A limitation was geographic coverage.'])]
for mode in ['Ask','Summary','Compare','Gaps']:
 r=ask(dict(docs=docs if mode=='Compare' else docs[:1],query='How many students participated?' if mode=='Ask' else '',mode=mode))
 print(mode,r['ms'],[x['text'] for x in r['lines']],flush=True)
 assert r['tokens'] and r['lines']
 assert all(x['quote'] in r['refs'][x['source']-1]['text'] for x in r['lines'])
