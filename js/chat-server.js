// The Supabase project behind the "Real people" chat and accounts. With null, both stay hidden.
// This key is meant to be public: the files in supabase/ decide what it can do. Never put a secret or service_role key here.
const config = { url: 'https://knhegpxttdgusnqvivvl.supabase.co', key: 'sb_publishable_zWMWNRl5xiOoCa0BmA61xg_0SWu4LOn' };
export default config;

// Calls one of the server's functions. Resolves with its answer, or throws with .code set to why not. "last" lets it finish while the page closes.
export async function rpc(name, args, last = false) {
  const body = JSON.stringify(args), res = await fetch(`${config.url}/rest/v1/rpc/${name}`, { method: 'POST', headers: { apikey: config.key, 'Content-Type': 'application/json' }, body, keepalive: last && body.length < 60000, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`The server answered ${res.status}`);
  const out = await res.json(); if (out.error) throw Object.assign(new Error(out.error), { code: out.error, until: out.until, by: out.by });
  return out;
}
