"""Licitações abertas no Paraguai (DNCP, API pública OCDS): processos com entrega de ofertas a partir de hoje. Roda no GitHub Actions todo dia."""
import json,urllib.request,os,datetime,time
OUT=os.path.join(os.path.dirname(__file__),'..','data','licitacoes.json')
B='https://www.contrataciones.gov.py/datos/api/v3/doc'
def get(u):
    for i in range(3):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0 (portal-compradores)'}),timeout=90))
        except Exception as e: time.sleep(3);err=e
    raise err
hoje=datetime.date.today().isoformat()
recs=[];page=1
while True:
    d=get(f'{B}/search/processes?fecha_desde={hoje}&tipo_fecha=entrega_ofertas&items_per_page=100&page={page}')
    recs+=d.get('records',[]);pg=d.get('pagination') or {}
    if page>=pg.get('total_pages',1): break
    page+=1
out=[]
for r in recs:
    try:
        rel=sorted(r['releases'],key=lambda x:x['date'])[-1];x=get(rel['url']);x=x['releases'][0] if 'releases' in x else x
        t=x.get('tender') or {};end=(t.get('tenderPeriod') or {}).get('endDate') or ''
        if end[:10]<hoje: continue
        it=[[(i.get('classification') or {}).get('id',''),(i.get('classification') or {}).get('description') or i.get('description',''),i.get('quantity'),(i.get('unit') or {}).get('name','')] for i in t.get('items',[])]
        seen=set();items=[]
        for a in it:
            if a[0] in seen: continue
            seen.add(a[0]);items.append(a)
        docs=[dd.get('url') for dd in t.get('documents',[]) if dd.get('url')]
        out.append({'id':r['ocid'],'t':t.get('title',''),'b':(x.get('buyer') or {}).get('name',''),'m':t.get('procurementMethodDetails',''),'c':t.get('mainProcurementCategory',''),'e':end,'s':(t.get('tenderPeriod') or {}).get('startDate',''),'v':(t.get('value') or {}).get('amount'),'cur':(t.get('value') or {}).get('currency'),'i':items[:15],'d':docs[:1]})
    except Exception as e: print('erro',r.get('ocid'),e)
out.sort(key=lambda x:x['e'])
json.dump({'updated':datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC'),'n':len(out),'list':out},open(OUT,'w'),ensure_ascii=False,separators=(',',':'))
print('ok',len(out))
