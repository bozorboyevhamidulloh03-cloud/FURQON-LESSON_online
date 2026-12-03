/** Ekran / oyna / brauzer varag'ini tanlab olish (getDisplayMedia). Bir marta tanlanadi — ulashish ham, yozib olish ham shu manbadan foydalanadi. */
export const screenSupported = (): boolean => !!navigator.mediaDevices?.getDisplayMedia;
export interface ScreenCap { stream: MediaStream; video: HTMLVideoElement; label: string }
let cap: ScreenCap | null = null; const refs = new Set<string>(); const ends = new Set<() => void>(); let pending: Promise<ScreenCap> | null = null;
export const currentScreen = (): ScreenCap | null => cap;
/** Ekran uzilganda (foydalanuvchi brauzerdagi "To'xtatish"ni bossa) chaqiriladi. */
export function onScreenEnd(cb: () => void): () => void { ends.add(cb); return () => { ends.delete(cb); }; }
function drop() {
  const c = cap; cap = null; refs.clear(); if (!c) return;
  c.stream.getTracks().forEach(t => { t.onended = null; try { t.stop(); } catch { /* */ } }); c.video.srcObject = null; c.video.remove();
  for (const f of [...ends]) { try { f(); } catch { /* */ } }
}
/** Foydalanuvchiga tanlash oynasini ko'rsatadi (faqat bosish (gesture) ichidan chaqiring). `who` — kim ishlatayotgani: 'rec' | 'live'. */
export async function acquireScreen(who: string): Promise<ScreenCap> {
  if (!screenSupported()) throw new Error('Bu qurilmada ekranni ulashib bo‘lmaydi (kompyuterda — Chrome, Edge yoki FURQON Windows ilovasida ishlaydi)');
  if (cap) { refs.add(who); return cap; }
  if (!pending) {
    pending = (async () => {
      let s: MediaStream;
      try { s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 15, max: 30 }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: true }); }
      catch (e) { const n = (e as DOMException).name; throw new Error(n === 'NotAllowedError' || n === 'AbortError' ? 'Ekran tanlanmadi yoki ruxsat berilmadi' : n === 'NotFoundError' ? 'Ulashish uchun ekran topilmadi' : 'Ekranni ochib bo‘lmadi'); }
      const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.autoplay = true; v.srcObject = new MediaStream(s.getVideoTracks()); v.style.cssText = 'position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
      document.body.append(v); await v.play().catch(() => { /* */ });
      const vt = s.getVideoTracks()[0]; cap = { stream: s, video: v, label: vt?.label || 'Ekran' }; vt.onended = drop; return cap;
    })().finally(() => { pending = null; });
  }
  const c = await pending; refs.add(who); return c;
}
/** `who` endi kerak emas; hech kim ishlatmasa ekran olish to'xtatiladi. */
export function releaseScreen(who: string): void { refs.delete(who); if (cap && !refs.size) drop(); }
export const screenUsedBy = (who: string): boolean => refs.has(who);
