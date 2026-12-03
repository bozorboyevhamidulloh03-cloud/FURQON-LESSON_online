/** Ustoz yuzi (kamera) — yozuvga kichik “dumaloq oyna” bo‘lib qo‘shiladi. Jonli darsda ustoz yoqqan kamera ishlatiladi, bo‘lmasa yozuvning o‘z kamerasi. */
import { getTrack } from './rtc';
export interface FaceOpt { on: boolean; pos: 'tl' | 'tr' | 'bl' | 'br'; size: 18 | 24 | 32; shape: 'circle' | 'round' }
export const FACE_DEF: FaceOpt = { on: false, pos: 'br', size: 24, shape: 'circle' };

export class FaceCam {
  private v = document.createElement('video'); private own: MediaStreamTrack | null = null; private cur: MediaStreamTrack | null = null; private timer = 0;
  constructor(private liveTrack: () => MediaStreamTrack | null) {
    this.v.muted = true; this.v.playsInline = true; this.v.autoplay = true; this.v.style.cssText = 'position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0;pointer-events:none'; document.body.append(this.v);
  }
  private pick() {
    const t = this.liveTrack(), want = t && t.readyState === 'live' ? t : this.own;
    if (want !== this.cur) { this.cur = want; this.v.srcObject = want ? new MediaStream([want]) : null; if (want) void this.v.play().catch(() => { /* */ }); }
  }
  /** Jonli kamera bo‘lmasa o‘zining kamerasini ochadi. Ochilmasa false. */
  async start(): Promise<boolean> {
    this.pick();
    if (!this.cur) { try { this.own = await getTrack('video'); } catch { this.own = null; } this.pick(); }
    this.timer = window.setInterval(() => this.pick(), 700); return !!this.cur;
  }
  ready(): boolean { return this.v.readyState >= 2 && this.v.videoWidth > 0 && !!this.cur; }
  draw(g: CanvasRenderingContext2D, W: number, H: number, o: FaceOpt) {
    const vw = this.v.videoWidth, vh = this.v.videoHeight; if (!vw || !vh) return;
    const S = Math.round(W * o.size / 100), bw = o.shape === 'circle' ? S : Math.round(S * 1.3), bh = o.shape === 'circle' ? S : Math.round(S * 0.98), m = Math.round(W * 0.022);
    const x = o.pos[1] === 'l' ? m : W - bw - m, y = o.pos[0] === 't' ? m : H - bh - m;
    // markazdan kesib to‘ldiradi (cover)
    const ar = bw / bh; let sw = vw, sh = vw / ar; if (sh > vh) { sh = vh; sw = vh * ar; } const sx = (vw - sw) / 2, sy = (vh - sh) / 2;
    g.save();
    g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 18; g.shadowOffsetY = 4; g.fillStyle = '#000'; this.path(g, x, y, bw, bh, o.shape); g.fill();
    g.shadowColor = 'transparent'; this.path(g, x, y, bw, bh, o.shape); g.clip(); g.drawImage(this.v, sx, sy, sw, sh, x, y, bw, bh); g.restore();
    g.save(); g.lineWidth = Math.max(3, Math.round(W * 0.004)); g.strokeStyle = 'rgba(255,255,255,.92)'; this.path(g, x, y, bw, bh, o.shape); g.stroke(); g.restore();
  }
  private path(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, shape: 'circle' | 'round') {
    g.beginPath();
    if (shape === 'circle') g.arc(x + w / 2, y + h / 2, Math.min(w, h) / 2, 0, Math.PI * 2);
    else { const r = Math.round(Math.min(w, h) * 0.16); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  }
  dispose() { clearInterval(this.timer); this.own?.stop(); this.own = null; this.cur = null; this.v.srcObject = null; this.v.remove(); }
}
/** Kadrga ekran videosini sig‘dirib (cho‘zmasdan) chizadi. */
export function drawContain(g: CanvasRenderingContext2D, v: HTMLVideoElement, W: number, H: number) {
  g.fillStyle = '#0b0f19'; g.fillRect(0, 0, W, H); const vw = v.videoWidth, vh = v.videoHeight; if (!vw || !vh) return;
  const k = Math.min(W / vw, H / vh), w = Math.round(vw * k), h = Math.round(vh * k); g.drawImage(v, Math.round((W - w) / 2), Math.round((H - h) / 2), w, h);
}
