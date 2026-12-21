// the FreedomClient eagle in 3D: the flat logo extruded into a solid head with a golden beak,
// turning slowly, following the pointer, with feathers falling around it
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { LIGHT, REDUCED } from './config';

// the logo, in a 1000x1000 box (same paths as the Discord eagle)
const HEAD = 'M 352 790 C 318 660 322 500 395 410 C 455 345 560 326 645 346 C 690 357 712 366 732 382 L 728 520 C 690 565 650 585 625 600 C 600 650 615 720 660 790 C 630 772 610 760 596 742 C 590 770 580 790 568 808 C 552 780 540 765 528 752 C 520 780 506 800 488 816 C 476 790 466 772 452 760 C 442 785 428 800 410 812 C 404 790 396 775 382 762 C 376 776 366 784 352 790 Z';
const BEAK = 'M 725 378 C 792 372 848 402 868 452 C 884 497 872 543 842 566 C 846 534 836 508 810 500 C 780 497 752 502 722 514 C 706 492 703 462 708 442 C 712 412 716 392 725 378 Z';
const CUTS = [
	'M 612 436 C 636 422 670 416 696 412 C 682 442 648 454 612 436 Z', // the eye
	'M 470 598 C 535 622 600 610 655 578 C 610 636 535 648 470 598 Z', // neck feathers
	'M 450 680 C 510 708 570 704 620 680 C 570 730 500 735 450 680 Z',
];
const FEATHER = 'M 50 295 C 46 250 30 235 18 205 C 6 160 10 90 52 8 C 92 70 96 150 84 195 C 74 232 58 250 50 295 Z';

function shapes(d: string) {
	const data = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`);
	return data.paths.flatMap((p) => SVGLoader.createShapes(p));
}

function solid(d: string, depth: number, bevel: number, material: THREE.Material) {
	const geometry = new THREE.ExtrudeGeometry(shapes(d), {
		depth,
		bevelEnabled: true,
		bevelThickness: bevel,
		bevelSize: bevel * 0.8,
		bevelSegments: LIGHT ? 3 : 6,
		curveSegments: LIGHT ? 20 : 40,
	});
	return new THREE.Mesh(geometry, material);
}

export function eagle(canvas: HTMLCanvasElement): () => void {
	const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !LIGHT, powerPreference: 'low-power' });
	renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LIGHT ? 1.5 : 2));
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	renderer.toneMapping = THREE.ACESFilmicToneMapping;

	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(30, 1, 10, 5000);
	camera.position.set(0, 0, 1700);

	// light like the reference: soft from the top left, a cold rim from behind
	scene.add(new THREE.HemisphereLight(0xffffff, 0x1a1a1e, 1.1));
	const key = new THREE.DirectionalLight(0xffffff, 2.4);
	key.position.set(-500, 700, 900);
	scene.add(key);
	const rim = new THREE.DirectionalLight(0xb8c4ff, 1.6);
	rim.position.set(600, 200, -700);
	scene.add(rim);

	const white = new THREE.MeshStandardMaterial({ color: 0xf1ede6, roughness: 0.5, metalness: 0.05 });
	const gold = new THREE.MeshStandardMaterial({ color: 0xe9b44c, roughness: 0.32, metalness: 0.35 });
	const dark = new THREE.MeshStandardMaterial({ color: 0x1b1b1f, roughness: 0.8 });

	// the logo: SVG y goes down, so flip it, and center it on the head
	const logo = new THREE.Group();
	logo.add(solid(HEAD, 90, 18, white));
	const beak = solid(BEAK, 120, 20, gold);
	beak.position.z = -15;
	logo.add(beak);
	for (const d of CUTS) {
		const cut = solid(d, 8, 2, dark);
		cut.position.z = 108;
		logo.add(cut);
	}
	const pupil = new THREE.Mesh(new THREE.SphereGeometry(7, 20, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 }));
	pupil.position.set(664, 429, 120);
	logo.add(pupil);
	logo.scale.set(1, -1, 1);
	logo.position.set(-600, 578, -55);
	const pivot = new THREE.Group();
	pivot.add(logo);
	scene.add(pivot);

	// feathers falling around the head
	const featherGeometry = new THREE.ShapeGeometry(shapes(FEATHER), 12);
	featherGeometry.translate(-50, -150, 0);
	featherGeometry.scale(0.55, -0.55, 0.55);
	const featherMaterial = new THREE.MeshStandardMaterial({ color: 0xb4b4bc, roughness: 0.85, side: THREE.DoubleSide, transparent: true, opacity: 0.75 });
	const feathers = Array.from({ length: LIGHT ? 5 : 9 }, (_, i) => {
		const mesh = new THREE.Mesh(featherGeometry, featherMaterial);
		scene.add(mesh);
		return { mesh, x: (((i * 397) % 1000) / 1000 - 0.5) * 1300, z: -300 - ((i * 211) % 500), speed: 40 + ((i * 53) % 40), phase: i * 1.7, spin: 0.4 + ((i * 31) % 10) / 15 };
	});

	let width = 0, height = 0;
	function resize() {
		width = canvas.clientWidth;
		height = canvas.clientHeight;
		renderer.setSize(width, height, false);
		camera.aspect = width / Math.max(height, 1);
		camera.updateProjectionMatrix();
	}
	resize();
	const observer = new ResizeObserver(resize);
	observer.observe(canvas);

	// the head turns a little toward the pointer
	let mx = 0, my = 0, tx = 0, ty = 0;
	const onMove = (e: PointerEvent) => {
		tx = (e.clientX / window.innerWidth - 0.5) * 2;
		ty = (e.clientY / window.innerHeight - 0.5) * 2;
	};
	window.addEventListener('pointermove', onMove);

	// draw only while it is on screen; phones get 30 fps
	let visible = true;
	const seen = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
	seen.observe(canvas);
	let raf = 0, alive = true, odd = false;
	const start = performance.now();
	function frame(now: number) {
		if (!alive) return;
		odd = !odd;
		if (!visible || document.hidden || (LIGHT && odd)) {
			raf = requestAnimationFrame(frame);
			return;
		}
		const t = (now - start) / 1000;
		mx += (tx - mx) * 0.04;
		my += (ty - my) * 0.04;
		const intro = REDUCED ? 1 : 1 - (1 - Math.min(t / 1.6, 1)) ** 4;
		pivot.rotation.y = (REDUCED ? 0 : Math.sin(t * 0.5) * 0.28) + mx * 0.35 - (1 - intro) * 1.4;
		pivot.rotation.x = my * 0.15 + (REDUCED ? 0 : Math.sin(t * 0.7) * 0.04);
		pivot.position.y = REDUCED ? 0 : Math.sin(t * 0.9) * 14;
		pivot.scale.setScalar(0.75 + 0.25 * intro);
		for (const f of feathers) {
			const life = 1400;
			const y = 700 - (((t + f.phase * 3) * f.speed) % life);
			f.mesh.position.set(f.x + Math.sin(t * 0.8 + f.phase) * 60, y, f.z);
			f.mesh.rotation.set(Math.sin(t * f.spin + f.phase) * 0.5, Math.sin(t * f.spin * 0.7 + f.phase) * 0.9, Math.sin(t * 0.6 + f.phase) * 0.7);
		}
		renderer.render(scene, camera);
		if (!REDUCED) raf = requestAnimationFrame(frame);
	}
	raf = requestAnimationFrame(frame);

	// the page goes away: free the GPU
	return () => {
		alive = false;
		cancelAnimationFrame(raf);
		observer.disconnect();
		seen.disconnect();
		window.removeEventListener('pointermove', onMove);
		scene.traverse((o) => {
			if (o instanceof THREE.Mesh) o.geometry.dispose();
		});
		renderer.dispose();
	};
}
