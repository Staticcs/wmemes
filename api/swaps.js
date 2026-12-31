// Parsed 2026 swap history from Helius. Needs HELIUS_KEY set as a Vercel env var; without it the site falls back to activity + holdings.
const ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const SIG = /^[1-9A-HJ-NP-Za-km-z]{60,100}$/;

module.exports = async function handler(req, res) {
  const key = process.env.HELIUS_KEY;
  if (!key) return res.status(501).json({ error: 'no_key' });
  const { address, before } = req.query || {};
  if (!ADDR.test(String(address || '')) || (before && !SIG.test(String(before)))) return res.status(400).json({ error: 'bad request' });
  try {
    const r = await fetch(`https://api.helius.xyz/v0/addresses/${address}/transactions?api-key=${key}&type=SWAP&limit=100${before ? '&before=' + before : ''}`, { signal: AbortSignal.timeout(25000) });
    const j = await r.json().catch(() => null);
    res.setHeader('cache-control', 'no-store');
    return res.status(r.status).json(j === null ? { error: 'bad upstream response' } : j);
  } catch (e) { return res.status(502).json({ error: 'timeout or network error' }); }
};
