import { LIGHT, REDUCED, TITLE_COLORS, TITLES } from './config';
import { SKINS } from './skins';

// ---- the hero: a tee dashes in, shows its title, jumps and dashes off, with real motion blur ----
// (every frame is the average of many sub-frames over a short "shutter" time)
export const TEE_NAMES = ['nameless tee', 'brainless tee', 'gores enjoyer', 'saver', 'hookmaster', 'aled', 'king страв'];
/**
 * draws a DDNet tee from its skin sheet (256x128), laid out like the game does it (RenderTee):
 * the body 64 units wide at (0, -4), the feet 64x32 at (-7, 10) and (7, 10), eyes on the body
 * x: center, ground: where the feet stand, S: size (64 in the game), look: -1..1 eye direction,
 * eyes: 1 = happy, phase: walk cycle, k: which title (and skin), moving: animate the feet
 */
export function paintTee(c: CanvasRenderingContext2D, img: HTMLImageElement | HTMLCanvasElement, x: number, ground: number, S: number, look: number, eyes: number, phase: number, k: number, moving: boolean, labels = true, name?: string) {
	if (img instanceof HTMLImageElement && (!img.complete || !img.naturalWidth)) return;
	const u = S / 64;
	const y = ground - 26 * u; // the feet (10 below the center, 16 high around it) end on the ground
	const bodyX = x, bodyY = y - 4 * u;
	const run = moving ? Math.sin(phase) : 0;
	const lift = (v: number) => (moving ? Math.max(0, v) * 6 * u : 0);
	const backX = x - 7 * u - run * 7 * u, frontX = x + 7 * u + run * 7 * u;
	const backY = y + 10 * u - lift(-run), frontY = y + 10 * u - lift(run);
	const foot = (sx: number, cx: number, cy: number) => c.drawImage(img, 192, sx, 64, 32, cx - S / 2, cy - S / 4, S, S / 2);
	const body = (sx: number) => c.drawImage(img, sx, 0, 96, 96, bodyX - S / 2, bodyY - S / 2, S, S);
	// outlines first, then the fills: back foot, body (with the eyes), front foot
	foot(64, backX, backY);
	body(96);
	foot(64, frontX, frontY);
	foot(32, backX, backY);
	body(0);
	const es = S * 0.4, sep = (0.075 - 0.01 * Math.abs(look)) * S;
	const ex = bodyX + look * 0.125 * S, ey = bodyY - 0.05 * S;
	const eyeX = eyes ? 160 : 64;
	c.drawImage(img, eyeX, 96, 32, 32, ex - sep - es / 2, ey - es / 2, es, es);
	c.save();
	c.translate(ex + sep, ey);
	c.scale(-1, 1);
	c.drawImage(img, eyeX, 96, 32, 32, -es / 2, -es / 2, es, es);
	c.restore();
	foot(32, frontX, frontY);
	// name and title above, like in the game
	if (!labels) return;
	const top = bodyY - S / 2;
	c.textAlign = 'center';
	c.font = '600 15px Montserrat, system-ui, sans-serif';
	c.fillStyle = TITLE_COLORS[k];
	c.fillText(TITLES[k], x, top - 26);
	c.font = '500 14px Montserrat, system-ui, sans-serif';
	c.fillStyle = '#e8e8e6';
	c.fillText(name ?? TEE_NAMES[k], x, top - 8);
}


export function hero(canvas: HTMLCanvasElement): () => void {
	const images = SKINS.map((src) => Object.assign(new Image(), { src }));
	const ctx = canvas.getContext('2d')!;
	const tmp = document.createElement('canvas');
	const tctx = tmp.getContext('2d')!;
	const acc = document.createElement('canvas');
	const actx = acc.getContext('2d')!;
	let W = 0, H = 0, dpr = 1, raf = 0, alive = true;
	const LOOP = 6.2;
	const SHUTTER = 1 / 30;
	const SUB = LIGHT ? 6 : 16;

	function resize() {
		dpr = Math.min(window.devicePixelRatio || 1, LIGHT ? 1.5 : 2);
		W = canvas.parentElement.clientWidth;
		H = canvas.clientHeight || 300;
		canvas.style.width = `${W}px`;
		canvas.width = Math.round(W * dpr);
		canvas.height = Math.round(H * dpr);
		tmp.width = acc.width = canvas.width;
		tmp.height = acc.height = canvas.height;
	}

	const easeOut = (p: number) => 1 - (1 - p) ** 3;
	const easeIn = (p: number) => p ** 3;
	// where the tee is at time t of the loop
	function state(t: number) {
		const loop = Math.floor(t / LOOP);
		const u = t - loop * LOOP;
		const k = ((loop % 7) + 7) % 7;
		const stop = W > 980 ? W / 2 + Math.min(W * 0.24, 420) : W / 2;
		let x: number, y = 0, look = 0, eyes = 0;
		if (u < 1.0) {
			x = -120 + (stop + 120) * easeOut(u / 1.0);
			look = 1;
		} else if (u < 3.9) {
			x = stop;
			const w = u - 1.0;
			look = w < 0.8 ? 1 - w / 0.8 : w < 1.5 ? -Math.min((w - 0.8) / 0.25, 1) : w < 2.1 ? -1 + Math.min((w - 1.5) / 0.25, 1) * 2 : 1;
			if (w > 2.15 && w < 2.75) {
				const j = (w - 2.15) / 0.6;
				y = 4 * j * (1 - j) * 70;
				eyes = 1;
			}
		} else if (u < 5.2) {
			x = stop + (W * 0.5 + 200) * easeIn((u - 3.9) / 1.3);
			look = 1;
		} else x = W + 300;
		return { x, y, look, eyes, k };
	}

	// draw only while the canvas is on screen
	let visible = true;
	const seen = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
	seen.observe(canvas);

	function frame(now: number) {
		if (!alive) return;
		if (!visible || document.hidden) {
			raf = requestAnimationFrame(frame);
			return;
		}
		const t = now / 1000;
		const S = W > 600 ? 92 : 72;
		const ground = H - 40;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, canvas.width, canvas.height);
		// the region the tee covers during the shutter time
		const a = state(t - SHUTTER), b = state(t);
		const minX = Math.max(Math.min(a.x, b.x) - S * 1.6, 0), maxX = Math.min(Math.max(a.x, b.x) + S * 1.6, W);
		if (maxX > minX) {
			const rx = Math.floor(minX * dpr), rw = Math.ceil((maxX - minX) * dpr);
			const moving = Math.abs(b.x - a.x) > 0.5 || Math.abs(b.y - a.y) > 0.5;
			const n = moving ? SUB : 1;
			actx.setTransform(1, 0, 0, 1, 0, 0);
			actx.clearRect(rx, 0, rw, acc.height);
			actx.globalCompositeOperation = 'lighter';
			actx.globalAlpha = 1 / n;
			for (let i = 0; i < n; ++i) {
				const ts = t - (SHUTTER * i) / Math.max(n - 1, 1);
				const s = state(ts);
				tctx.setTransform(1, 0, 0, 1, 0, 0);
				tctx.clearRect(rx, 0, rw, tmp.height);
				tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
				paintTee(tctx, images[s.k], s.x, ground - s.y, S, s.look, s.eyes, ts * 22, s.k, moving);
				// every sub-frame adds 1 / n: the sum is the average, a real motion blur
				actx.drawImage(tmp, rx, 0, rw, tmp.height, rx, 0, rw, tmp.height);
			}
			actx.globalAlpha = 1;
			actx.globalCompositeOperation = 'source-over';
			ctx.drawImage(acc, rx, 0, rw, acc.height, rx, 0, rw, acc.height);
		}
		// the ground
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.fillStyle = 'rgba(255,255,255,.07)';
		ctx.fillRect(0, ground, W, 1);
		raf = requestAnimationFrame(frame);
	}

	resize();
	window.addEventListener('resize', resize);
	if (REDUCED) {
		Promise.all(images.map((i) => new Promise((r) => (i.onload = r)))).then(() => {
			ctx.clearRect(0, 0, canvas.width, canvas.height);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			paintTee(ctx, images[6], W > 980 ? W / 2 + Math.min(W * 0.24, 420) : W / 2, H - 40, W > 600 ? 92 : 72, 0, 0, 0, 6, false);
			ctx.fillStyle = 'rgba(255,255,255,.07)';
			ctx.fillRect(0, H - 40, W, 1);
		});
	} else raf = requestAnimationFrame(frame);
	// the page goes away: stop drawing
	return () => {
		alive = false;
		cancelAnimationFrame(raf);
		window.removeEventListener('resize', resize);
		seen.disconnect();
	};
}


// ---- skins of real players: the standard ones from this site, others through the API (with CORS) ----

const skinCache = new Map<string, Promise<HTMLImageElement | null>>();
function loadImage(src: string): Promise<HTMLImageElement | null> {
	return new Promise((resolve) => {
		const img = new Image();
		img.crossOrigin = 'anonymous';
		img.onload = () => resolve(img.naturalWidth >= 256 ? img : null);
		img.onerror = () => resolve(null);
		img.src = src;
	});
}
function skinImage(name: string, api: string): Promise<HTMLImageElement | null> {
	if (!skinCache.has(name))
		skinCache.set(
			name,
			loadImage(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/skins/${encodeURIComponent(name)}.png`).then((img) => img || loadImage(`${api}/v1/skin/${encodeURIComponent(name)}`))
		);
	return skinCache.get(name)!;
}

// a DDNet colour (HSL packed as 0xHHSSLL), with the lightness the game uses for tees (never darker than 0.5)
function hslColor(packed: number): [number, number, number] {
	const h = ((packed >> 16) & 255) / 255, s = ((packed >> 8) & 255) / 255, l = 0.5 + ((packed & 255) / 255) * 0.5;
	const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h * 6) % 2) - 1)), m = l - c / 2;
	const k = Math.floor(h * 6) % 6;
	const [r, g, b] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][k];
	return [r + m, g + m, b + m];
}

// custom colours like the game: the skin in grey (the body's most common grey made 192), times the colour
function recolor(img: HTMLImageElement, body: number, feet: number): HTMLCanvasElement {
	const W = img.naturalWidth, H = img.naturalHeight, sx = W / 256, sy = H / 128;
	const canvas = document.createElement('canvas');
	canvas.width = W;
	canvas.height = H;
	const c = canvas.getContext('2d')!;
	c.drawImage(img, 0, 0);
	const data = c.getImageData(0, 0, W, H);
	const d = data.data;
	const bodyW = Math.round(96 * sx), bodyH = Math.round(96 * sy);
	const freq = new Array(256).fill(0);
	for (let y = 0; y < bodyH; ++y)
		for (let x = 0; x < bodyW; ++x) {
			const i = (y * W + x) * 4;
			if (d[i + 3] > 128) freq[Math.floor((d[i] + d[i + 1] + d[i + 2]) / 3)]++;
		}
	let org = 1;
	for (let i = 1; i < 256; ++i) if (freq[i] > freq[org]) org = i;
	const NEW = 192;
	const cb = hslColor(body), cf = hslColor(feet);
	for (let y = 0; y < H; ++y)
		for (let x = 0; x < W; ++x) {
			const i = (y * W + x) * 4;
			let v = (d[i] + d[i + 1] + d[i + 2]) / 3;
			if (x < bodyW && y < bodyH) v = v <= org ? (v / org) * NEW : ((v - org) / (255 - org)) * (255 - NEW) + NEW;
			const isFoot = x >= 192 * sx && y >= 32 * sy && y < 96 * sy;
			const col = isFoot ? cf : cb;
			d[i] = v * col[0];
			d[i + 1] = v * col[1];
			d[i + 2] = v * col[2];
		}
	c.putImageData(data, 0, 0);
	return canvas;
}

/** the skin sheet of a player: its own picture, recoloured when the player uses custom colours */
export async function playerSkin(skin: { name: string; body?: number; feet?: number } | undefined, api: string): Promise<HTMLImageElement | HTMLCanvasElement | null> {
	const img = (skin && (await skinImage(skin.name, api))) || (await skinImage('default', api));
	if (!img) return null;
	if (skin && skin.body !== undefined && skin.feet !== undefined) {
		try {
			return recolor(img, skin.body, skin.feet);
		} catch {
			return img;
		}
	}
	return img;
}
