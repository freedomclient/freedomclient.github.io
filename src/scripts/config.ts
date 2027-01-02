// links, titles and messages shared by the whole site
// the API (the Cloudflare Worker); override with PUBLIC_API in .env
export const API: string = (import.meta.env.PUBLIC_API || 'https://freedom-client.snngsneg.workers.dev').replace(/\/+$/, '');
export const DOWNLOAD = 'https://github.com/snngsneg-lgtm/FreedomClient/releases/latest';
export const DISCORD = 'https://discord.gg/hFHsTse2SC';
export const GITHUB = 'https://github.com/snngsneg-lgtm/FreedomClient';
export const TITLES = ['Нуб', 'Новичок', 'Игрок', 'Опытный', 'Про', 'Мастер', 'Хакер'];
export const TITLE_SCORES = [0, 50, 250, 1000, 2500, 5000, 10000];
export const TITLE_COLORS = ['#bfbfbf', '#b3f2b3', '#66e673', '#66bfff', '#bf80ff', '#ffa633', '#ff4040'];
export const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
// phones and tablets: lighter effects (fewer motion blur samples, no SVG blur, 30 fps 3D)
export const LIGHT = matchMedia('(hover: none), (max-width: 900px)').matches;
export const ERRORS: Record<string, string> = {
	bad_email: 'Проверь адрес почты.',
	bad_nick: 'Ник: от 1 до 15 байт (как в DDNet), без пробелов в начале и в конце.',
	bad_password: 'Пароль: минимум 8 символов.',
	nick_taken: 'Этот ник уже занят.',
	email_taken: 'На эту почту уже есть аккаунт. Войди или восстанови пароль.',
	too_many: 'Слишком много попыток. Подожди немного.',
	mail_failed: 'Не получилось отправить письмо. Попробуй позже.',
	wrong_login: 'Неверный логин или пароль.',
	wrong_password: 'Пароль не подошёл. Нужен тот, который ты указал при регистрации.',
	not_verified: 'Почта не подтверждена.',
	bad_token: 'Ссылка устарела или уже использована.',
	signed_out: 'Нужно войти.',
	bad_words: 'В нике мат или оскорбление. Выбери другой.',
	email_banned: 'На эту почту регистрироваться нельзя.',
};

