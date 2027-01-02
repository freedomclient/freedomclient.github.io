import { API, DOWNLOAD, DISCORD, GITHUB, TITLES, TITLE_SCORES, TITLE_COLORS, REDUCED } from './config';
import { FEATURES, SHOTS } from './features';
import { SKINS } from './skins';
import { esc, num, hours, title, nickLink, err } from './util';
import { parallax, reveals, countUp } from './motion';
import { paintTee, playerSkin } from './tee';
import { showcase, setTint, savedLook, LOOKS } from './showcase';
import type { Account, AdminAccount, ApiResult, Player } from './types';
import type { FeatureItem } from './features';
import { CONTACT, PRIVACY, TERMS, UPDATED } from './legal';

const app = document.getElementById('app')!;
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
let me: Account | null | undefined = undefined; // undefined: not asked yet, null: signed out

let heroStop: (() => void) | null = null;
async function api(path: string, body?: unknown): Promise<ApiResult> {
	const headers: Record<string, string> = {};
	const options: RequestInit = { headers };
	if (body !== undefined) {
		options.method = 'POST';
		headers['content-type'] = 'application/json';
		options.body = JSON.stringify(body);
	}
	let response: Response;
	try {
		const token = localStorage.getItem('fc_token');
		if (token) headers.authorization = `Bearer ${token}`;
		response = await fetch(API + path, options);
	} catch {
		return { error: 'network' };
	}
	try {
		return await response.json();
	} catch {
		return { error: 'internal' };
	}
}

async function loadMe(force = false): Promise<Account | null> {
	if (me === undefined || force) {
		const r: ApiResult = localStorage.getItem('fc_token') ? await api('/v1/me') : {};
		if (r.error === 'signed_out') localStorage.removeItem('fc_token');
		me = r.account || null;
	}
	const nav = $<HTMLAnchorElement>('nav-account');
	nav.textContent = me ? me.nick : 'Войти';
	nav.href = me ? '#/me' : '#/login';
	$('nav-admin').hidden = !me?.admin;
	return me ?? null;
}

function setNav(name: string) {
	for (const a of document.querySelectorAll<HTMLElement>('header [data-nav]')) a.classList.toggle('on', a.dataset.nav === name);
}

function leaderTable(players: Player[], highlight?: string | null, animate = false) {
	if (!players.length) return '<p class="empty">Пока никого. Зарегистрируй игровой ник и сыграй пару забегов в FreedomClient, чтобы попасть сюда первым.</p>';
	return `<div class="scroll"><table>
		<thead><tr><th>#</th><th>Игрок</th><th>Титул</th><th class="n">Очки</th><th class="n hide-s">Сейвы</th><th class="n hide-s">Аледы</th><th class="n hide-s">Забеги</th><th class="n">Часы</th></tr></thead>
		<tbody>${players
			.map(
				(p, i) => `<tr class="${p.rank <= 3 ? 'top' : ''}${highlight && p.nick === highlight ? ' me' : ''}${animate ? ' rv' : ''}" data-d="${Math.min(i, 12) * 40}" data-dx="70">
			<td class="rank">${String(p.rank).padStart(2, '0')}</td><td class="nick">${nickLink(p.nick, p)}</td><td>${title(p.title)}</td>
			<td class="n">${num(p.score)}</td><td class="n hide-s">${num(p.saves)}</td><td class="n hide-s">${num(p.aleds)}</td><td class="n hide-s">${num(p.runs)}</td><td class="n">${hours(p.hours)}</td></tr>`
			)
			.join('')}</tbody>
	</table></div>`;
}

const pad2 = (n: number) => String(n).padStart(2, '0');
const label = (n: number, text: string) => `<span class="k"><i>${pad2(n)}</i>${text}</span>`;

function pageHead(n: number, k: string, h: string, lead: string) {
	return `<div class="ph">
		<div class="rv" data-dx="-60">${label(n, k)}</div>
		<h1 class="rv" data-d="60" data-dx="-120">${h}</h1>
		${lead ? `<p class="lead rv" data-d="140" data-dx="-80">${lead}</p>` : ''}
	</div>`;
}

// admin: players online now, peak and average (from the samples the Worker takes every 5 minutes)
async function adminOnline() {
	const r = await api('/v1/me/admin/online', {});
	const set = (id: string, v: string) => {
		const el = document.getElementById(id);
		if (el) el.textContent = v;
	};
	const note = document.getElementById('ao-note');
	if (r.error || typeof r.now !== 'number') {
		['ao-now', 'ao-peak', 'ao-avg', 'ao-rec'].forEach((id) => set(id, '—'));
		if (note) note.textContent = 'Онлайн появится после обновления Worker в Cloudflare.';
		return;
	}
	set('ao-now', num(r.now));
	// the all-time record (older Worker: none)
	const rec = r.record as { peak: number | null; at: number | null; since: number | null } | undefined;
	const date = (t: number, time = false) => new Date(t * 1000).toLocaleString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', ...(time ? { hour: '2-digit', minute: '2-digit' } : {}) });
	set('ao-rec', rec && rec.peak !== null ? num(rec.peak) : '—');
	set('ao-rec-k', rec && rec.at ? `Рекорд, ${date(rec.at, true)}` : 'Рекорд за всё время');
	const recNote = rec && rec.since ? ` Рекорд считается с ${date(rec.since)}.` : '';
	const day = r.day as { peak: number | null; avg: number | null; since: number | null };
	const week = r.week as { peak: number | null; avg: number | null };
	if (day.peak === null) {
		set('ao-peak', '—');
		set('ao-avg', '—');
		if (note) note.textContent = 'Пик и среднее начнут считаться с первого игрока в клиенте после обновления Worker.';
		return;
	}
	set('ao-peak', num(day.peak));
	set('ao-avg', String(day.avg).replace('.', ','));
	const since = day.since && Date.now() / 1000 - day.since < 86400 - 600 ? ` Данные собираются с ${new Date(day.since * 1000).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}, поэтому сутки ещё неполные.` : '';
	if (note) note.textContent = `За 7 дней: пик ${num(week.peak ?? 0)}, в среднем ${String(week.avg ?? 0).replace('.', ',')}. Замер раз в 5 минут.${since}${recNote}`;
}

function featureCells(list: FeatureItem[], big = false) {
	// cards with an in-game screenshot first, then the ones without a picture in their own grid
	// (so no card stretches next to a taller one); numbers follow the shown order
	const withShot = list.filter((f) => SHOTS.has(f.n));
	const noShot = list.filter((f) => !SHOTS.has(f.n));
	const cell = (f: FeatureItem, i: number, at: number) => `<div class="cell rv${SHOTS.has(f.n) ? '' : ' noshot'}" data-cat="${f[0]}" data-d="${(i % 3) * 80}" data-dx="${60 + (i % 3) * 20}">
				<span class="k"><span>${pad2(at + i + 1)}</span><span>${f[0]}</span></span>
				${SHOTS.has(f.n) ? `<img class="shot" src="/features/${pad2(f.n)}.jpg" alt="${f[1]} в FreedomClient" loading="lazy" decoding="async" width="1280" height="720">` : ''}
				<b>${f[1]}</b><p>${f[2]}</p></div>`;
	const grid = (items: FeatureItem[], at: number, extra: string) =>
		items.length ? `<div class="cells${extra}">${items.map((f, i) => cell(f, i, at)).join('')}</div>` : '';
	return grid(withShot, 0, big ? ' big' : '') + grid(noShot, withShot.length, ' plain');
}

// little tees for the titles page: one per title, drawn once
function ladderTees() {
	const images = SKINS.map((src) => Object.assign(new Image(), { src }));
	app.querySelectorAll<HTMLCanvasElement>('canvas[data-t]').forEach((canvas) => {
		const k = Number(canvas.dataset.t);
		const draw = () => {
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			const w = canvas.clientWidth, h = canvas.clientHeight;
			canvas.width = w * dpr;
			canvas.height = h * dpr;
			const c = canvas.getContext('2d')!;
			c.setTransform(dpr, 0, 0, dpr, 0, 0);
			const big = canvas.dataset.big !== undefined;
			paintTee(c, images[k], w / 2, big ? h * 0.86 : h - 4, big ? h * 0.52 : Math.min(56, h * 0.62), 0.6, 0, 0, k, false, false);
		};
		if (images[k].complete) draw();
		else images[k].addEventListener('load', draw);
	});
}

interface OnlineServer {
	address: string;
	name: string | null;
	map: string | null;
	players: { name: string; title: number; account: boolean; afk?: boolean; dummy?: boolean; masked?: boolean; id?: number; skin?: { name: string; body?: number; feet?: number } }[];
	people?: number;
}

const CHEV_R = '<svg class="chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// the download button follows the chosen system; files come from the latest GitHub release
const OSES = [
	{ id: 'win', short: 'Win', name: 'Windows', re: /win64\.zip$|windows\.exe$/i },
	{ id: 'mac', short: 'Mac', name: 'macOS', re: /\.dmg$/i },
	{ id: 'lin', short: 'Linux', name: 'Linux', re: /linux.*\.tar\.xz$|linux$/i },
	{ id: 'apk', short: 'APK', name: 'Android', re: /\.apk$/i },
];
let releaseAssets: { name: string; url: string }[] | null = null;
async function downloads() {
	const guess = /android/i.test(navigator.userAgent) ? 'apk' : /mac/i.test(navigator.platform) ? 'mac' : /linux/i.test(navigator.platform) ? 'lin' : 'win';
	let chosen = localStorage.getItem('fc_os') || guess;
	const box = document.getElementById('os');
	if (!box) return;
	const apply = () => {
		const os = OSES.find((o) => o.id === chosen) || OSES[0];
		box.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.classList.toggle('on', b.dataset.os === os.id));
		const dl = document.getElementById('dl') as HTMLAnchorElement | null;
		if (!dl) return;
		const file = releaseAssets?.find((a) => os.re.test(a.name));
		dl.href = file ? file.url : DOWNLOAD;
		dl.innerHTML = `Скачать для ${os.name} ${CHEV_R}`;
	};
	box.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.onclick = () => {
		chosen = b.dataset.os!;
		localStorage.setItem('fc_os', chosen);
		apply();
	}));
	apply();
	if (!releaseAssets) {
		try {
			const r = await fetch('https://api.github.com/repos/snngsneg-lgtm/FreedomClient/releases/latest');
			const j = await r.json();
			releaseAssets = (j.assets || []).map((a: { name: string; browser_download_url: string }) => ({ name: a.name, url: a.browser_download_url }));
		} catch {
			releaseAssets = [];
		}
	}
	apply();
}

type Page = (params: URLSearchParams, arg?: string, extra?: string) => Promise<unknown>;

const pages: Record<string, Page> = {
	async home() {
		setNav('');
		const top3 = FEATURES.filter((f) => f.big);
		app.innerHTML = `
			<div class="show">
				<canvas id="show" class="show-tees" aria-label="Скины DDNet"></canvas>
				<div class="show-left">
					<h1 class="rv" data-d="60" data-dx="-120">Быстрый. Честный.<br>Свободный.</h1>
					<p class="lead rv" data-d="140" data-dx="-90">Бесплатный DDNet-клиент с открытым кодом. Статистика забегов, титулы над игроками, редактор глаз и ещё три десятка вещей, которых нет в обычном DDNet.</p>
				</div>
				<div class="show-right rv" data-d="160" data-dx="60">
					<div class="price"><b id="f-online">0</b><span>сейчас в игре</span></div>
					<div class="price small-p"><b id="f-accounts">0</b><span>аккаунтов</span></div>
					<p class="pick-k">Выбери систему:</p>
					<div class="sizes" id="os">${OSES.map((o) => `<button data-os="${o.id}" aria-label="${o.name}">${o.short}</button>`).join('')}</div>
					<a class="btn main dl" id="dl" href="${DOWNLOAD}">Скачать ${CHEV_R}</a>
				</div>
				<div class="show-foot">
					<div class="socials"><a href="${DISCORD}">Discord</a><a href="${GITHUB}">GitHub</a></div>
					<p class="show-tag">Разрешён на всех<br>серверах DDNet</p>
					<span class="skin-k" id="skin-k"></span>
				</div>
			</div>

			<section>
				<div class="sh">
					<div><div class="rv" data-dx="-60">${label(2, 'Функции')}</div><h2 class="rv" data-d="60" data-dx="-100">Главное</h2></div>
					<p class="lead rv" data-d="120" data-dx="-80">Клиент сам ищет обновления и ставит их одной кнопкой. Настройки лежат в своём файле и не мешают другим клиентам.</p>
				</div>
				${featureCells(top3, true)}
				<div class="more"><a class="btn" href="#/features">Все ${FEATURES.length} функций <span class="arr">→</span></a></div>
			</section>

			<section>
				<div class="sh">
					<div><div class="rv" data-dx="-60">${label(3, 'Лидерборд')}</div><h2 class="rv" data-d="60" data-dx="-100">Топ игроков</h2></div>
					<p class="lead rv" data-d="120" data-dx="-80">Зарегистрируй игровой ник, и сейвы, аледы и часы в клиенте начнут считаться сами.</p>
				</div>
				<div id="top"></div>
				<div class="more"><a class="btn" href="#/top">Весь лидерборд <span class="arr">→</span></a></div>
			</section>

			<div class="cta">
				<h2 class="rv" data-dx="-120">${me ? `Привет, ${esc(me.nick)}` : 'Закрепи свой ник'}</h2>
				<div class="row rv" data-d="100" data-dx="-60">${me ? '<a class="btn main" href="#/me">Мой аккаунт <span class="arr">→</span></a>' : '<a class="btn main" href="#/register">Создать аккаунт <span class="arr">→</span></a><a class="btn" href="#/titles">Титулы</a>'}</div>
			</div>`;
		const sc = showcase({
			canvas: $<HTMLCanvasElement>('show'),
			onChange: (i) => {
				setTint(i);
				const k = document.getElementById('skin-k');
				if (k) k.textContent = `скин ${LOOKS[i].name}`;
			},
		});
		heroStop = sc.stop;
		void downloads();
		reveals();
		const [summary, top] = await Promise.all([api('/v1/summary'), api('/v1/top?by=score'), loadMe()]);
		if (summary.online !== undefined && document.getElementById('f-online')) {
			countUp($('f-online'), summary.online);
			countUp($('f-accounts'), summary.accounts);
		}
		const box = document.getElementById('top');
		if (!box) return;
		box.innerHTML = top.players ? leaderTable(top.players.slice(0, 5), me?.nick, true) : '<p class="empty">Не загрузилось.</p>';
		reveals();
	},

	async features(params) {
		setNav('features');
		const cats = ['Все', 'Геймплей', 'Визуал', 'Инструменты'];
		const cat = cats.find((c) => c === params.get('c')) ?? 'Все';
		app.innerHTML = `${pageHead(2, 'Функции', 'Что умеет<br>клиент', 'Всё, что FreedomClient добавляет к обычному DDNet. Клиент сам ищет обновления и ставит их одной кнопкой.')}
			<div class="bar"><div class="tabs">${cats.map((c) => `<a href="#/features${c === 'Все' ? '' : `?c=${encodeURIComponent(c)}`}" class="${c === cat ? 'on' : ''}">${c}</a>`).join('')}</div>
			<span class="k">${FEATURES.filter((f) => cat === 'Все' || f[0] === cat).length} шт.</span></div>
			${featureCells(FEATURES.filter((f) => cat === 'Все' || f[0] === cat))}
			<div class="cta"><h2 class="rv" data-dx="-120">Попробуй сам</h2><div class="row rv" data-d="100" data-dx="-60"><a class="btn main" href="${DOWNLOAD}">Скачать <span class="arr">→</span></a><a class="btn" href="${GITHUB}">Исходный код</a></div></div>`;
		reveals();
	},

	async top(params) {
		setNav('top');
		const by = ['score', 'saves', 'aleds', 'runs', 'hours'].find((b) => b === params.get('by')) ?? 'score';
		const page = Math.max(parseInt(params.get('page') || '0', 10) || 0, 0);
		const names = { score: 'Очки', saves: 'Сейвы', aleds: 'Аледы', runs: 'Забеги', hours: 'Часы' };
		app.innerHTML = `${pageHead(3, 'Лидерборд', 'Лидерборд', 'Статистика и часы в FreedomClient считаются по игровому нику аккаунта.')}
			<div class="bar"><div class="tabs">${Object.entries(names).map(([k, v]) => `<a href="#/top?by=${k}" class="${k === by ? 'on' : ''}">${v}</a>`).join('')}</div><span class="k" id="total"></span></div>
			<div id="board" style="padding-bottom:80px"></div>`;
		reveals();
		const [r] = await Promise.all([api(`/v1/top?by=${by}&page=${page}`), loadMe()]);
		const board = document.getElementById('board');
		if (!board) return;
		if (!r.players) return (board.innerHTML = '<p class="empty">Не загрузилось.</p>');
		document.getElementById('total').textContent = `${num(r.total)} игроков`;
		const last = Math.max(Math.ceil(r.total / r.size) - 1, 0);
		board.innerHTML =
			leaderTable(r.players, me?.nick, true) +
			(last > 0
				? `<div class="pager"><span>${page > 0 ? `<a class="btn" href="#/top?by=${by}&page=${page - 1}">← Назад</a>` : ''}</span>
				<span class="k">${page + 1} / ${last + 1}</span>
				<span>${page < last ? `<a class="btn" href="#/top?by=${by}&page=${page + 1}">Дальше <span class="arr">→</span></a>` : ''}</span></div>`
				: '');
		reveals();
	},

	async titles() {
		setNav('titles');
		app.innerHTML = `${pageHead(4, 'Титулы', 'От Нуба<br>до Хакера', 'Клиент сам считает твои сейвы, аледы и забеги. Титул видят над твоим ником все игроки FreedomClient.')}
			<div class="ladder" style="margin-top:56px">${TITLES.map(
				(name, i) => `<div class="lad rv" data-d="${i * 70}" data-dx="90">
					<span class="num">${pad2(i + 1)}</span><canvas data-t="${i}"></canvas>
					<span class="name t${i}">${name}</span><span class="pts">${i + 1 < TITLES.length ? `${num(TITLE_SCORES[i])}–${num(TITLE_SCORES[i + 1] - 1)}` : `${num(TITLE_SCORES[i])}+`}</span></div>`
			).join('')}</div>
			<div class="formula">
				<div class="rv" data-dx="-60">${label(5, 'Как считаются очки')}</div>
				<div class="rv" data-d="80" data-dx="-80"><div class="eq">очки = сейвы <span>+</span> 3 × аледы <span>+</span> забеги ÷ 5</div>
				<p class="muted" style="margin-top:18px">Статистику ведёт сам клиент, а сайт следит, чтобы она росла не быстрее, чем можно играть.</p></div>
			</div>
			<div class="cta"><h2 class="rv" data-dx="-120">Какой титул у тебя?</h2><div class="row rv" data-d="100" data-dx="-60"><a class="btn main" href="${me ? '#/me' : '#/register'}">${me ? 'Мой аккаунт' : 'Узнать'} <span class="arr">→</span></a></div></div>`;
		ladderTees();
		reveals();
	},

	async user(_params, nick = '') {
		setNav('top');
		app.innerHTML = '';
		const r = await api(`/v1/player/${encodeURIComponent(nick)}`);
		if (!r.player) {
			app.innerHTML = `<div class="simple"><h1>${esc(nick)}</h1><p class="lead">Такого аккаунта нет.</p><a class="btn" href="#/top">← Лидерборд</a></div>`;
			return;
		}
		const p: Player = r.player;
		app.innerHTML = `${profile(p, 'Игрок')}<div style="height:96px"></div>`;
		profileReady(p);
	},

	async register() {
		setNav('account');
		if (await loadMe()) return go('#/me');
		app.innerHTML = formPage(5, 'Аккаунт', 'Регистрация', 'Укажи свой игровой ник. По нему в лидерборд пойдут сейвы, аледы и часы в FreedomClient.', `
			<form class="form" id="f">
				<label>Игровой ник</label><input name="nick" maxlength="15" autocomplete="username" required>
				<div class="hint">Точно как в DDNet, до 15 символов.</div>
				<label>Почта</label><input name="email" type="email" autocomplete="email" required>
				<label>Пароль</label><input name="password" type="password" minlength="8" autocomplete="new-password" required>
				<label class="check"><input type="checkbox" name="agree" value="1" required><span>Мне есть 13 лет, я принимаю <a class="ul" href="#/terms" target="_blank">правила</a> и <a class="ul" href="#/privacy" target="_blank">политику конфиденциальности</a>. Ник, титул и статистика будут видны всем в лидерборде.</span></label>
				<button class="btn main">Создать аккаунт <span class="arr">→</span></button>
				<div class="msg" id="m"></div>
				<p class="small muted" style="margin-top:24px">Уже есть аккаунт? <a class="ul" href="#/login">Войти</a></p>
			</form>`);
		form(async (data) => {
			if (!data.agree) return fail('Нужно принять правила и политику конфиденциальности.');
			const r = await api('/v1/auth/register', { email: data.email, nick: data.nick, password: data.password });
			if (r.error) return fail(err(r.error));
			sessionStorage.setItem('fc_mail', data.email);
			go('#/check-mail', r.dev_link);
		});
	},

	async 'check-mail'(_params, _arg, devLink) {
		setNav('account');
		const email = sessionStorage.getItem('fc_mail') || '';
		app.innerHTML = simple('Проверь почту', `<p class="lead">Мы отправили письмо со ссылкой на <b style="color:var(--text)">${esc(email)}</b>. Открой её, чтобы подтвердить аккаунт. Ссылка работает 48 часов.</p>
			<div class="spam-note">Письмо может попасть в <b>«Спам»</b> или «Промоакции». Если его нет во входящих, загляни туда и нажми «Не спам», чтобы следующие письма приходили нормально. Отправитель: freedomclient.noreply@gmail.com.</div>
			<button class="btn" id="again">Отправить ещё раз</button><div class="msg" id="m"></div>
			${devLink ? `<p class="small muted" style="margin-top:20px">Тестовый режим, ссылка: <a class="ul" href="${esc(devLink)}">${esc(devLink)}</a></p>` : ''}`);
		const again = $<HTMLButtonElement>('again');
		again.onclick = async () => {
			again.disabled = true;
			const r = await api('/v1/auth/resend', { email });
			msg(r.error ? err(r.error) : 'Отправили ещё раз.', !r.error);
			setTimeout(() => (again.disabled = false), 20000);
		};
		reveals();
	},

	async verify(params) {
		setNav('account');
		// the password shows that the letter is about your own registration, not about one somebody made with your address
		app.innerHTML = formPage(5, 'Аккаунт', 'Почта', 'Введи пароль, который указал при регистрации. Если ты не регистрировался, просто закрой страницу.', `
			<form class="form" id="f">
				<label>Пароль</label><input name="password" type="password" autocomplete="current-password" required>
				<button class="btn main">Подтвердить почту <span class="arr">→</span></button><div class="msg" id="m"></div>
				<p class="small muted" style="margin-top:24px">Забыл пароль? <a class="ul" href="#/register">Зарегистрируйся заново</a></p>
			</form>`);
		form(async (data) => {
			const r = await api('/v1/auth/verify', { token: params.get('t') || '', password: data.password });
			if (r.error === 'nick_taken') {
				app.innerHTML = simple('Ник уже заняли', `<p class="lead">Кто-то подтвердил этот ник раньше тебя.</p><p style="margin-top:28px"><a class="btn main" href="#/register">Другой ник <span class="arr">→</span></a></p>`);
				return reveals();
			}
			if (r.error === 'bad_token' || r.error === 'email_taken') {
				app.innerHTML = simple('Ссылка не подошла', `<p class="lead">Она устарела или уже использована.</p><div class="row" style="margin-top:28px"><a class="btn main" href="#/login">Войти</a><a class="btn" href="#/register">Регистрация</a></div>`);
				return reveals();
			}
			if (!r.token) return fail(err(r.error));
			localStorage.setItem('fc_token', r.token);
			history.replaceState(null, '', '#/verified');
			await loadMe(true);
			app.innerHTML = simple('Почта подтверждена', `<p class="lead">Ник <b style="color:var(--text)">${esc(r.nick)}</b> теперь твой. Играй в FreedomClient под ним, и статистика с часами пойдут в лидерборд сами.</p>
				<p style="margin-top:28px"><a class="btn main" href="#/me">В аккаунт <span class="arr">→</span></a></p>`);
			reveals();
		});
	},

	async admin(params) {
		setNav('admin');
		if (!(await loadMe(true))) return go('#/login');
		if (!me!.admin) {
			app.innerHTML = simple('Нет доступа', '<p class="lead">Эта страница только для админов.</p>');
			return reveals();
		}
		const q = params.get('q') || '';
		app.innerHTML = `${pageHead(0, 'Админ', 'Аккаунты', 'Поиск по нику, почте или номеру. Здесь можно сменить ник игроку или удалить фейковый аккаунт.').replace('<i>00</i>', '')}
			<div class="stats adm-online rv" data-dx="0" data-dy="20">
				<div><b id="ao-now">…</b><span>Онлайн сейчас</span></div>
				<div><b id="ao-peak">…</b><span>Пик за 24 часа</span></div>
				<div><b id="ao-avg">…</b><span>Средний за 24 часа</span></div>
				<div><b id="ao-rec">…</b><span id="ao-rec-k">Рекорд за всё время</span></div>
			</div>
			<p class="k adm-online-note" id="ao-note"></p>
			<form class="adm-search rv" id="as" data-dx="0" data-dy="20"><input name="q" placeholder="Ник, почта или номер" value="${esc(q)}" autocomplete="off"><button class="btn main">Найти</button></form>
			<p class="k" id="adm-total" style="margin:22px 0 0"></p>
			<div id="adm-list" class="adm-list"></div>
			<div class="adm-ban-box">
				<p class="k" style="margin:0 0 12px">Запрет почты</p>
				<form class="adm-search" id="ab"><input name="email" type="email" placeholder="Почта" autocomplete="off"><button class="btn" data-ban="1">Запретить</button><button class="btn" data-ban="0">Разрешить</button></form>
				<p class="small muted" style="margin:10px 0 0">На запрещённую почту нельзя зарегистрироваться. Варианты того же Gmail (с точками или с +меткой) считаются той же почтой.</p>
				<div class="msg" id="abm"></div>
			</div><div style="height:96px"></div>`;
		reveals();
		$<HTMLFormElement>('as').onsubmit = (e) => {
			e.preventDefault();
			const value = String(new FormData(e.target as HTMLFormElement).get('q') || '').trim();
			go(value ? `#/admin?q=${encodeURIComponent(value)}` : '#/admin');
		};
		$<HTMLFormElement>('ab').onsubmit = async (e) => {
			e.preventDefault();
			const f = e.target as HTMLFormElement;
			const ban = ((e as SubmitEvent).submitter as HTMLButtonElement | null)?.dataset.ban !== '0';
			const email = String(new FormData(f).get('email') || '').trim();
			const m = $('abm');
			if (!email) return;
			const res = await api('/v1/me/admin/ban', { email, ban });
			m.className = `msg ${res.error ? 'err' : 'ok'}`;
			m.textContent = res.error ? (res.error === 'not_found' ? 'Обнови Worker в Cloudflare.' : err(res.error)) : ban ? 'Почта в запрете.' : 'Запрет снят.';
		};
		void adminOnline();
		const r = await api('/v1/me/admin/search', { q });
		const list = $('adm-list');
		if (r.error) return void (list.innerHTML = `<p class="empty">${r.error === 'not_found' ? 'Админка ещё не включена на сервере: обнови Worker в Cloudflare.' : esc(err(r.error))}</p>`);
		$('adm-total').textContent = `${q ? `Найдено: ${r.accounts.length}` : 'Последние 50'} · всего аккаунтов ${num(r.total)}${r.flagged ? ` · с пометкой о накрутке ${num(r.flagged)} (они сверху)` : ''}`;
		const accounts = r.accounts as AdminAccount[];
		if (!accounts.length) return void (list.innerHTML = '<p class="empty">Никого не нашли.</p>');
		list.innerHTML = accounts
			.map(
				(a) => `<div class="adm panel" data-id="${a.id}">
				<div class="adm-head">
					<div><a class="adm-nick" href="#/u/${encodeURIComponent(a.nick)}">${esc(a.nick)}</a> <span class="muted small">#${a.id}</span>
					<div class="muted small">${esc(a.email)}${a.verified ? '' : ' · <span style="color:#ff8a80">почта не подтверждена</span>'}${a.has_key ? ' · ключ' : ''}</div></div>
					<div class="muted small adm-meta">с ${when(a.created)}${a.seen ? ` · был ${ago(a.seen)}` : ''}<br><span class="adm-stats">${num(a.score)} очк · ${hours(a.hours)} ч</span></div>
				</div>
				${a.flag ? `<div class="adm-flag"><b>Накрутка:</b> ${esc(a.flag)}${a.flagged ? `, ${ago(a.flagged)}` : ''}. Очки не засчитываются, в топе не показан. <button class="btn" data-act="unflag">Снять пометку</button></div>` : ''}
				<div class="muted small adm-raw">${
					a.raw
						? a.raw.none
							? `Клиент ${esc(a.raw.v || '')} не шлёт статистику (${ago(a.raw.t)})`
							: `Клиент ${esc(a.raw.v || '')} шлёт: сейвы ${num(a.raw.saves!)}, аледы ${num(a.raw.aleds!)}, забеги ${num(a.raw.runs!)}, фризы ${num(a.raw.freezes!)} · ${ago(a.raw.t)}${a.counted ? ` · засчитано ${ago(a.counted)}` : ''}`
						: 'Клиент ещё не присылал статистику после обновления сервера'
				}</div>
				<div class="adm-actions">
					<input class="adm-new" value="${esc(a.nick)}" maxlength="15" aria-label="Новый ник">
					<button class="btn" data-act="nick">Сменить ник</button>
					<button class="btn danger" data-act="delete">Удалить</button>
				</div>
				<div class="adm-actions">
					<input class="adm-mail" type="email" placeholder="Новая почта" aria-label="Новая почта">
					<button class="btn" data-act="email">Сменить почту</button>
				</div>
				<div class="adm-actions">
					<input class="adm-pts" type="number" step="1" placeholder="Поинты, напр. 350 или -50" aria-label="Сколько поинтов добавить">
					<button class="btn" data-act="points-add">Добавить поинты</button>
				</div>
				<div class="adm-actions">
					<button class="btn" data-act="hours">Очистить часы</button>
					<button class="btn" data-act="points">Очистить поинты</button>
				</div>
				<label class="check adm-time"><input type="checkbox" class="adm-wipe"><span>При удалении стереть и часы этого ника (если ник фейковый, часы обычно принадлежат настоящему игроку: не стирай)</span></label>
				<label class="check adm-time"><input type="checkbox" class="adm-ban" checked><span>При удалении запретить регистрацию на эту почту</span></label>
				<div class="msg"></div>
			</div>`
			)
			.join('');
		list.querySelectorAll<HTMLElement>('.adm').forEach((card) => {
			const id = Number(card.dataset.id);
			const a = accounts.find((x) => x.id === id)!;
			const out = card.querySelector<HTMLElement>('.msg')!;
			const show = (text: string, ok: boolean) => ((out.textContent = text), (out.className = `msg ${ok ? 'ok' : 'err'}`));
			card.querySelector<HTMLButtonElement>('[data-act="nick"]')!.onclick = async (e) => {
				const button = e.currentTarget as HTMLButtonElement;
				const nick = card.querySelector<HTMLInputElement>('.adm-new')!.value.trim();
				if (!nick || nick === a.nick) return show('Впиши новый ник.', false);
				if (!confirm(`Сменить ник ${a.nick} → ${nick}? Часы старого ника перейдут на новый.`)) return;
				button.disabled = true;
				const res = await api('/v1/me/admin/nick', { id, nick });
				button.disabled = false;
				if (res.error) return show(res.error === 'nick_taken' ? 'Этот ник уже занят другим аккаунтом.' : err(res.error), false);
				a.nick = res.nick;
				card.querySelector<HTMLAnchorElement>('.adm-nick')!.textContent = res.nick;
				card.querySelector<HTMLAnchorElement>('.adm-nick')!.href = `#/u/${encodeURIComponent(res.nick)}`;
				show(`Готово, теперь ник ${res.nick}.`, true);
			};
			card.querySelector<HTMLButtonElement>('[data-act="email"]')!.onclick = async (e) => {
				const button = e.currentTarget as HTMLButtonElement;
				const email = card.querySelector<HTMLInputElement>('.adm-mail')!.value.trim();
				if (!email) return show('Впиши новую почту.', false);
				if (!confirm(`Отправить ссылку на ${email}? Почта аккаунта ${a.nick} сменится, когда по ней перейдут.`)) return;
				button.disabled = true;
				const res = await api('/v1/me/admin/email', { id, email });
				button.disabled = false;
				if (res.error)
					return show(res.error === 'email_taken' ? 'На эту почту уже есть другой аккаунт.' : res.error === 'same_email' ? 'Это и так его почта.' : res.error === 'not_found' ? 'Смена почты ещё не включена на сервере: обнови Worker.' : err(res.error), false);
				show(`Письмо отправлено на ${email}. Почта сменится, когда игрок откроет ссылку (48 часов). Письмо может попасть в «Спам».`, true);
			};
			const stats = () => (card.querySelector<HTMLElement>('.adm-stats')!.textContent = `${num(a.score)} очк · ${hours(a.hours)} ч`);
			const clear = (what: 'hours' | 'points') => async (e: Event) => {
				const button = e.currentTarget as HTMLButtonElement;
				const label = what === 'hours' ? `часы ника ${a.nick} (${hours(a.hours)} ч)` : `поинты ${a.nick} (${num(a.score)} очк: сейвы, аледы, раны, фризы)`;
				if (!confirm(`Обнулить ${label}? Вернуть их будет нельзя.`)) return;
				button.disabled = true;
				const res = await api('/v1/me/admin/clear', { id, what });
				button.disabled = false;
				if (res.error) return show(res.error === 'not_found' ? 'Очистка ещё не включена на сервере: обнови Worker.' : err(res.error), false);
				if (what === 'hours') a.hours = 0;
				else a.score = 0;
				stats();
				show(what === 'hours' ? 'Часы обнулены.' : 'Поинты обнулены, дальше считаются с нуля.', true);
			};
			card.querySelector<HTMLButtonElement>('[data-act="points-add"]')!.onclick = async (e) => {
				const button = e.currentTarget as HTMLButtonElement;
				const add = Math.trunc(Number(card.querySelector<HTMLInputElement>('.adm-pts')!.value));
				if (!add) return show('Впиши, сколько поинтов добавить (минус, чтобы убрать).', false);
				if (!confirm(`${add > 0 ? 'Добавить' : 'Убрать'} ${num(Math.abs(add))} очк ${add > 0 ? 'аккаунту' : 'у аккаунта'} ${a.nick}?`)) return;
				button.disabled = true;
				const res = await api('/v1/me/admin/points', { id, add });
				button.disabled = false;
				if (res.error) return show(res.error === 'not_found' ? 'Начисление ещё не включено на сервере: обнови Worker.' : err(res.error), false);
				a.score = res.score;
				stats();
				card.querySelector<HTMLInputElement>('.adm-pts')!.value = '';
				show(`Готово, теперь ${num(res.score)} очк (бонус ${num(res.bonus)}). Он сохранится, клиент считает дальше поверх.`, true);
			};
			const unflag = card.querySelector<HTMLButtonElement>('[data-act="unflag"]');
			if (unflag)
				unflag.onclick = async () => {
					if (!confirm(`Снять пометку о накрутке с ${a.nick}? Очки снова начнут считаться со следующего отчёта клиента (накрученное не засчитается). Если накрутка продолжится, пометка вернётся сама.`)) return;
					unflag.disabled = true;
					const res = await api('/v1/me/admin/unflag', { id });
					if (res.error) return (unflag.disabled = false), show(res.error === 'not_found' ? 'Обнови Worker в Cloudflare.' : err(res.error), false);
					card.querySelector('.adm-flag')?.remove();
					show('Пометка снята.', true);
				};
			card.querySelector<HTMLButtonElement>('[data-act="hours"]')!.onclick = clear('hours');
			card.querySelector<HTMLButtonElement>('[data-act="points"]')!.onclick = clear('points');
			card.querySelector<HTMLButtonElement>('[data-act="delete"]')!.onclick = async (e) => {
				const button = e.currentTarget as HTMLButtonElement;
				const wipe = card.querySelector<HTMLInputElement>('.adm-wipe')!.checked;
				const ban = card.querySelector<HTMLInputElement>('.adm-ban')!.checked;
				if (!confirm(`Удалить аккаунт ${a.nick} (${a.email}) навсегда?${wipe ? ' Часы ника тоже сотрутся.' : ''}${ban ? ' На эту почту больше нельзя будет зарегистрироваться.' : ''}`)) return;
				button.disabled = true;
				const res = await api('/v1/me/admin/delete', { id, with_time: wipe, ban });
				if (res.error) return (button.disabled = false), show(err(res.error), false);
				card.classList.add('gone');
				card.innerHTML = `<p class="muted" style="margin:0">Аккаунт ${esc(a.nick)} удалён.${res.banned ? ' Почта в запрете.' : ''}</p>`;
			};
		});
	},

	async online() {
		setNav('online');
		clearInterval(onlineTimer);
		app.innerHTML = `${pageHead(5, 'В сети', 'Кто сейчас<br>в игре', 'Игроки FreedomClient на серверах прямо сейчас, со своими скинами. Обновляется само.')}
			<p class="k" id="on-total" style="margin:0 0 8px"></p>
			<div id="on-list"></div><div style="height:96px"></div>`;
		reveals();
		const draw = async () => {
			const r = await api('/v1/online');
			const list = document.getElementById('on-list');
			if (!list) return clearInterval(onlineTimer);
			if (r.error) return void (list.innerHTML = `<p class="empty">${r.error === 'not_found' ? 'Список ещё не включён на сервере: обнови Worker.' : esc(err(r.error))}</p>`);
			const servers = r.servers as OnlineServer[];
			$('on-total').textContent = r.players ? `${num(r.players)} ${plural(r.players, 'игрок', 'игрока', 'игроков')} на ${num(servers.length)} ${plural(servers.length, 'сервере', 'серверах', 'серверах')}` : '';
			if (!servers.length) return void (list.innerHTML = '<p class="empty">Сейчас никого. Загляни позже.</p>');
			list.innerHTML = servers
				.map(
					(s) => `<section class="srv">
					<div class="srv-head"><b>${esc(s.name || s.address)}</b><span class="muted small">${s.map ? `${esc(s.map)} · ` : ''}${s.people ?? s.players.length} ${plural(s.people ?? s.players.length, 'игрок', 'игрока', 'игроков')}${s.players.some((p) => p.dummy) ? ' и дамик' : ''}</span></div>
					<div class="on-grid">${s.players
						.map(
							(p, i) => `<div class="on-p${p.afk ? ' afk' : ''}${p.dummy ? ' dummy' : ''}">
							<canvas class="on-tee" data-s="${servers.indexOf(s)}" data-i="${i}"></canvas>
							<div class="on-name">${p.account ? `<a href="#/u/${encodeURIComponent(p.masked && p.id ? `#${p.id}` : p.name)}">${esc(p.name)}</a>` : esc(p.name)}</div>
							${p.dummy ? '<div class="on-title muted">дамик</div>' : p.title >= 0 ? `<div class="on-title t${p.title}">${TITLES[Math.min(p.title, TITLES.length - 1)]}</div>` : '<div class="on-title muted">без титула</div>'}
						</div>`
						)
						.join('')}</div>
				</section>`
				)
				.join('');
			list.querySelectorAll<HTMLCanvasElement>('canvas.on-tee').forEach(async (canvas) => {
				const p = servers[Number(canvas.dataset.s)].players[Number(canvas.dataset.i)];
				const img = await playerSkin(p.skin, API);
				if (!img || !canvas.isConnected) return;
				const dpr = Math.min(window.devicePixelRatio || 1, 2);
				const w = canvas.clientWidth, h = canvas.clientHeight;
				canvas.width = w * dpr;
				canvas.height = h * dpr;
				const c = canvas.getContext('2d')!;
				c.setTransform(dpr, 0, 0, dpr, 0, 0);
				paintTee(c, img, w / 2, h - 4, Math.min(w, h) * 0.78, 0.5, 0, 0, Math.max(0, p.title), false, false);
			});
		};
		await draw();
		onlineTimer = window.setInterval(draw, 30000);
	},

	async privacy() {
		setNav('legal');
		app.innerHTML = legalPage('Политика конфиденциальности', 'Какие данные собирают сайт и клиент, зачем, сколько хранят и как их удалить.', PRIVACY);
		reveals();
	},

	async terms() {
		setNav('legal');
		app.innerHTML = legalPage('Правила', 'Короткие правила для аккаунтов, лидерборда и титулов.', TERMS);
		reveals();
	},

	// the link from the letter about a new e-mail (an admin started the change)
	async email(params) {
		setNav('account');
		app.innerHTML = simple('Проверяем…', '');
		const r = await api('/v1/auth/email', { token: params.get('t') || '' });
		history.replaceState(null, '', '#/');
		if (r.ok) app.innerHTML = simple('Почта сменена', `<p class="lead">Теперь у аккаунта <b style="color:var(--text)">${esc(r.nick)}</b> почта <b style="color:var(--text)">${esc(r.email)}</b>. Входи по нику или по новой почте.</p><p style="margin-top:28px"><a class="btn main" href="#/login">Войти <span class="arr">→</span></a></p>`);
		else app.innerHTML = simple('Ссылка не подошла', `<p class="lead">${r.error === 'email_taken' ? 'На эту почту уже есть другой аккаунт.' : 'Она устарела или уже использована.'} Напиши в поддержку: <a class="ul" href="mailto:${CONTACT}">${CONTACT}</a>.</p>`);
		reveals();
	},

	async verified() {
		go('#/me');
	},

	async login() {
		setNav('account');
		if (await loadMe()) return go('#/me');
		app.innerHTML = formPage(5, 'Аккаунт', 'Вход', 'Войди по игровому нику или почте.', `
			<form class="form" id="f">
				<label>Ник или почта</label><input name="login" autocomplete="username" required>
				<label>Пароль</label><input name="password" type="password" autocomplete="current-password" required>
				<button class="btn main">Войти <span class="arr">→</span></button>
				<div class="msg" id="m"></div>
				<p class="small muted" style="margin-top:24px"><a class="ul" href="#/register">Регистрация</a> &nbsp;·&nbsp; <a class="ul" href="#/forgot">Забыл пароль</a></p>
			</form>`);
		form(async (data) => {
			const r = await api('/v1/auth/login', data);
			if (r.token) localStorage.setItem('fc_token', r.token);
			if (r.error === 'not_verified') {
				sessionStorage.setItem('fc_mail', r.email);
				return go('#/check-mail');
			}
			if (r.error) return fail(err(r.error));
			await loadMe(true);
			go('#/me');
		});
	},

	async forgot() {
		setNav('account');
		app.innerHTML = formPage(5, 'Аккаунт', 'Новый пароль', 'Пришлём ссылку для смены пароля на почту аккаунта.', `
			<form class="form" id="f">
				<label>Почта аккаунта</label><input name="email" type="email" autocomplete="email" required>
				<button class="btn main">Прислать ссылку <span class="arr">→</span></button><div class="msg" id="m"></div>
			</form>`);
		form(async (data) => {
			const r = await api('/v1/auth/forgot', data);
			if (r.error) return fail(err(r.error));
			msg('Если такой аккаунт есть, письмо уже в пути. Не видно? Проверь «Спам».', true);
		});
	},

	async reset(params) {
		setNav('account');
		app.innerHTML = formPage(5, 'Аккаунт', 'Новый пароль', 'Придумай новый пароль, минимум 8 символов.', `
			<form class="form" id="f">
				<label>Новый пароль</label><input name="password" type="password" minlength="8" autocomplete="new-password" required>
				<button class="btn main">Сохранить</button><div class="msg" id="m"></div>
			</form>`);
		form(async (data) => {
			const r = await api('/v1/auth/reset', { token: params.get('t'), password: data.password });
			if (r.error) return fail(err(r.error));
			app.innerHTML = simple('Пароль сменён', '<p style="margin-top:12px"><a class="btn main" href="#/login">Войти <span class="arr">→</span></a></p>');
			reveals();
		});
	},

	async me() {
		setNav('account');
		if (!(await loadMe(true))) return go('#/login');
		const pub = await api(`/v1/player/${encodeURIComponent(me!.nick)}`);
		const p: Account = { ...me!, ...(pub.player || {}) };
		app.innerHTML = `${profile(p, `Мой аккаунт · ${esc(p.email)}`)}
			<p class="muted" style="margin:24px 0 0">Статистика и часы идут в лидерборд сами, пока ты играешь в FreedomClient под ником <b style="color:var(--text)">${esc(p.nick)}</b>.</p>

			<div class="sub" style="margin-top:56px;border-top:1px solid var(--line)">
				<div>${label(6, 'Защита ника')}</div>
				<div>
					<p class="lead" style="margin-bottom:24px">${p.has_key ? 'Ник защищён: считается только клиент с твоим ключом, и титул над ником только у него.' : 'Необязательно. Если кто-то играет под твоим ником, создай ключ и вставь его в клиент. Тогда считаться будет только твой клиент.'}</p>
					<div id="key"></div>
					<button class="btn${p.has_key ? '' : ' main'}" id="newkey">${p.has_key ? 'Создать новый ключ' : 'Защитить ник ключом'}</button>
					${p.has_key ? '<div class="hint">Старый ключ перестанет работать.</div>' : ''}
				</div>
			</div>

			<div class="sub">
				<div>${label(7, 'Ник')}</div>
				<form class="form" id="nickf">
					<p class="muted" style="margin-top:0">Поинты и титул остаются на аккаунте, часы переходят на новый ник. Менять можно раз в 7 дней. Не забудь поставить тот же ник в клиенте.</p>
					<label>Новый ник</label><input name="nick" maxlength="15" value="${esc(p.nick)}" autocomplete="off" required>
					<label>Пароль</label><input name="password" type="password" autocomplete="current-password" required>
					<button class="btn">Сменить ник</button><div class="msg" id="nm"></div>
				</form>
			</div>

			<div class="sub">
				<div>${label(8, 'Пароль')}</div>
				<form class="form" id="f">
					<label style="margin-top:0">Текущий пароль</label><input name="old" type="password" autocomplete="current-password" required>
					<label>Новый пароль</label><input name="password" type="password" minlength="8" autocomplete="new-password" required>
					<button class="btn">Сменить</button><div class="msg" id="m"></div>
				</form>
			</div>

			<div class="sub">
				<div>${label(9, 'Ещё')}</div>
				<div class="row"><a class="btn" href="#/u/${encodeURIComponent(p.nick)}">Публичный профиль <span class="arr">→</span></a>${p.admin ? '<a class="btn" href="#/admin">Админ-панель <span class="arr">→</span></a>' : ''}<button class="btn" id="out">Выйти</button></div>
			</div>

			<div class="sub">
				<div>${label(10, 'Удалить аккаунт')}</div>
				<form class="form" id="del">
					<p class="muted" style="margin-top:0">Удалятся почта, пароль, статистика, ключ, сессии и часы ника <b style="color:var(--text)">${esc(p.nick)}</b>. Вернуть их будет нельзя, а ник освободится.</p>
					<label>Пароль</label><input name="password" type="password" autocomplete="current-password" required>
					<button class="btn danger">Удалить навсегда</button><div class="msg" id="dm"></div>
				</form>
			</div>`;
		profileReady(p);

		const newKey = $<HTMLButtonElement>('newkey');
		newKey.onclick = async () => {
			if (!confirm(p.has_key ? 'Создать новый ключ? Старый перестанет работать.' : 'После этого считаться будет только клиент с ключом. Без ключа в клиенте статистика и часы перестанут идти. Продолжить?')) return;
			newKey.disabled = true;
			const r = await api('/v1/me/key', {});
			newKey.disabled = false;
			if (!r.key) return alert(err(r.error));
			document.getElementById('key').innerHTML = `<div class="box">
				<p><b>Твой ключ.</b> Он показывается один раз, никому его не давай. Вставь его в клиент сейчас.</p>
				<div class="key">${esc(r.key)}</div>
				<div class="row" style="margin-top:14px"><button class="btn" id="copy">Скопировать</button></div>
				<p class="small muted" style="margin-top:16px">В клиенте: Настройки → FreedomClient → Титулы → «Ключ защиты ника». Или в консоли (F1):<br><code>fc_account_key ${esc(r.key)}</code></p>
			</div>`;
			document.getElementById('copy').onclick = () => navigator.clipboard.writeText(r.key).then(() => (document.getElementById('copy').textContent = 'Скопировано'));
		};
		const nickForm = $<HTMLFormElement>('nickf');
		nickForm.onsubmit = async (e) => {
			e.preventDefault();
			const nm = $('nm');
			const data = new FormData(nickForm);
			const nick = String(data.get('nick') || '').trim();
			if (!nick || nick === p.nick) return void ((nm.className = 'msg err'), (nm.textContent = 'Впиши новый ник.'));
			if (!confirm(`Сменить ник ${p.nick} → ${nick}? Следующая смена будет доступна через 7 дней.`)) return;
			const button = nickForm.querySelector('button')!;
			button.disabled = true;
			const r = await api('/v1/me/nick', { nick, password: data.get('password') });
			button.disabled = false;
			if (r.ok) {
				await loadMe(true);
				go('#/me');
				return;
			}
			nm.className = 'msg err';
			nm.textContent =
				r.error === 'wrong_login' ? 'Неверный пароль.'
				: r.error === 'nick_cooldown' ? `Ник можно менять раз в 7 дней. Следующая смена: ${new Date(r.until * 1000).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.`
				: r.error === 'same_nick' ? 'Это и так твой ник.'
				: r.error === 'not_found' ? 'Смена ника ещё не включена на сервере.'
				: err(r.error);
		};
		const del = $<HTMLFormElement>('del');
		del.onsubmit = async (e) => {
			e.preventDefault();
			const dm = $('dm');
			if (!confirm(`Удалить аккаунт ${p.nick} навсегда?`)) return;
			const button = del.querySelector('button')!;
			button.disabled = true;
			const r = await api('/v1/me/delete', { password: new FormData(del).get('password') });
			button.disabled = false;
			if (r.ok) {
				localStorage.removeItem('fc_token');
				await loadMe(true);
				app.innerHTML = simple('Аккаунт удалён', `<p class="lead">Мы удалили аккаунт ${esc(p.nick)} и всё, что с ним связано.</p><p style="margin-top:28px"><a class="btn" href="#/">На главную</a></p>`);
				return reveals();
			}
			dm.className = 'msg err';
			dm.innerHTML = r.error === 'wrong_login' ? 'Неверный пароль.' : r.error === 'not_found' ? `Удаление ещё не включено на сервере. Напиши на <a class="ul" href="mailto:${CONTACT}">${CONTACT}</a>, и мы удалим аккаунт вручную.` : esc(err(r.error));
		};
		document.getElementById('out').onclick = async () => {
			await api('/v1/auth/logout', {});
			localStorage.removeItem('fc_token');
			await loadMe(true);
			go('#/');
		};
		form(async (data) => {
			const r = await api('/v1/me/password', data);
			if (r.error) return fail(r.error === 'wrong_login' ? 'Текущий пароль неверный.' : err(r.error));
			$<HTMLFormElement>('f').reset();
			msg('Пароль сменён.', true);
		});
	},
};

function statsGrid(p: Player) {
	return `<div class="stats rv" data-d="120" data-dx="0" data-dy="40">
		<div><b data-n="${p.score}">0</b><span>очки</span></div>
		<div><b data-n="${p.saves}">0</b><span>сейвы</span></div>
		<div><b data-n="${p.aleds}">0</b><span>аледы</span></div>
		<div><b data-n="${p.runs}">0</b><span>забеги</span></div>
		<div><b data-n="${p.freezes || 0}">0</b><span>фризы</span></div>
		<div><b>${hours(p.hours)}</b><span>часов в клиенте</span></div>
	</div>`;
}

const when = (t: number) => new Date(t * 1000).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
const ago = (t: number) => {
	const m = Math.max(0, Math.round((Date.now() / 1000 - t) / 60));
	if (m < 2) return 'только что';
	if (m < 60) return `${m} мин назад`;
	if (m < 60 * 24) return `${Math.round(m / 60)} ч назад`;
	return `${Math.round(m / 60 / 24)} дн назад`;
};
const per = (a: number, b: number) => (b > 0 ? (a / b).toLocaleString('ru-RU', { maximumFractionDigits: 2 }) : '—');
const plural = (n: number, one: string, few: string, many: string) => {
	const a = Math.abs(n) % 100, b = a % 10;
	return a > 10 && a < 20 ? many : b === 1 ? one : b >= 2 && b <= 4 ? few : many;
};

// a whole profile: the card, the numbers, the way to the next title, where the points come from
function profile(p: Player, kind: string) {
	const t = p.title;
	const next = t + 1 < TITLES.length ? t + 1 : -1;
	const from = TITLE_SCORES[t], to = next >= 0 ? TITLE_SCORES[next] : from;
	const progress = next >= 0 ? Math.min(1, (p.score - from) / (to - from)) : 1;
	const fromSaves = p.saves, fromAleds = p.aleds * 3, fromRuns = Math.floor(p.runs / 5);
	const bonus = p.bonus || 0;
	const parts: [string, string, number][] = [
		['Сейвы', '#9a9aa2', fromSaves],
		['Аледы × 3', '#d8d8dc', fromAleds],
		['Забеги ÷ 5', '#55555c', fromRuns],
		...(bonus ? [['Бонус', '#e9b44c', bonus] as [string, string, number]] : []),
	];
	const sum = Math.max(parts.reduce((n, [, , v]) => n + Math.max(v, 0), 0), 1);
	const status = p.online ? '<span><span class="dot"></span>сейчас в игре</span>' : p.seen ? `<span><span class="dot off"></span>был в игре ${ago(p.seen)}</span>` : '<span><span class="dot off"></span>ещё не заходил с клиентом</span>';
	return `<div class="pcard rv" data-dx="0" data-dy="30">
			<div class="deco" aria-hidden="true"><i class="orb o1" data-p="20"></i><i class="dots d1"></i></div>
			<div class="avatar"><canvas data-t="${t}" data-big></canvas></div>
			<div>
				${label(0, `${kind}${p.rank ? ` · #${p.rank} в топе` : ''}`).replace('<i>00</i>', '')}
				<h1>${esc(p.nick)}</h1>
				<div class="ttl">${title(t)}</div>
				<div class="pmeta">${status}<span>аккаунт с ${when(p.since)}</span><span>${hours(p.hours)} ч в FreedomClient</span></div>
			</div>
		</div>
		${statsGrid(p)}
		<div class="grid2">
			<div class="panel rv" data-d="60" data-dx="-60">
				<span class="k">До следующего титула</span>
				<h3>${next >= 0 ? `Ещё ${num(to - p.score)} ${plural(to - p.score, 'очко', 'очка', 'очков')} до <span class="t${next}">${TITLES[next]}</span>` : 'Максимальный титул. Дальше только слава.'}</h3>
				<div class="prog"><i data-w="${(progress * 100).toFixed(1)}" style="background:${TITLE_COLORS[t]}"></i></div>
				<div class="legend"><div><span>${num(p.score)} из ${num(to)}</span><b>${Math.floor(progress * 100)}%</b></div></div>
				<div class="steps">${TITLES.map((n, i) => `<span class="${i <= t ? 'got' : ''}${i === t ? ' now' : ''}" style="${i <= t ? `color:${TITLE_COLORS[i]}` : ''}">${n}</span>`).join('')}</div>
			</div>
			<div class="panel rv" data-d="120" data-dx="60">
				<span class="k">Откуда очки</span>
				<h3>${num(p.score)} ${plural(p.score, 'очко', 'очка', 'очков')}</h3>
				<div class="split">${parts.map(([, c, v]) => (v > 0 ? `<i style="width:${(v / sum) * 100}%;background:${c}"></i>` : '')).join('')}</div>
				<div class="legend">${parts.map(([n, c, v]) => `<div><span><em style="background:${c}"></em>${n}</span><b>${num(v)}</b></div>`).join('')}</div>
			</div>
		</div>
		<div class="grid3">
			<div class="panel rv" data-dx="-40"><span class="k">Место</span><div class="big-n" id="pct">${p.rank ? `#${p.rank}` : '—'}</div><p class="muted small" id="pct-t">${p.rank ? 'в общем топе по очкам' : 'появится после первых забегов'}</p></div>
			<div class="panel rv" data-d="80" data-dx="0" data-dy="30"><span class="k">За один забег</span><div class="big-n">${per(p.saves, p.runs)}</div><p class="muted small">сейвов, и ${per(p.aleds, p.runs)} аледа</p></div>
			<div class="panel rv" data-d="160" data-dx="40"><span class="k">За час игры</span><div class="big-n">${per(p.score, p.hours)}</div><p class="muted small">очков в среднем</p></div>
		</div>
		${p.rank ? `<div class="panel near rv" data-dx="0" data-dy="30"><span class="k">Рядом в лидерборде</span><div id="near" style="margin-top:12px"></div></div>` : ''}`;
}

// after the profile is on the page: numbers, bars, the tee, the neighbours
async function profileReady(p: Player) {
	app.querySelectorAll<HTMLElement>('[data-n]').forEach((b) => countUp(b, Number(b.dataset.n)));
	ladderTees();
	parallax(app.querySelector<HTMLElement>('.pcard'));
	reveals();
	setTimeout(() => app.querySelectorAll<HTMLElement>('.prog i').forEach((i) => (i.style.width = `${i.dataset.w}%`)), 400);
	if (!p.rank) return;
	const page = Math.floor((p.rank - 1) / 50);
	const r = await api(`/v1/top?by=score&page=${page}`);
	const box = document.getElementById('near');
	if (!box || !r.players) return;
	const at = (r.players as Player[]).findIndex((x) => x.nick === p.nick);
	const near = (r.players as Player[]).slice(Math.max(0, at - 2), at + 3);
	box.innerHTML = leaderTable(near, p.nick);
	if (r.total > 1) {
		const better = Math.round(((r.total - p.rank) / (r.total - 1)) * 100);
		document.getElementById('pct-t')!.textContent = better > 0 ? `выше, чем ${better}% игроков из ${num(r.total)}` : `из ${num(r.total)} игроков в топе`;
	}
}

function formPage(n: number, k: string, h: string, lead: string, formHtml: string) {
	return `<div class="formwrap">
		<div><div class="rv" data-dx="-60">${label(n, k)}</div><h1 class="rv" data-d="60" data-dx="-120">${h}</h1><p class="lead rv" data-d="120" data-dx="-80">${lead}</p></div>
		<div class="rv" data-d="160" data-dx="60">${formHtml}</div>
	</div>`;
}

function legalPage(h: string, lead: string, body: string) {
	return `${pageHead(0, `Обновлено ${UPDATED}`, h, lead).replace('<i>00</i>', '')}<article class="legal rv" data-dx="0" data-dy="30">${body}</article>`;
}

function simple(h: string, body: string) {
	return `<div class="simple"><h1 class="rv" data-dx="-120">${h}</h1><div class="rv" data-d="100" data-dx="-60">${body}</div></div>`;
}

// ---- helpers for forms ----

function msg(text: string, ok: boolean) {
	const m = document.getElementById('m');
	if (!m) return;
	m.textContent = text;
	m.className = `msg ${ok ? 'ok' : 'err'}`;
}
const fail = (text: string) => msg(text, false);

function form(onSubmit: (data: Record<string, string>) => Promise<unknown>) {
	reveals();
	const f = $<HTMLFormElement>('f');
	f.onsubmit = async (e) => {
		e.preventDefault();
		const button = f.querySelector('button')!;
		button.disabled = true;
		msg('', true);
		try {
			await onSubmit(Object.fromEntries(new FormData(f)) as Record<string, string>);
		} finally {
			button.disabled = false;
		}
	};
}

let pendingExtra: string | undefined;
function go(hash: string, extra?: string) {
	pendingExtra = extra;
	if (location.hash === hash) route();
	else location.hash = hash;
}

let first = true;
let routeToken = 0;
let onlineTimer = 0;
function route() {
	const hash = location.hash.replace(/^#\/?/, '');
	const [pathPart, query] = hash.split('?');
	const params = new URLSearchParams(query || '');
	const parts = pathPart.split('/');
	const extra = pendingExtra;
	pendingExtra = undefined;
	const token = ++routeToken;
	clearInterval(onlineTimer);
	const show = async () => {
		if (heroStop) heroStop(), (heroStop = null);
		window.scrollTo(0, 0);
		const page = pages[parts[0] || 'home'] || pages.home;
		document.body.classList.toggle('at-home', page === pages.home && !(parts[0] === 'u' && parts[1]));
		setTint(savedLook());
		const done = parts[0] === 'u' && parts[1] ? pages.user(params, decodeURIComponent(parts.slice(1).join('/'))) : page(params, undefined, extra);
		// stay faded out until the page has its data (one fade in, not the old page and then the new one)
		await Promise.race([Promise.resolve(done).catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
		if (token === routeToken) app.classList.remove('out');
	};
	// a short fade between pages
	if (first || REDUCED) {
		first = false;
		show();
	} else {
		app.classList.add('out');
		setTimeout(show, 160);
	}
}

// a reload always opens the home page; links from emails (verify, reset) still work
if (!/^#\/(verify|reset|email|privacy|terms|admin)\b/.test(location.hash) && location.hash && location.hash !== '#/') history.replaceState(null, '', location.pathname + location.search + '#/');
window.addEventListener('hashchange', route);
route();
