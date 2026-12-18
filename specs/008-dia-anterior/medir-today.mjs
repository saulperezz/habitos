import { readFileSync } from 'node:fs';
const cuenta = process.argv[2] ?? 'prueba2';
const st = JSON.parse(readFileSync(`e2e/.auth/${cuenta}.json`, 'utf8'));
const cookie = st.cookies.map((c) => `${c.name}=${c.value}`).join('; ');
const t = [];
for (let i = 0; i < 6; i++) {
  const t0 = performance.now();
  const r = await fetch('http://localhost:3000/today', { headers: { cookie, 'accept-encoding': 'gzip' }, redirect: 'manual' });
  const b = await r.arrayBuffer();
  const ms = performance.now() - t0;
  if (i > 0) t.push(ms); // la primera carga calienta
  if (i === 0) console.log('status', r.status, 'bytes', b.byteLength);
}
t.sort((a, b) => a - b);
console.log('ms', t.map((x) => Math.round(x)).join(' '), 'mediana', Math.round(t[2]));
