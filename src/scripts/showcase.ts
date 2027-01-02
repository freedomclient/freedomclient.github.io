// the home page showcase: one big tee in the middle, the next one waits small in the corner.
// On a change the tee flies up and away, the next one rises from the corner to the middle,
// and the whole site takes the colour of the new skin
import { paintTee } from './tee';
import { LIGHT, REDUCED, TITLES, TITLE_COLORS } from './config';

export interface Look {
	skin: string; // file in /skins
	name: string; // shown under the title
	tint: string; // the background colour for this skin
}

export const LOOKS: Look[] = [
	{ skin: 'default', name: 'default', tint: '#a2521c' },
	{ skin: 'x_ninja', name: 'x_ninja', tint: '#2c2d31' },
	{ skin: 'coala', name: 'coala', tint: '#8a8c93' },
	{ skin: 'redbopp', name: 'redbopp', tint: '#a1172f' },
	{ skin: 'pinky', name: 'pinky', tint: '#b04a6b' },
	{ skin: 'bluekitty', name: 'bluekitty', tint: '#2f6f88' },
	{ skin: 'cammo', name: 'cammo', tint: '#3d5c2e' },
];

const KEY = 'fc_look';
export function savedLook(): number {
	const n = Number(localStorage.getItem(KEY));
	return Number.isInteger(n) && n >= 0 && n < LOOKS.length ? n : 0;
}

// the colour of the whole site (the background is a fixed layer that follows --tint)
export function setTint(i: number) {
	document.documentElement.style.setProperty('--tint', LOOKS[i].tint);
	// the browser bar (Safari, in-app browsers) takes the colour of the top of the page, so no line between them
	const home = document.body.classList.contains('at-home');
	const hex = LOOKS[i].tint.slice(1);
	const rgb = [0, 2, 4].map((k) => parseInt(hex.slice(k, k + 2), 16));
	const top = home ? rgb.map((v) => Math.round(v * 0.78)) : rgb.map((v, k) => Math.round(v * 0.62 * 0.42 + [14, 14, 16][k] * 0.58));
	let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
	if (!meta) meta = Object.assign(document.createElement('meta'), { name: 'theme-color' }), document.head.appendChild(meta);
	meta.content = `rgb(${top.join(',')})`;
}

interface Options {
	canvas: HTMLCanvasElement;
	onChange: (i: number) => void;
}

// made-up nicknames (not real players, so nobody gets a title that is not theirs)
const NICKS = ['moonhook', 'frostbyte', 'tiny tee', 'hookless', 'sleepy aled', 'kaktus', 'nyan tee', 'velvet', 'pixelfox', 'zvezda', 'bublik', 'kotlet', 'lamplight', 'seven seas', 'pelmeshka', 'nocturne', 'gummy', 'orbita', 'shy ninja', 'tumbleweed', 'marmelad', 'quiet storm'];
// higher titles are rarer, like on the leaderboard
const TITLE_WEIGHTS = [5, 6, 6, 5, 4, 3, 2];
function randomLabel(avoid?: string) {
	let nick = NICKS[Math.floor(Math.random() * NICKS.length)];
	while (nick === avoid) nick = NICKS[Math.floor(Math.random() * NICKS.length)];
	let r = Math.random() * TITLE_WEIGHTS.reduce((a, b) => a + b, 0);
	let title = 0;
	while (r >= TITLE_WEIGHTS[title]) r -= TITLE_WEIGHTS[title++];
	return { nick, title };
}

const DURATION = 900;
const AUTO = 4200;

export function showcase({ canvas, onChange }: Options) {
	const images = LOOKS.map((l) => Object.assign(new Image(), { src: `/skins/${l.skin}.png` }));
	const ctx = canvas.getContext('2d')!;
	let W = 0, H = 0, dpr = 1, raf = 0, alive = true;
	let index = savedLook();
	let from = -1; // the tee that leaves, while a change runs
	let started = 0; // when the change started
	let dir = 1;
	let timer = 0;
	let look = 0, lookTo = 0; // eyes follow the mouse
	// the nickname and title over each tee, new each time it comes to the middle
	const labels = LOOKS.map(() => randomLabel());

	function resize() {
		dpr = Math.min(window.devicePixelRatio || 1, LIGHT ? 1.5 : 2);
		W = canvas.clientWidth;
		H = canvas.clientHeight;
		canvas.width = Math.round(W * dpr);
		canvas.height = Math.round(H * dpr);
	}

	// the places: the middle, the corner (next), and up-left (gone)
	const mobile = () => W < 700;
	const middle = () => ({ x: W * 0.5, y: mobile() ? H * 0.8 : H * 0.72, s: Math.min(W * (mobile() ? 0.5 : 0.3), H * 0.56) });
	const corner = () => ({ x: W - (mobile() ? 56 : 90), y: H - (mobile() ? 26 : 44), s: mobile() ? 64 : 92 });
	const away = () => {
		const m = middle();
		return { x: m.x - W * 0.18, y: m.y - H * 0.42, s: m.s * 0.72 };
	};

	const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
	const mix = (a: number, b: number, p: number) => a + (b - a) * p;

	function shadow(x: number, y: number, s: number, alpha: number) {
		const g = ctx.createRadialGradient(x, y, 0, x, y, s * 0.55);
		g.addColorStop(0, `rgba(0,0,0,${0.38 * alpha})`);
		g.addColorStop(1, 'rgba(0,0,0,0)');
		ctx.save();
		ctx.translate(x, y);
		ctx.scale(1, 0.16);
		ctx.translate(-x, -y);
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.arc(x, y, s * 0.55, 0, Math.PI * 2);
		ctx.fill();
		ctx.restore();
	}

	// title and nickname over the tee, like in the game (sized with the tee)
	function label(i: number, x: number, ground: number, s: number, alpha: number) {
		if (alpha <= 0.01) return;
		const top = ground - (30 / 64) * s - s * 0.36; // the visible top of the body (the sprite has a margin)
		const { nick, title } = labels[i];
		const fs = Math.max(12, s * 0.085);
		ctx.save();
		ctx.globalAlpha = alpha;
		ctx.textAlign = 'center';
		ctx.shadowColor = 'rgba(0,0,0,.35)';
		ctx.shadowBlur = fs * 0.4;
		ctx.font = `600 ${fs * 1.02}px Montserrat, system-ui, sans-serif`;
		ctx.fillStyle = TITLE_COLORS[title];
		ctx.fillText(TITLES[title], x, top - fs * 1.45);
		ctx.font = `500 ${fs}px Montserrat, system-ui, sans-serif`;
		ctx.fillStyle = '#fff';
		ctx.fillText(nick, x, top - fs * 0.3);
		ctx.restore();
	}

	function tee(i: number, p: { x: number; y: number; s: number }, alpha: number, bob: number, eyes = look, named = 0) {
		if (alpha <= 0) return;
		ctx.save();
		ctx.globalAlpha = alpha;
		shadow(p.x, p.y + p.s * 0.03, p.s, 1);
		paintTee(ctx, images[i], p.x, p.y - bob, p.s, eyes, 0, 0, 0, false, false);
		ctx.restore();
		label(i, p.x, p.y - bob, p.s, alpha * named);
	}

	function frame(now: number) {
		if (!alive) return;
		raf = requestAnimationFrame(frame);
		look += (lookTo - look) * 0.08;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, W, H);
		ctx.imageSmoothingEnabled = true;
		ctx.imageSmoothingQuality = 'high';
		const bob = REDUCED ? 0 : Math.sin(now / 700) * (middle().s * 0.03);
		const next = (index + 1) % LOOKS.length;
		const p = from < 0 ? 1 : Math.min(1, (now - started) / DURATION);
		const e = ease(p);
		if (p >= 1) from = -1;
		const m = middle(), c = corner(), a = away();
		if (from < 0) {
			tee(next, c, 1, 0, -0.6);
			tee(index, m, 1, bob, look, 1);
			return;
		}
		if (dir > 0) {
			// the old one flies up-left and fades, the corner one grows into the middle, a new one appears in the corner
			tee(from, { x: mix(m.x, a.x, e), y: mix(m.y, a.y, e), s: mix(m.s, a.s, e) }, 1 - e, 0, look, Math.max(0, 1 - e * 3));
			tee(next, { x: c.x + (1 - e) * 30, y: c.y, s: c.s }, e, 0, -0.6);
			tee(index, { x: mix(c.x, m.x, e), y: mix(c.y, m.y, e), s: mix(c.s, m.s, e) }, 1, bob * e, look, Math.max(0, e * 3 - 2));
		} else {
			// back: the middle one returns to the corner, the gone one comes back down
			tee(from, { x: mix(m.x, c.x, e), y: mix(m.y, c.y, e), s: mix(m.s, c.s, e) }, 1, 0, -0.6, Math.max(0, 1 - e * 3));
			tee(index, { x: mix(a.x, m.x, e), y: mix(a.y, m.y, e), s: mix(a.s, m.s, e) }, e, bob * e, look, Math.max(0, e * 3 - 2));
		}
	}

	function go(to: number, d: number) {
		if (from >= 0) return; // one change at a time
		from = index;
		index = (to + LOOKS.length) % LOOKS.length;
		labels[index] = randomLabel(labels[from].nick);
		dir = d;
		started = performance.now();
		localStorage.setItem(KEY, String(index));
		onChange(index);
		restart();
	}
	const nextLook = () => go(index + 1, 1);
	const prevLook = () => go(index - 1, -1);

	function restart() {
		clearTimeout(timer);
		if (!REDUCED) timer = window.setTimeout(() => (document.hidden ? restart() : nextLook()), AUTO);
	}

	const onMove = (ev: PointerEvent) => {
		const r = canvas.getBoundingClientRect();
		lookTo = Math.max(-1, Math.min(1, (ev.clientX - (r.left + W / 2)) / (W * 0.35)));
	};
	const onClick = (ev: MouseEvent) => {
		const r = canvas.getBoundingClientRect();
		const c = corner();
		if (Math.hypot(ev.clientX - r.left - c.x, ev.clientY - r.top - (c.y - c.s * 0.4)) < c.s * 0.8) nextLook();
	};
	const onHover = (ev: PointerEvent) => {
		const r = canvas.getBoundingClientRect();
		const c = corner();
		canvas.style.cursor = Math.hypot(ev.clientX - r.left - c.x, ev.clientY - r.top - (c.y - c.s * 0.4)) < c.s * 0.8 ? 'pointer' : '';
	};
	const onResize = () => resize();

	resize();
	onChange(index);
	window.addEventListener('pointermove', onMove);
	window.addEventListener('resize', onResize);
	canvas.addEventListener('click', onClick);
	canvas.addEventListener('pointermove', onHover);
	raf = requestAnimationFrame(frame);
	restart();

	return {
		next: nextLook,
		prev: prevLook,
		stop() {
			alive = false;
			cancelAnimationFrame(raf);
			clearTimeout(timer);
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('resize', onResize);
		},
	};
}
