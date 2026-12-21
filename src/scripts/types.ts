// what the API (the Cloudflare Worker) sends back

export interface Player {
	nick: string;
	rank: number;
	title: number;
	score: number;
	saves: number;
	aleds: number;
	runs: number;
	freezes?: number;
	hours: number;
	online?: boolean;
	linked?: boolean;
	since: number;
	seen?: number;
}

export interface Account extends Player {
	email: string;
	has_key: boolean;
}

// every answer is either the data or { error: code }
export interface ApiResult {
	error?: string;
	[field: string]: any;
}

export type Feature = [category: string, name: string, text: string, big?: boolean];
