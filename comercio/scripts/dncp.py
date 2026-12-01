"""Resume as compras públicas do Paraguai (DNCP, dados OCDS via Open Contracting). Roda no GitHub Actions todo mês."""
import json,gzip,re,collections,statistics,unicodedata
import os,sys,datetime,urllib.request
BASE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
O=os.path.join(BASE,'data')+'/';D=os.environ.get('DNCP_DIR','/tmp/dncp/')
os.makedirs(D,exist_ok=True)
Y1=datetime.date.today().year;YEARS=[str(Y1-1),str(Y1)]
for y in YEARS:
    f=D+f'{y}.jsonl.gz'
    if not os.path.exists(f): urllib.request.urlretrieve(f'https://data.open-contracting.org/en/publication/63/download?name={y}.jsonl.gz',f)
def norm(s): return unicodedata.normalize('NFD',s).encode('ascii','ignore').decode().lower().strip()
name2iso={}
for c in json.load(open(O+'meta.json'))['countries']:
    for n in c['n']: name2iso[norm(n)]=c['c']
EXTRA={'nacional':'PRY','paraguay':'PRY','py':'PRY','eeuu':'USA','ee.uu.':'USA','ee.uu':'USA','usa':'USA','estados unidos de america':'USA','china':'CHN','republica popular china':'CHN','rep. popular china':'CHN','corea':'KOR','corea del sur':'KOR','taiwan':'TWN','inglaterra':'GBR','reino unido':'GBR','holanda':'NLD','alemania':'DEU','brasil':'BRA','argentina':'ARG','uruguay':'URY','chile':'CHL','mexico':'MEX','india':'IND','japon':'JPN','italia':'ITA','espana':'ESP','francia':'FRA','suiza':'CHE','canada':'CAN','vietnam':'VNM','malasia':'MYS','tailandia':'THA','indonesia':'IDN','turquia':'TUR','polonia':'POL','portugal':'PRT','belgica':'BEL','suecia':'SWE','dinamarca':'DNK','austria':'AUT','israel':'ISR','colombia':'COL','peru':'PER','bolivia':'BOL','filipinas':'PHL','singapur':'SGP','hong kong':'HKG','rusia':'RUS','ucrania':'UKR','irlanda':'IRL','finlandia':'FIN','noruega':'NOR','republica checa':'CZE','hungria':'HUN','pakistan':'PAK','bangladesh':'BGD','sudafrica':'ZAF','egipto':'EGY','corea, republica de':'KOR','union europea':'EUN'}
name2iso.update(EXTRA)
def origin(v):
    n=norm(re.sub(r'[\(\)]',' ',v))
    n=re.sub(r'\s+',' ',n)
    if n in name2iso: return name2iso[n]
    for k in sorted(name2iso,key=len,reverse=True):
        if len(k)>3 and k in n: return name2iso[k]
    return None
cls=collections.defaultdict(lambda:{'d':'','v':0.0,'n':0,'u':[],'un':collections.Counter(),'s':collections.Counter(),'o':collections.Counter()})
sup=collections.Counter();buy=collections.Counter();mon=collections.Counter();org=collections.Counter();orgcls=collections.defaultdict(collections.Counter)
cat=collections.Counter();nproc=0
for y in YEARS:
    with gzip.open(D+f'{y}.jsonl.gz','rt',encoding='utf-8') as f:
        for ln in f:
            d=json.loads(ln)
            aw=[a for a in d.get('awards',[]) if a.get('status')=='active' and a.get('date')]
            if not aw: continue
            nproc+=1
            bname=(d.get('buyer') or {}).get('name','?')
            mc=(d.get('tender') or {}).get('mainProcurementCategory','?')
            for a in aw:
                ym=a['date'][:7]
                if ym<YEARS[0]+'-01' or ym>YEARS[1]+'-12': continue
                sname=', '.join(s.get('name','?') for s in a.get('suppliers',[]))[:90]
                items=a.get('items') or []
                tot=0.0
                av=(a.get('value') or {});av=float(av['amount']) if av.get('currency')=='PYG' and av.get('amount') else 0
                rows=[]
                for it in items:
                    u=((it.get('unit') or {}).get('value') or {})
                    if u.get('currency')!='PYG' or u.get('amount') is None: continue
                    q=it.get('quantity') or 0
                    try: q=float(q)
                    except: q=0
                    rows.append((it,float(u['amount']),q))
                ssum=sum(up*q for _,up,q in rows)
                fac=av/ssum if (av>0 and ssum>av*1.1) else 1.0
                for it,up,q in rows:
                    up=up*fac;u={'amount':up}
                    amt=up*q
                    if amt<=0: continue
                    c=(it.get('classification') or {})
                    cid=c.get('id','?');C=cls[cid];C['d']=c.get('description') or C['d'];C['v']+=amt;C['n']+=1
                    if len(C['u'])<400: C['u'].append(float(u['amount']))
                    C['un'][(it.get('unit') or {}).get('name','')]+=1;C['s'][sname]+=amt
                    o=None
                    for at in it.get('attributes',[]) or []:
                        if at.get('name')=='Procedencia' and at.get('value'): o=origin(str(at['value']));break
                    if o: org[o]+=amt;C['o'][o]+=amt;orgcls[o][cid]+=amt
                    tot+=amt
                if tot==0:
                    v=(a.get('value') or {})
                    if v.get('currency')=='PYG' and v.get('amount'): tot=float(v['amount'])
                sup[sname]+=tot;buy[bname]+=tot;mon[ym]+=tot;cat[mc]+=tot
R=lambda x:int(round(x))
top=sorted(cls.items(),key=lambda kv:-kv[1]['v'])
classes=[]
for cid,C in top[:6000]:
    u=sorted(C['u']);med=statistics.median(u) if u else 0
    classes.append([cid,C['d'],R(C['v']),C['n'],R(med),R(u[0]) if u else 0,R(u[-1]) if u else 0,C['un'].most_common(1)[0][0] if C['un'] else '',[[s,R(v)] for s,v in C['s'].most_common(5)],[[o,R(v)] for o,v in C['o'].most_common(6)]])
out={'period':[min(mon),max(mon)],'nproc':nproc,'total':R(sum(mon.values())),'months':sorted([[k,R(v)] for k,v in mon.items()]),
'sup':[[s,R(v)] for s,v in sup.most_common(40)],'buy':[[s,R(v)] for s,v in buy.most_common(30)],'cat':[[s,R(v)] for s,v in cat.most_common()],
'org':{k:R(v) for k,v in org.items()},'orgtop':{o:[[c,R(v)] for c,v in cc_.most_common(8)] for o,cc_ in orgcls.items()},'cls':classes}
json.dump(out,open(O+'dncp.json','w'),ensure_ascii=False,separators=(',',':'))
print('proc',nproc,'total PYG',out['total'],'period',out['period'],'classes',len(cls),'origins',len(org),sorted(org.items(),key=lambda x:-x[1])[:8])
