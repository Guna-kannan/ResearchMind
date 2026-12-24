"""Run a tiny, synthetic retrieval sanity check. No provider requests."""
import sys,os,pathlib
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'ai-service'))
os.environ['OPENAI_API_KEY']=''
from main import ask
pages=['The trial used a corpus of twelve articles.','Cosine similarity ranked the retrieval candidates.','Two independent reviewers checked the generated citations.','The system used a threshold of 0.45 for abstention.']
questions=[('How many articles were in the corpus?',1),('Which similarity measure ranked candidates?',2),('Who checked generated citations?',3),('What was the abstention threshold?',4)]
doc=dict(id='demo',name='demo.pdf',chunks=[dict(page=i+1,text=t) for i,t in enumerate(pages)])
scores=[]
for q,gold in questions:
 r=ask(dict(docs=[doc],query=q,mode='Ask'))
 scores.append(int(bool(r['refs']) and r['refs'][0]['page']==gold))
 print(q,'expected',gold,'retrieved',[h['page'] for h in r['refs']],r['ms'],'ms')
print('Synthetic precision@1 and recall@1 (one gold page per query):',sum(scores)/len(scores))
if '--pdf' in sys.argv:
 import pymupdf
 pdf=pymupdf.open()
 for i,t in enumerate(pages):
  p=pdf.new_page()
  p.insert_text((48,70),'ResearchMind  /  Synthetic retrieval example  /  '+str(i+1),fontsize=14)
  p.insert_text((48,140),t)
 pdf.save('evaluation/demo.pdf')
