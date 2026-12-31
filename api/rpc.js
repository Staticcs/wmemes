// Server-side Solana RPC proxy. Uses HELIUS_KEY (Vercel env var) when set, otherwise public endpoints.
// Browsers are refused by the public endpoints, so the site calls this instead.
const ALLOWED = new Set(['getTokenAccountsByOwner', 'getSignaturesForAddress', 'getBalance']);
const ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const body = typeof req.body === 'string' ? safeParse(req.body) : req.body;
  const { method, params } = body || {};
  if (!ALLOWED.has(method) || !Array.isArray(params) || !ADDR.test(String(params[0] || ''))) {
    return res.status(400).json({ error: 'unsupported request' });
  }
  const upstreams = [];
  if (process.env.HELIUS_KEY) upstreams.push('https://mainnet.helius-rpc.com/?api-key=' + process.env.HELIUS_KEY);
  upstreams.push('https://api.mainnet-beta.solana.com', 'https://solana-rpc.publicnode.com');
  let last = 'no upstream answered';
  for (const url of upstreams) {
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        signal: AbortSignal.timeout(20000)
      });
      if (!r.ok) { last = 'HTTP ' + r.status; continue; }
      const j = await r.json();
      if (j.error) { last = j.error.message || 'rpc error'; continue; }
      res.setHeader('cache-control', 'no-store');
      return res.status(200).json({ result: j.result });
    } catch (e) { last = 'timeout or network error'; }
  }
  return res.status(502).json({ error: last });
};
function safeParse(s) { try { return JSON.parse(s); } catch { return null; } }
