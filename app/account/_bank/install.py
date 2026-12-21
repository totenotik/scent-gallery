"""Install on Brenda as root after checking out the verified release."""
import getpass
import hashlib
import http.client
import json
import os
from pathlib import Path
import re
import ssl
import subprocess
import tempfile
from urllib.parse import urlsplit

base = Path(__file__).resolve().parent
if os.getuid() != 0 or base != Path('/root/scent-gallery/app/account/_bank'):
    raise SystemExit('Запустите из /root/scent-gallery на Brenda')
os.umask(0o077)
def run(*cmd, **kwargs):
    return subprocess.run(cmd, check=True, **kwargs)

pem = subprocess.check_output(['curl','-fsS','--max-time','20',
    'https://gu-st.ru/content/lending/russian_trusted_root_ca_pem.crt']).decode().strip()
fingerprint = hashlib.sha256(ssl.PEM_cert_to_DER_cert(pem)).hexdigest()
if fingerprint != 'd26d2d0231b7c39f92cc738512ba54103519e4405d68b5bd703e9788ca8ecf31':
    raise SystemExit('Проверьте сертификат')
token = getpass.getpass('JWT Scentory (скрыт): ').strip()
if not re.fullmatch(r'[A-Za-z0-9_.-]+',token):
    raise SystemExit('Проверьте формат JWT')
def get(path):
    conn = http.client.HTTPSConnection('enter.tochka.com',context=ssl.create_default_context(cadata=pem),timeout=15)
    conn.request('GET','/uapi/'+path,headers={'Accept':'application/json','Authorization':'Bearer '+token})
    res = conn.getresponse()
    if res.status != 200:
        print(path.split('?')[0],'HTTP',res.status)
        return {}
    return json.load(res)['Data']

companies = get('open-banking/v1.0/customers').get('Customer',[])
codes = [str(c['customerCode']) for c in companies if c.get('customerType')=='Business']
if len(codes)==1:
    code = codes[0]
else:
    for company in companies:
        if company.get('customerType')=='Business':
            print(company.get('shortName'),company.get('customerCode'))
    code = input('Код компании customerCode из Точки (не Client_ID): ').strip()
if not re.fullmatch('[0-9]{1,9}',code) or (codes and code not in codes):
    raise SystemExit('Проверьте код компании')
points = get('acquiring/v1.0/retailers?customerCode='+code).get('Retailer',[])
def matches(p):
    domain = str(p.get('url') or '').strip()
    host = urlsplit(domain if '://' in domain else '//'+domain).hostname
    return (host in ('scentory.ru','www.scentory.ru') and p.get('isActive') is True
            and re.fullmatch('[0-9]{15}',str(p.get('merchantId'))))
valid = [p for p in points if matches(p)]
if len(valid)!=1:
    raise SystemExit('Активных точек scentory.ru найдено '+str(len(valid))+'. Проверьте адрес и статус в банке.')
merchant = str(valid[0]['merchantId'])
print('Scentory · Точка …'+merchant[-4:])
config = dict(customerCode=code,merchantId=merchant,token=token,ca=pem)
target = Path('/var/lib/scentory-studio/.tochka.json')
if target.exists() and json.loads(target.read_text())['merchantId']!=merchant:
    raise SystemExit('Настроена другая точка')
run('docker','exec','-i','scentory-db','sh','-ec',
    'exec psql -Xqw -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"',
    input=(base/'schema.sql').read_bytes())
with tempfile.NamedTemporaryFile(dir=target.parent,delete=False,mode='w') as f:
    json.dump(config,f)
    os.fchown(f.fileno(),1001,1001)
    os.fchmod(f.fileno(),0o600)
os.replace(f.name,target)
units = Path('/etc/systemd/system')
(units/'scentory-payments.service').write_text("""[Unit]
Description=Reconcile Scentory payment links with Tochka
After=docker.service
[Service]
Type=oneshot
ExecStart=/bin/bash /root/scent-gallery/app/account/_bank/poll.sh
TimeoutStartSec=5min
""")
(units/'scentory-payments.timer').write_text("""[Unit]
Description=Check open Scentory payments
[Timer]
OnActiveSec=1min
OnUnitInactiveSec=1min
AccuracySec=5s
[Install]
WantedBy=timers.target
""")
run('systemctl','daemon-reload')
run('systemctl','start','scentory-payments.service')
run('systemctl','enable','--now','scentory-payments.timer')
print('TOCHKA READY')
