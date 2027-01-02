import { ERRORS, TITLES } from './config';

export const esc = (s: unknown): string => String(s).replace(/[&<>"']/g, (c) => (({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>)[c]));
export const num = (n: number) => Number(n).toLocaleString('ru-RU');
export const hours = (h: number) => (h >= 10 ? num(Math.floor(h)) : Number(h).toLocaleString('ru-RU', { maximumFractionDigits: 1 }));
export const title = (t: number) => `<span class="title t${t}">${TITLES[t]}</span>`;
// a hidden (rude) nick is linked by the account number, so the nick itself is not in the address
export const nickLink = (nick: string, p?: { id?: number; masked?: boolean }) => `<a href="#/u/${p?.masked && p.id ? encodeURIComponent(`#${p.id}`) : encodeURIComponent(nick)}">${esc(nick)}</a>`;
export const err = (code?: string) => (code && ERRORS[code]) || 'Что-то пошло не так. Попробуй ещё раз.';
