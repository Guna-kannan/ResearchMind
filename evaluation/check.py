import pymupdf, httpx,uuid,time
base='http://127.0.0.1:3000/api/'
c=httpx.Client(base_url=base,timeout=40,trust_env=False)
for _ in range(60):
 try:
  if c.get('health').is_success: break
 except httpx.ConnectError: pass
 time.sleep(1)
def account():
 r=c.post('session',json=dict(email=str(uuid.uuid4())+'@example.org',password=str(uuid.uuid4()),register=True))
 c.headers['authorization']='Bearer '+r.json()['token']
 return c.headers['authorization']
a=account()
pdf=pymupdf.open()
pdf.new_page().insert_text((50,80),'The sample contains twelve articles.')
pdf.new_page().insert_text((50,80),'The retrieval method used cosine similarity.')
raw=pdf.tobytes()
r=c.post('papers',files={'file':('example.pdf',raw)})
print(r.text,flush=True)
id=r.json()['id']
assert c.post('papers',files={'file':('bad.pdf',b'invalid')}).status_code==422
def ask(q):return c.post('ask',json=dict(ids=[id],query=q,mode='Ask'))
r=ask('Which retrieval method?')
print(r.text,flush=True)
assert r.json()['refs'][0]['page']==2 and r.json()['lines']
assert not ask('xylophone').json()['lines']
account()
assert not c.get('papers').json() and ask('method').status_code==404
c.headers['authorization']=a
c.delete('papers/'+id)
assert not c.get('history').json()
print('API checks passed',flush=True)
if __name__=='__main__' and not __import__('os').getenv('API_ONLY'):
 from playwright.sync_api import sync_playwright
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=__import__('os').getenv('CHROME_BIN'))
  t=b.new_page()
  t.set_default_timeout(10000)
  t.on('pageerror',lambda e: print(e))
  t.goto(base[:-4])
  t.locator('[type=email]').fill(str(uuid.uuid4())+'@example.org')
  t.locator('[type=password]').fill('example-pass')
  t.get_by_text('Create account',exact=False).first.click()
  t.locator('[type=file]').set_input_files(dict(name='example.pdf',mimeType='application/pdf',buffer=raw))
  t.get_by_text('example.pdf',exact=True).wait_for()
  t.locator('textarea').fill('Which retrieval method?')
  t.get_by_text('Ask ↑').click()
  t.locator('.cite').click()
  assert 'cosine similarity' in t.locator('.shade').inner_text()
  t.get_by_text('Close ×').click()
  t.screenshot(path='/tmp/rm.png',full_page=True)
  print('Browser passed')
  b.close()
