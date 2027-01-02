// what the API (the Cloudflare Worker) sends back

export interface Player {
	id?: number;
	masked?: boolean;
	nick: string;
	rank: number;
	title: number;
	score: number;
	saves: number;
	aleds: number;
	runs: number;
	freezes?: number;
	bonus?: number;
	hours: number;
	online?: boolean;
	linked?: boolean;
	since: number;
	seen?: number;
}

export interface Account extends Player {
	email: string;
	has_key: boolean;
	admin?: boolean;
}

// an account as the admin panel sees it
export interface AdminAccount {
	id: number;
	nick: string;
	email: string;
	verified: boolean;
	created: number;
	seen: number | null;
	score: number;
	saves: number;
	aleds: number;
	runs: number;
	bonus?: number;
	raw?: { saves?: number; aleds?: number; runs?: number; freezes?: number; none?: boolean; over?: boolean; v?: string; t: number } | null;
	counted?: number | null;
	has_key: boolean;
	hours: number;
	flag?: string | null;
	flagged?: number | null;
}

// every answer is either the data or { error: code }
export interface ApiResult {
	error?: string;
	[field: string]: any;
}

export type Feature = [category: string, name: string, text: string, big?: boolean];
