import { writeFileSync, mkdirSync } from 'node:fs';

const TARGETS = [
  {
    id: 'nomoreransom',
    url: 'https://www.nomoreransom.org/en/decryption-tools.html',
    out: 'data/fixtures/nomoreransom/decryption-tools.html',
  },
  {
    id: 'emsisoft',
    url: 'https://www.emsisoft.com/en/ransomware-decryption-tools/',
    out: 'data/fixtures/emsisoft/tools.html',
  },
  {
    id: 'ransomwarelive',
    url: 'https://api.ransomware.live/v2/groups',
    out: 'data/fixtures/ransomwarelive/groups.json',
  },
  {
    id: 'ransomwarelive',
    url: 'https://api.ransomware.live/v2/recentvictims',
    out: 'data/fixtures/ransomwarelive/recentvictims.json',
  },
];

const UA = 'PratikaraBot/0.1 (+https://github.com/anon-cyber-team/pratikara)';

for (const target of TARGETS) {
  const res = await fetch(target.url, {
    headers: { 'user-agent': UA, accept: '*/*' },
  });
  const body = await res.text();
  mkdirSync(target.out.split('/').slice(0, -1).join('/'), { recursive: true });
  writeFileSync(target.out, body);
  console.log(`${res.status} ${target.out} ${body.length}`);
}
