import { LIGHT, REDUCED, TITLE_COLORS, TITLES } from './config';
import { SKINS } from './skins';

// ---- the hero: a tee dashes in, shows its title, jumps and dashes off, with real motion blur ----
// (every frame is the average of many sub-frames over a short "shutter" time)
export const TEE_NAMES = ['nameless tee', 'brainless tee', 'gores enjoyer', 'saver', 'hookmaster', 'aled', 'king страв'];
/**
 * draws a DDNet tee from its skin sheet (256x128)
 * x: center, ground: where the feet stand, S: size, look: -1..1 eye direction, eyes: 1 = happy,
 * phase: walk cycle, k: which title (and skin), moving: animate the feet
 */
export function paintTee(c: CanvasRenderingContext2D, img: HTMLImageElement, x: number, ground: number, S: number, look: number, eyes: number, phase: number, k: number, moving: boolean, labels = true) {
	if (!img.complete || !img.naturalWidth) return;
	const bodyY = ground - S * 0.78 - 0;
	const footY = ground - S * 0.5;
	const run = moving ? Math.sin(phase) : 0;
	const lift = (v: number) => (moving ? Math.max(0, v) * S * 0.1 : 0);
	const f1 = x - S * 0.5 - S * 0.12 + run * S * 0.14, f2 = x - S * 0.5 + S * 0.12 - run * S * 0.14;
	c.drawImage(img, 192, 64, 64, 32, f2, footY - lift(-run), S, S / 2);
	c.drawImage(img, 96, 0, 96, 96, x - S / 2, bodyY - S / 2, S, S);
	c.drawImage(img, 192, 64, 64, 32, f1, footY - lift(run), S, S / 2);
	c.drawImage(img, 192, 32, 64, 32, f2, footY - lift(-run), S, S / 2);
	c.drawImage(img, 0, 0, 96, 96, x - S / 2, bodyY - S / 2, S, S);
	const es = S * 0.4, ex = x + look * S * 0.13, ey = bodyY - S * 0.06 - (eyes ? S * 0.03 : 0), sep = S * 0.12;
	const eyeX = eyes ? 224 : 64;
	c.drawImage(img, eyeX, 96, 32, 32, ex - sep - es / 2, ey - es / 2, es, es);
	c.save();
	c.translate(ex + sep, ey);
	c.scale(-1, 1);
	c.drawImage(img, eyeX, 96, 32, 32, -es / 2, -es / 2, es, es);
	c.restore();
	c.drawImage(img, 192, 32, 64, 32, f1, footY - lift(run), S, S / 2);
	// name and title above, like in the game
	if (!labels) return;
	c.textAlign = 'center';
	c.font = '600 15px Montserrat, system-ui, sans-serif';
	c.fillStyle = TITLE_COLORS[k];
	c.fillText(TITLES[k], x, bodyY - S * 0.5 - 28);
	c.font = '500 14px Montserrat, system-ui, sans-serif';
	c.fillStyle = '#e8e8e6';
	c.fillText(TEE_NAMES[k], x, bodyY - S * 0.5 - 9);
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

