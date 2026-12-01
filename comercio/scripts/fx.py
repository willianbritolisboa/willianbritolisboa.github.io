"""Atualiza as cotações do dólar (open.er-api.com, ExchangeRate-API). Roda no GitHub Actions todo dia."""
import json,urllib.request,os
d=json.load(urllib.request.urlopen('https://open.er-api.com/v6/latest/USD',timeout=60))
keep=['BRL','PYG','ARS','UYU','CLP','BOB','PEN','COP','MXN','EUR','CNY','JPY','KRW','INR','GBP','CHF','CAD']
json.dump({'updated':d['time_last_update_utc'],'source':'ExchangeRate-API (open.er-api.com)','rates':{k:d['rates'][k] for k in keep if k in d['rates']}},open(os.path.join(os.path.dirname(__file__),'..','data','fx.json'),'w'))
print('ok')
