"""Install public model weights with SHA-256 verification before loading."""
from pathlib import Path
import hashlib, subprocess,os
root=Path(os.getenv('MODEL_DIR','models'))
root.mkdir(exist_ok=True,parents=True)
mini='https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/main/'
sources=[
 ('tokenizer.json',mini+'tokenizer.json','be50c3628f2bf5bb5e3a7f17b1f74611b2561a3a27eeab05e5aa30f411572037'),
 ('model_quint8_avx2.onnx',mini+'onnx/model_quint8_avx2.onnx','b941bf19f1f1283680f449fa6a7336bb5600bdcd5f84d10ddc5cd72218a0fd21'),
 ('smol.gguf','https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct-GGUF/resolve/main/smollm2-360m-instruct-q8_0.gguf','48ab3034d0dd401fbc721eb1df3217902fee7dab9078992d66431f09b7750201')]
def valid(path,expected):
    if not path.exists(): return False
    with path.open('rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()==expected
for name,url,digest in sources:
    path=root/name
    if valid(path,digest):continue
    temp=root/(name+'.part')
    subprocess.run(['curl','-fL','--retry','3',url,'-o',str(temp)],check=True)
    if not valid(temp,digest):raise SystemExit('Model verification failed: '+name)
    temp.replace(path)
print('Local models verified.')
