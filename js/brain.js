/* Claude for the website, where there is no Claude sign-in. The person pastes their own Anthropic API key once;
   it stays in this browser and requests go straight from the phone to api.anthropic.com, nowhere else.
   BRAIN.sampler has the same shape as Claude's own sampler, so COACH does not care which one it talks to. */
const BRAIN = (() => {
  const K = 'flowstate.key', URL_ = 'https://api.anthropic.com/v1/', MODEL = 'claude-sonnet-5-6', LS = (() => { try { return localStorage; } catch (e) { return null; } })();
  const key = () => (LS && LS.getItem(K)) || '', on = () => /^sk-ant-[\w-]{20,}$/.test(key());
  const head = k => ({ 'x-api-key': k, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', 'anthropic-dangerous-direct-browser-access': 'true' });
  const code = s => s === 401 || s === 403 ? 'bad_key' : s === 429 ? 'rate_limited' : s === 413 ? 'prompt_too_large' : s === 529 || s >= 500 ? 'busy' : 'failed';

  /* checks a key before keeping it: a list of models costs nothing */
  async function check(k) {
    k = String(k || '').trim(); if (!/^sk-ant-[\w-]{20,}$/.test(k)) return { ok: false, why: 'shape' };
    try { const r = await fetch(URL_ + 'models?limit=1', { headers: head(k) }); if (r.ok) return { ok: true, k }; return { ok: false, why: code(r.status) }; }
    catch (e) { return { ok: false, why: 'offline' }; }
  }
  const save = k => { LS && LS.setItem(K, k); }, forget = () => { LS && LS.removeItem(K); };

  /* one streamed call; returns the content blocks and the stop reason */
  async function call(body, signal, onDelta) {
    const r = await fetch(URL_ + 'messages', { method: 'POST', headers: head(key()), body: JSON.stringify(Object.assign({ stream: true }, body)), signal });
    if (!r.ok) { let m = ''; try { m = (await r.json()).error.message; } catch (e) {} throw { code: code(r.status), text: '', detail: m }; }
    const rd = r.body.getReader(), dec = new TextDecoder(), blocks = []; let buf = '', stop = '';
    for (;;) {
      const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true });
      let i; while ((i = buf.indexOf('\n\n')) >= 0) {
        const ev = buf.slice(0, i); buf = buf.slice(i + 2); const line = ev.split('\n').find(l => l.startsWith('data:')); if (!line) continue;
        let d; try { d = JSON.parse(line.slice(5)); } catch (e) { continue; }
        if (d.type === 'content_block_start') blocks[d.index] = Object.assign({}, d.content_block, d.content_block.type === 'tool_use' ? { json: '' } : {});
        else if (d.type === 'content_block_delta') { const b = blocks[d.index]; if (!b) continue; if (d.delta.type === 'text_delta') { b.text = (b.text || '') + d.delta.text; onDelta(d.delta.text); } else if (d.delta.type === 'input_json_delta') b.json += d.delta.partial_json; }
        else if (d.type === 'message_delta' && d.delta) stop = d.delta.stop_reason || stop;
        else if (d.type === 'error') throw { code: d.error && d.error.type === 'overloaded_error' ? 'busy' : 'failed', text: '' };
      }
    }
    return { blocks: blocks.filter(Boolean).map(b => b.type === 'tool_use' ? { type: 'tool_use', id: b.id, name: b.name, input: (() => { try { return b.json ? JSON.parse(b.json) : {}; } catch (e) { return {}; } })() } : { type: 'text', text: b.text || '' }), stop };
  }

  /* messages: the first user message carries the rules, so it becomes the system prompt */
  async function sampler(messages, o = {}) {
    if (!on()) throw { code: 'none' };
    const m = messages.slice(); let system = '';
    if (m.length > 1 && m[0].role === 'user' && m[1].role === 'user') system = m.shift().content;
    const tools = (o.tools || []).map(x => ({ name: x.name, description: x.description, input_schema: x.inputSchema })), run = Object.fromEntries((o.tools || []).map(x => [x.name, x.execute]));
    let text = '', stop = '', turns = 0;
    const said = s => { text += s; o.onText && o.onText({ text }); };
    try {
      for (;;) {
        const r = await call(Object.assign({ model: MODEL, max_tokens: 1400, messages: m }, system ? { system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }] } : {}, tools.length ? { tools } : {}), o.signal, said);
        stop = r.stop; const uses = r.blocks.filter(b => b.type === 'tool_use');
        if (stop !== 'tool_use' || !uses.length || ++turns > 4) break;
        if (text && !/\s$/.test(text)) said('\n\n');
        m.push({ role: 'assistant', content: r.blocks.filter(b => b.type === 'tool_use' || b.text) });
        m.push({ role: 'user', content: uses.map(u => { let out, err = false; try { out = run[u.name] ? run[u.name](u.input) : { error: 'Unknown tool' }; } catch (e) { out = { error: String(e && e.message || e) }; err = true; } return { type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(out), is_error: err }; }) });
      }
    } catch (e) { if (e && e.name === 'AbortError') throw { code: 'cancelled', text }; if (e && e.code) throw Object.assign(e, { text: e.text || text }); throw { code: 'offline', text }; }
    return { text: text.trim(), truncated: stop === 'max_tokens' };
  }
  sampler.limits = async () => ({ tools: true });
  return { on, check, save, forget, sampler, get model() { return MODEL; } };
})();
