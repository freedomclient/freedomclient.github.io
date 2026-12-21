import { LIGHT, REDUCED } from './config';
import { num } from './util';

// ---- motion blur ----
// a directional blur (an svg filter) whose strength follows the speed of the element,
// the way a camera smears a moving thing
const SVGNS = 'http://www.w3.org/2000/svg';
let fxCount = 0;
export function slideIn(el: HTMLElement, { delay = 0, dx = 90, dy = 0, duration = 750 } = {}) {
	if (REDUCED) {
		el.style.opacity = '1';
		return;
	}
	if (LIGHT) {
		// on phones: only transform and opacity, which the GPU does for free
		el.style.transform = `translate(${dx * 0.5}px, ${dy * 0.5}px)`;
		setTimeout(() => {
			el.style.transition = `transform ${duration}ms cubic-bezier(.2,.8,.2,1), opacity ${duration * 0.6}ms`;
			el.style.transform = 'none';
			el.style.opacity = '1';
			setTimeout(() => (el.style.transition = el.style.transform = ''), duration + 50);
		}, delay);
		return;
	}
	const id = `mb${fxCount++}`;
	const filter = document.createElementNS(SVGNS, 'filter');
	filter.id = id;
	for (const [k, v] of Object.entries({ x: '-40%', y: '-40%', width: '180%', height: '180%' })) filter.setAttribute(k, v);
	const blur = document.createElementNS(SVGNS, 'feGaussianBlur');
	blur.setAttribute('stdDeviation', '0 0');
	filter.appendChild(blur);
	document.getElementById('fx-defs')!.appendChild(filter);
	setTimeout(() => {
		const start = performance.now();
		el.style.filter = `url(#${id})`;
		el.style.willChange = 'transform, filter';
		const step = (time: number) => {
			const p = Math.min((time - start) / duration, 1);
			const left = 1 - p;
			const eased = 1 - left ** 4; // ease out: fast first, then settles
			const speed = 4 * left ** 3; // its derivative: the blur fades as it slows down
			el.style.transform = `translate(${(1 - eased) * dx}px, ${(1 - eased) * dy}px)`;
			el.style.opacity = String(Math.min(1, p * 3));
			blur.setAttribute('stdDeviation', `${((speed * Math.abs(dx)) / 9).toFixed(2)} ${((speed * Math.abs(dy)) / 9).toFixed(2)}`);
			if (p < 1) requestAnimationFrame(step);
			else {
				el.style.filter = el.style.transform = el.style.willChange = '';
				filter.remove();
			}
		};
		requestAnimationFrame(step);
	}, delay);
}

// elements with class rv come in when they scroll into view; data-d sets a delay, data-dx a direction
let observer: IntersectionObserver | null = null;
// the orbs drift a little after the mouse
export function parallax(card: HTMLElement | null) {
	if (!card || REDUCED || matchMedia('(hover: none)').matches) return;
	const orbs = [...card.querySelectorAll<HTMLElement>('[data-p]')];
	card.addEventListener('pointermove', (e) => {
		const r = card.getBoundingClientRect();
		const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
		for (const o of orbs) o.style.translate = `${-x * Number(o.dataset.p)}px ${-y * Number(o.dataset.p)}px`;
	});
	card.addEventListener('pointerleave', () => orbs.forEach((o) => (o.style.translate = '0 0')));
}
export function reveals(root: ParentNode = document.getElementById('app')!) {
	if (observer) observer.disconnect();
	const items = [...root.querySelectorAll<HTMLElement>('.rv')];
	if (REDUCED || !('IntersectionObserver' in window)) return items.forEach((el) => (el.style.opacity = '1'));
	observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (!entry.isIntersecting) continue;
				const target = entry.target as HTMLElement;
				observer!.unobserve(target);
				const d = target.dataset;
				slideIn(target, { delay: Number(d.d || 0), dx: d.dx !== undefined ? Number(d.dx) : 90, dy: Number(d.dy || 0) });
			}
		},
		{ rootMargin: '0px 0px -8% 0px' }
	);
	items.forEach((el) => observer!.observe(el));
}

export function countUp(el: HTMLElement, value: number) {
	if (REDUCED) return void (el.textContent = num(value));
	const start = performance.now();
	const step = (time: number) => {
		const p = Math.min((time - start) / 900, 1);
		el.textContent = num(Math.round(value * (1 - (1 - p) ** 3)));
		if (p < 1) requestAnimationFrame(step);
	};
	requestAnimationFrame(step);
}

