"""Indicadores por país: desempenho logístico (Banco Mundial, LPI) e câmbio oficial anual (Banco Mundial) + dólar mensal no Brasil (BCB). Roda no GitHub Actions todo mês."""
import json,urllib.request,os
OUT=os.path.join(os.path.dirname(__file__),'..','data','ind.json')
def wb(ind,extra=''):
    u=f'https://api.worldbank.org/v2/country/all/indicator/{ind}?format=json&per_page=20000{extra}'
    return json.load(urllib.request.urlopen(u,timeout=180))[1] or []
LPI={'o':'LP.LPI.OVRL.XQ','cu':'LP.LPI.CUST.XQ','in':'LP.LPI.INFR.XQ','sh':'LP.LPI.ITRN.XQ','lq':'LP.LPI.LOGS.XQ','tr':'LP.LPI.TRAC.XQ','ti':'LP.LPI.TIME.XQ'}
lpi={};lpy=None
for k,ind in LPI.items():
    for r in wb(ind,'&mrnev=1'):
        if r['value'] is None or len(r['countryiso3code'])!=3: continue
        lpi.setdefault(r['countryiso3code'],{})[k]=round(r['value'],2);lpy=r['date']
fx={}
for r in wb('PA.NUS.FCRF','&date=1995:2025'):
    if r['value'] is None or len(r['countryiso3code'])!=3: continue
    fx.setdefault(r['countryiso3code'],{})[r['date']]=round(r['value'],4)
brl=json.load(urllib.request.urlopen('https://api.bcb.gov.br/dados/serie/bcdata.sgs.3698/dados?formato=json&dataInicial=01/01/2015',timeout=120))
json.dump({'lpiYear':lpy,'lpi':lpi,'fx':fx,'brl':[[x['data'][3:].replace('/','-'),float(x['valor'])] for x in brl]},open(OUT,'w'),separators=(',',':'))
print('ok',len(lpi),'lpi',lpy,len(fx),'fx',brl[-1])
