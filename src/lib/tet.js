// Đếm lượt cho game Tết mở thẳng ở <slug>.lamchoi.app (người nhận thiệp không đi qua trang lamchoi.com).
// POST /api/tet {e: 'open' | 'play' | 'share'} — chỉ ghi số lượt, không nhận tên hay lời chúc.
import { recordPlay } from '../data/repo.js';
import { playerKey } from '../api.js';
import { track, bg } from './events.js';

const SLUGS = new Set(['hung-li-xi', 'goi-banh-chung', 'rut-que-dau-nam']);
const TEN = { open: 'tet_open', play: 'play', share: 'share' };

export async function tetEvent(request, env, ctx, slug) {
  const ok = () => new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } });
  if (request.headers.get('origin') !== new URL(request.url).origin) return ok();
  const name = TEN[(await request.json().catch(() => null))?.e];
  if (!name || !SLUGS.has(slug)) return ok();
  const p = await env.DB.prepare("SELECT id FROM projects WHERE slug = ? AND status = 'live'").bind(slug).first();
  if (!p) return ok();
  if (name === 'play') await recordPlay(env, p.id, await playerKey(request));
  bg(ctx, track(env, request, name, { slug, data: { via: 'thiep' } }));
  return ok();
}
