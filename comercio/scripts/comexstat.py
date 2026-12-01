"""Atualiza os dados mensais do Brasil (Comex Stat / MDIC). Roda no GitHub Actions todo mês."""
import json,urllib.request,unicodedata,re,os,datetime
from babel import Locale
OUT=os.path.join(os.path.dirname(__file__),'..','data','br')
API='https://api-comexstat.mdic.gov.br'
def post(body):
    req=urllib.request.Request(API+'/general',data=json.dumps(body).encode(),headers={'Content-Type':'application/json'})
    return json.load(urllib.request.urlopen(req,timeout=600))['data']['list']
def get(p): return json.load(urllib.request.urlopen(API+p,timeout=120))['data']
norm=lambda s:re.sub(r'\s+',' ',unicodedata.normalize('NFD',s).encode('ascii','ignore').decode().lower()).strip()
meta=json.load(open(os.path.join(os.path.dirname(__file__),'..','data','meta.json')))
pt=Locale.parse('pt_BR');n2i={}
for c in meta['countries']:
    for n in c['n']: n2i[norm(n)]=c['c']
for code,name in pt.territories.items():
    n2i.setdefault(norm(name),None)
FIX={'estados unidos':'USA','china':'CHN','alemanha':'DEU','coreia do sul':'KOR','coreia (do sul), republica da':'KOR','russia':'RUS','russia, federacao da':'RUS','reino unido':'GBR','paises baixos (holanda)':'NLD','holanda':'NLD','taiwan (formosa)':'TWN','hong kong':'HKG','vietna':'VNM','republica tcheca':'CZE','tcheca, republica':'CZE','emirados arabes unidos':'ARE','arabia saudita':'SAU','africa do sul':'ZAF','indonesia':'IDN','malasia':'MYS','tailandia':'THA','singapura':'SGP','india':'IND','japao':'JPN','mexico':'MEX','argentina':'ARG','paraguai':'PRY','uruguai':'URY','chile':'CHL','bolivia':'BOL','peru':'PER','colombia':'COL','canada':'CAN','suica':'CHE','italia':'ITA','franca':'FRA','espanha':'ESP','portugal':'PRT','belgica':'BEL','austria':'AUT','suecia':'SWE','irlanda':'IRL','israel':'ISR','turquia':'TUR','marrocos':'MAR','egito':'EGY','nigeria':'NGA','argelia':'DZA','noruega':'NOR','dinamarca':'DNK','finlandia':'FIN','polonia':'POL','hungria':'HUN','ucrania':'UKR','venezuela':'VEN','equador':'ECU','catar':'QAT','kuwait':'KWT','omã':'OMN','oma':'OMN','bangladesh':'BGD','paquistao':'PAK','filipinas':'PHL','nova zelandia':'NZL','australia':'AUS','trinidad e tobago':'TTO','guiana':'GUY','porto rico':'PRI','congo, republica democratica':'COD','marshall, ilhas':'MHL','coveite (kuweit)':'KWT','mianmar':'MMR','palestina':'PSE','macedonia':'MKD','cayman, ilhas':'CYM','liechtenstein':'LIE','bosnia-herzegovina':'BIH','virgens, ilhas (britanicas)':'VGB','virgens, ilhas (americanas)':'VIR'}
n2i.update(FIX)
iso=lambda n:n2i.get(norm(n))
upd=get('/general/dates/updated');last=f"{upd['year']}-{upd['monthNumber']}"
y0=str(int(upd['year'])-1)+'-01'
months=[];d=datetime.date(int(y0[:4]),1,1)
while d.strftime('%Y-%m')<=last: months.append(d.strftime('%Y-%m'));d=(d.replace(day=28)+datetime.timedelta(days=4)).replace(day=1)
M={m:i for i,m in enumerate(months)}
YS=[(f'{y}-01' if f'{y}-01'>=months[0] else months[0], f'{y}-12' if f'{y}-12'<=last else last) for y in sorted(set(m[:4] for m in months))]
def postY(body):
    out=[]
    for a,b in YS:
        bb=dict(body);bb['period']={'from':a,'to':b};out+=post(bb)
    return out
res={'updated':upd['updated'],'months':months,'im':{},'ex':{}}
unk={}
for flow,key in [('import','im'),('export','ex')]:
    for r in postY({'flow':flow,'monthDetail':True,'period':{'from':months[0],'to':last},'filters':[],'details':['country'],'metrics':['metricFOB']}):
        i=iso(r['country'])
        if not i: unk[r['country']]=unk.get(r['country'],0)+float(r['metricFOB']);continue
        arr=res[key].setdefault(i,[0]*len(months));arr[M[r['year']+'-'+r['monthNumber']]]+=round(float(r['metricFOB'])/1000)
json.dump(res,open(os.path.join(OUT,'countries.json'),'w'),separators=(',',':'))
h4={}
for r in postY({'flow':'import','monthDetail':True,'period':{'from':months[0],'to':last},'filters':[],'details':['heading'],'metrics':['metricFOB','metricKG']}):
    a=h4.setdefault(r['headingCode'],[[0]*len(months),[0]*len(months)]);k=M[r['year']+'-'+r['monthNumber']]
    a[0][k]+=round(float(r['metricFOB'])/1000);a[1][k]+=round(float(r['metricKG'])/1000)
json.dump({'updated':upd['updated'],'months':months,'h4':h4},open(os.path.join(OUT,'h4.json'),'w'),separators=(',',':'))
l12=months[-12]
hc={}
spans=[(l12,l12[:4]+'-12'),(last[:4]+'-01',last)] if l12[:4]!=last[:4] else [(l12,last)]
acc={}
for a,b in spans:
    for r in post({'flow':'import','monthDetail':False,'period':{'from':a,'to':b},'filters':[],'details':['heading','country'],'metrics':['metricFOB','metricKG']}):
        i=iso(r['country'])
        if not i: continue
        x=acc.setdefault((r['headingCode'],i),[0,0]);x[0]+=float(r['metricFOB']);x[1]+=float(r['metricKG'])
for (h,i),(v,kg) in acc.items(): hc.setdefault(h,[]).append([i,round(v/1000),round(kg/1000)])
for k in hc: hc[k]=sorted(hc[k],key=lambda x:-x[1])[:12]
json.dump({'updated':upd['updated'],'from':l12,'to':last,'h4':hc},open(os.path.join(OUT,'h4c.json'),'w'),separators=(',',':'))
print('ok',last,'países não mapeados (US$ mil):',{k:round(v/1000) for k,v in sorted(unk.items(),key=lambda x:-x[1])[:12]})
