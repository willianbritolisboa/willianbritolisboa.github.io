"""Comércio pela fronteira de Foz do Iguaçu (alfândega) e do Paraná (UF do produto), via Comex Stat/MDIC. Roda no GitHub Actions todo mês."""
import json,urllib.request,os,datetime,unicodedata,re
OUT=os.path.join(os.path.dirname(__file__),'..','data','br','fronteira.json')
API='https://api-comexstat.mdic.gov.br'
def post(body):
    req=urllib.request.Request(API+'/general',data=json.dumps(body).encode(),headers={'Content-Type':'application/json'})
    return json.load(urllib.request.urlopen(req,timeout=600))['data']['list']
upd=json.load(urllib.request.urlopen(API+'/general/dates/updated',timeout=120))['data'];last=f"{upd['year']}-{upd['monthNumber']}"
y0=str(int(upd['year'])-1)+'-01';months=[];d=datetime.date(int(y0[:4]),1,1)
while d.strftime('%Y-%m')<=last: months.append(d.strftime('%Y-%m'));d=(d.replace(day=28)+datetime.timedelta(days=4)).replace(day=1)
M={m:i for i,m in enumerate(months)}
YS=[(f'{y}-01' if f'{y}-01'>=months[0] else months[0], f'{y}-12' if f'{y}-12'<=last else last) for y in sorted(set(m[:4] for m in months))]
def postY(body):
    out=[]
    for a,b in YS:
        bb=dict(body);bb['period']={'from':a,'to':b};out+=post(bb)
    return out
norm=lambda s:re.sub(r'\s+',' ',unicodedata.normalize('NFD',s).encode('ascii','ignore').decode().lower()).strip()
meta=json.load(open(os.path.join(os.path.dirname(__file__),'..','data','meta.json')))
n2i={norm(n):c['c'] for c in meta['countries'] for n in c['n']}
n2i.update({'estados unidos':'USA','coreia do sul':'KOR','coreia (do sul), republica da':'KOR','paises baixos (holanda)':'NLD','taiwan (formosa)':'TWN','vietna':'VNM','russia, federacao da':'RUS','tcheca, republica':'CZE','coveite (kuweit)':'KWT'})
SCOPES={'foz':[{'filter':'urf','values':['0917500','0910600']}],'pr':[{'filter':'state','values':['42']}]}
l12=months[-12];spans=[(l12,l12[:4]+'-12'),(last[:4]+'-01',last)] if l12[:4]!=last[:4] else [(l12,last)]
out={'updated':upd['updated'],'months':months,'from12':l12,'to':last}
for sk,flt in SCOPES.items():
    o={}
    for flow,key in [('import','im'),('export','ex')]:
        ser={};tot=[0]*len(months);kg=[0]*len(months)
        for r in postY({'flow':flow,'monthDetail':True,'period':{'from':months[0],'to':last},'filters':flt,'details':['country'],'metrics':['metricFOB','metricKG']}):
            k=M[r['year']+'-'+r['monthNumber']];v=round(float(r['metricFOB'])/1000);tot[k]+=v;kg[k]+=round(float(r['metricKG'])/1000)
            i=n2i.get(norm(r['country']))
            if i: ser.setdefault(i,[0]*len(months))[k]+=v
        acc={}
        for a,b in spans:
            for r in post({'flow':flow,'monthDetail':False,'period':{'from':a,'to':b},'filters':flt,'details':['heading'],'metrics':['metricFOB','metricKG']}):
                x=acc.setdefault(r['headingCode'],[0,0]);x[0]+=float(r['metricFOB']);x[1]+=float(r['metricKG'])
        heads=sorted([[h,round(v/1000),round(k/1000)] for h,(v,k) in acc.items()],key=lambda x:-x[1])[:40]
        top=sorted(ser.items(),key=lambda kv:-sum(kv[1][-12:]))[:25]
        o[key]={'tot':tot,'t':kg,'c':dict(top),'h':heads}
    out[sk]=o
json.dump(out,open(OUT,'w'),separators=(',',':'))
print('ok',last,{k:sum(out[k]['im']['tot'][-12:]) for k in SCOPES})
