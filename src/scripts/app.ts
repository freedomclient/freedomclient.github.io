import { API, DOWNLOAD, DISCORD, GITHUB, TITLES, TITLE_SCORES, REDUCED, VERSION } from './config';
import { FEATURES } from './features';
import { SKINS } from './skins';
import { esc, num, hours, title, nickLink, err } from './util';
import { parallax, reveals, countUp } from './motion';
import { paintTee, hero } from './tee';
import type { Account, ApiResult, Player } from './types';
import type { FeatureItem } from './features';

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
	return me ?? null;
}

function setNav(name: string) {
	for (const a of document.querySelectorAll<HTMLElement>('nav a')) a.classList.toggle('on', a.dataset.nav === name);
}

function leaderTable(players: Player[], highlight?: string | null, animate = false) {
	if (!players.length) return '<p class="empty">Пока никого. Зарегистрируй игровой ник и сыграй пару забегов в FreedomClient, чтобы попасть сюда первым.</p>';
	return `<div class="scroll"><table>
		<thead><tr><th>#</th><th>Игрок</th><th>Титул</th><th class="n">Очки</th><th class="n hide-s">Сейвы</th><th class="n hide-s">Аледы</th><th class="n hide-s">Забеги</th><th class="n">Часы</th></tr></thead>
		<tbody>${players
			.map(
				(p, i) => `<tr class="${p.rank <= 3 ? 'top' : ''}${highlight && p.nick === highlight ? ' me' : ''}${animate ? ' rv' : ''}" data-d="${Math.min(i, 12) * 40}" data-dx="70">
			<td class="rank">${String(p.rank).padStart(2, '0')}</td><td class="nick">${nickLink(p.nick)}</td><td>${title(p.title)}</td>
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

function featureCells(list: FeatureItem[], big = false) {
	return `<div class="cells${big ? ' big' : ''}">${list
		.map(
			(f, i) => `<div class="cell rv" data-cat="${f[0]}" data-d="${(i % 3) * 80}" data-dx="${60 + (i % 3) * 20}">
				<span class="k"><span>${pad2(f.n)}</span><span>${f[0]}</span></span>
				<b>${f[1]}</b><p>${f[2]}</p></div>`
		)
		.join('')}</div>`;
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
			paintTee(c, images[k], w / 2, h - 4, Math.min(56, h * 0.62), 0.6, 0, 0, k, false, false);
		};
		if (images[k].complete) draw();
		else images[k].addEventListener('load', draw);
	});
}

type Page = (params: URLSearchParams, arg?: string, extra?: string) => Promise<unknown>;

const pages: Record<string, Page> = {
	async home() {
		setNav('');
		const top3 = FEATURES.filter((f) => f.big);
		app.innerHTML = `
			<div class="hero">
				<div class="deco" aria-hidden="true">
					<i class="orb o1" data-p="26"></i><i class="orb o2" data-p="60"></i><i class="orb o3" data-p="14"></i>
					<i class="dots d1"></i><i class="dots d2"></i>
					<svg class="planes" viewBox="0 0 600 300" preserveAspectRatio="none"><defs>
						<linearGradient id="pl1" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".09"/></linearGradient>
						<linearGradient id="pl2" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".05"/></linearGradient>
						<linearGradient id="pe" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity=".1"/></linearGradient></defs>
						<polygon points="0,300 600,0 600,300" fill="url(#pl1)"/><polygon points="160,300 600,120 600,300" fill="url(#pl2)"/>
						<line x1="0" y1="300" x2="600" y2="0" stroke="url(#pe)" stroke-width="1.2" vector-effect="non-scaling-stroke"/></svg>
				</div>
				<div class="rv" data-dx="-60">${label(1, `DDNet-клиент · версия ${VERSION}`)}</div>
				<h1><span class="rv" data-d="40" data-dx="-180">Freedom</span><span class="rv" data-d="120" data-dx="-180">Client</span></h1>
				<p class="tag rv" data-d="180" data-dx="-120">Быстрый. Честный. Свободный.</p>
				<div class="hero-bottom">
					<p class="lead rv" data-d="220" data-dx="-90">Бесплатный клиент с открытым кодом. Статистика забегов, титулы над игроками, редактор глаз и ещё три десятка вещей, которых нет в обычном DDNet. Разрешён на всех серверах.</p>
					<div class="rv" data-d="300" data-dx="-70">
						<div class="row"><a class="btn main" href="${DOWNLOAD}">Скачать <span class="arr">→</span></a><a class="btn" href="${DISCORD}">Discord</a></div>
						<div class="facts" style="margin-top:36px"><div><b id="f-online">0</b>сейчас в игре</div><div><b id="f-accounts">0</b>аккаунтов</div><div><b>3</b>системы</div></div>
					</div>
				</div>
				<div class="hero-space"></div>
				<canvas id="hero"></canvas>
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
		heroStop = hero($<HTMLCanvasElement>('hero'));
		parallax(app.querySelector<HTMLElement>('.hero'));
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
		const p = r.player;
		app.innerHTML = `${pageHead(3, `Игрок${p.rank ? ` · #${p.rank}` : ''}${p.online ? ' · сейчас в игре' : ''}`, esc(p.nick), '')}
			<p class="rv" data-d="120" data-dx="-60" style="margin:28px 0 0;font-size:22px">${title(p.title)}</p>
			${statsGrid(p)}
			<p class="muted small" style="margin:24px 0 96px">${p.linked || p.hours ? '' : 'Ещё не играл в FreedomClient под этим ником. '}Аккаунт с ${new Date(p.since * 1000).toLocaleDateString('ru-RU')}${p.seen ? ` · был в игре ${new Date(p.seen * 1000).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}` : ''}</p>`;
		app.querySelectorAll<HTMLElement>('[data-n]').forEach((b) => countUp(b, Number(b.dataset.n)));
		reveals();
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
				<button class="btn main">Создать аккаунт <span class="arr">→</span></button>
				<div class="msg" id="m"></div>
				<p class="small muted" style="margin-top:24px">Уже есть аккаунт? <a class="ul" href="#/login">Войти</a></p>
			</form>`);
		form(async (data) => {
			const r = await api('/v1/auth/register', data);
			if (r.error) return fail(err(r.error));
			sessionStorage.setItem('fc_mail', data.email);
			go('#/check-mail', r.dev_link);
		});
	},

	async 'check-mail'(_params, _arg, devLink) {
		setNav('account');
		const email = sessionStorage.getItem('fc_mail') || '';
		app.innerHTML = simple('Проверь почту', `<p class="lead">Мы отправили письмо со ссылкой на <b style="color:var(--text)">${esc(email)}</b>. Открой её, чтобы подтвердить аккаунт. Ссылка работает 48 часов.</p>
			<p class="muted" style="margin:18px 0 28px">Нет письма? Посмотри в «Спаме».</p>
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
		app.innerHTML = simple('Проверяем…', '');
		const r = await api('/v1/auth/verify', { token: params.get('t') || '' });
		if (r.error === 'nick_taken') {
			app.innerHTML = simple('Ник уже заняли', `<p class="lead">Кто-то подтвердил этот ник раньше тебя.</p><p style="margin-top:28px"><a class="btn main" href="#/register">Другой ник <span class="arr">→</span></a></p>`);
			return reveals();
		}
		if (!r.token) {
			app.innerHTML = simple('Ссылка не подошла', `<p class="lead">Она устарела или уже использована.</p><div class="row" style="margin-top:28px"><a class="btn main" href="#/login">Войти</a><a class="btn" href="#/register">Регистрация</a></div>`);
			return reveals();
		}
		localStorage.setItem('fc_token', r.token);
		history.replaceState(null, '', '#/verified');
		await loadMe(true);
		app.innerHTML = simple('Почта подтверждена', `<p class="lead">Ник <b style="color:var(--text)">${esc(r.nick)}</b> теперь твой. Играй в FreedomClient под ним, и статистика с часами пойдут в лидерборд сами.</p>
			<p style="margin-top:28px"><a class="btn main" href="#/me">В аккаунт <span class="arr">→</span></a></p>`);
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
			msg('Если такой аккаунт есть, письмо уже в пути.', true);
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
		const p = me;
		app.innerHTML = `${pageHead(5, `Аккаунт · ${esc(p.email)}`, esc(p.nick), '')}
			<p class="rv" data-d="120" data-dx="-60" style="margin:28px 0 0;font-size:22px">${title(p.title)}</p>
			${statsGrid(p)}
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
				<div>${label(7, 'Пароль')}</div>
				<form class="form" id="f">
					<label style="margin-top:0">Текущий пароль</label><input name="old" type="password" autocomplete="current-password" required>
					<label>Новый пароль</label><input name="password" type="password" minlength="8" autocomplete="new-password" required>
					<button class="btn">Сменить</button><div class="msg" id="m"></div>
				</form>
			</div>

			<div class="sub">
				<div>${label(8, 'Ещё')}</div>
				<div class="row"><a class="btn" href="#/u/${encodeURIComponent(p.nick)}">Публичный профиль <span class="arr">→</span></a><button class="btn" id="out">Выйти</button></div>
			</div>`;
		app.querySelectorAll<HTMLElement>('[data-n]').forEach((b) => countUp(b, Number(b.dataset.n)));
		reveals();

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
	return `<div class="stats rv" data-d="180" data-dx="0" data-dy="40">
		<div><b data-n="${p.score}">0</b><span>очки</span></div>
		<div><b data-n="${p.saves}">0</b><span>сейвы</span></div>
		<div><b data-n="${p.aleds}">0</b><span>аледы</span></div>
		<div><b data-n="${p.runs}">0</b><span>забеги</span></div>
		<div><b>${hours(p.hours)}</b><span>часов в клиенте</span></div>
	</div>`;
}

function formPage(n: number, k: string, h: string, lead: string, formHtml: string) {
	return `<div class="formwrap">
		<div><div class="rv" data-dx="-60">${label(n, k)}</div><h1 class="rv" data-d="60" data-dx="-120">${h}</h1><p class="lead rv" data-d="120" data-dx="-80">${lead}</p></div>
		<div class="rv" data-d="160" data-dx="60">${formHtml}</div>
	</div>`;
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
function route() {
	const hash = location.hash.replace(/^#\/?/, '');
	const [pathPart, query] = hash.split('?');
	const params = new URLSearchParams(query || '');
	const parts = pathPart.split('/');
	const extra = pendingExtra;
	pendingExtra = undefined;
	const show = () => {
		if (heroStop) heroStop(), (heroStop = null);
		window.scrollTo(0, 0);
		app.classList.remove('out');
		if (parts[0] === 'u' && parts[1]) return pages.user(params, decodeURIComponent(parts.slice(1).join('/')));
		const page = pages[parts[0] || 'home'] || pages.home;
		page(params, undefined, extra);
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
if (!/^#\/(verify|reset)\b/.test(location.hash) && location.hash && location.hash !== '#/') history.replaceState(null, '', location.pathname + location.search + '#/');
window.addEventListener('hashchange', route);
route();
