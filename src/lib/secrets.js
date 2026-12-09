// Dò khóa bí mật (API key, token, khóa riêng) người dùng lỡ để lẫn trong mã.
// Loại nguy hiểm → chặn đăng, báo rõ file nào. Loại có thể vô hại (Google/Firebase) → chỉ cảnh báo.

const TEXT_EXT = /\.(html?|m?js|json|css|txt|md|map|xml|csv)$/i;

const BLOCK = [
  { kind: 'openai', re: /\bsk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{32,}/ },
  { kind: 'anthropic', re: /\bsk-ant-[A-Za-z0-9_-]{30,}/ },
  { kind: 'github', re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})/ },
  { kind: 'aws', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { kind: 'stripe', re: /\b[sr]k_live_[0-9A-Za-z]{20,}/ },
  { kind: 'telegram', re: /\b\d{8,10}:AA[A-Za-z0-9_-]{33}\b/ },
  { kind: 'slack', re: /\bxox[baprs]-[A-Za-z0-9-]{10,}/ },
  { kind: 'groq', re: /\bgsk_[A-Za-z0-9]{40,}/ },
  { kind: 'xai', re: /\bxai-[A-Za-z0-9]{40,}/ },
  { kind: 'huggingface', re: /\bhf_[A-Za-z0-9]{30,}/ },
  { kind: 'private_key', re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY-----/ },
];
const WARN = [{ kind: 'google', re: /\bAIza[0-9A-Za-z_-]{35}\b/ }];
const JWT = /\beyJ[A-Za-z0-9_-]{10,}\.(eyJ[A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]{10,}/g;

function jwtRole(seg) {
  try {
    const b64 = seg.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))).role || null;
  } catch { return null; }
}

/** @returns {{block:{file:string,kind:string}[], warn:{file:string,kind:string}[]}} */
export function findSecrets(files) {
  const block = [], warn = [];
  const dec = new TextDecoder();
  for (const f of files) {
    if (!TEXT_EXT.test(f.path) || f.data.length > 5 * 1024 * 1024) continue;
    const text = dec.decode(f.data);
    for (const r of BLOCK) if (r.re.test(text)) block.push({ file: f.path, kind: r.kind });
    for (const r of WARN) if (r.re.test(text)) warn.push({ file: f.path, kind: r.kind });
    // Supabase service_role: quyền tối cao, tuyệt đối không để trên web
    for (const m of text.matchAll(JWT)) {
      if (jwtRole(m[1]) === 'service_role') { block.push({ file: f.path, kind: 'supabase_service' }); break; }
    }
    if (block.length >= 10) break;
  }
  return { block, warn };
}
