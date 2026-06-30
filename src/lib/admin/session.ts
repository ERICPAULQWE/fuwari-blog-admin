import type { APIContext } from "astro";
import {
	createCipheriv,
	createDecipheriv,
	createHash,
	randomBytes,
} from "node:crypto";
import { getAdminConfig } from "./config";

const SESSION_COOKIE = "mizuki_admin_session";
const STATE_COOKIE = "mizuki_admin_oauth_state";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
const STATE_TTL_SECONDS = 60 * 10;

export type AdminSession = {
	login: string;
	name?: string;
	avatarUrl?: string;
	accessToken: string;
	exp: number;
};

const base64url = (input: string | Buffer) =>
	Buffer.from(input)
		.toString("base64")
		.replaceAll("+", "-")
		.replaceAll("/", "_")
		.replaceAll("=", "");

const unbase64url = (input: string) => {
	const padded = input.replaceAll("-", "+").replaceAll("_", "/");
	return Buffer.from(padded, "base64");
};

function encryptionKey(): Buffer {
	return createHash("sha256")
		.update(getAdminConfig().sessionSecret)
		.digest();
}

export function createOauthState(): string {
	return base64url(randomBytes(24));
}

export function createSessionToken(
	session: Omit<AdminSession, "exp">,
): string {
	const iv = randomBytes(12);
	const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
	const payload = JSON.stringify({
		...session,
		exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
	});
	const encrypted = Buffer.concat([
		cipher.update(payload, "utf8"),
		cipher.final(),
	]);
	const tag = cipher.getAuthTag();
	return `${base64url(iv)}.${base64url(encrypted)}.${base64url(tag)}`;
}

export function readSessionToken(token?: string): AdminSession | null {
	if (!token) {
		return null;
	}

	const [iv, encrypted, tag] = token.split(".");
	if (!iv || !encrypted || !tag) {
		return null;
	}

	try {
		const decipher = createDecipheriv(
			"aes-256-gcm",
			encryptionKey(),
			unbase64url(iv),
		);
		decipher.setAuthTag(unbase64url(tag));
		const decrypted = Buffer.concat([
			decipher.update(unbase64url(encrypted)),
			decipher.final(),
		]).toString("utf8");
		const session = JSON.parse(decrypted) as AdminSession;
		if (!session.exp || session.exp < Math.floor(Date.now() / 1000)) {
			return null;
		}
		return session;
	} catch {
		return null;
	}
}

export function getSession(context: APIContext): AdminSession | null {
	return readSessionToken(context.cookies.get(SESSION_COOKIE)?.value);
}

export function requireSession(context: APIContext): AdminSession {
	const session = getSession(context);
	if (!session) {
		throw new Response("Unauthorized", { status: 401 });
	}
	return session;
}

export function setSessionCookie(context: APIContext, token: string): void {
	context.cookies.set(SESSION_COOKIE, token, {
		httpOnly: true,
		secure: context.url.protocol === "https:",
		sameSite: "lax",
		path: "/",
		maxAge: SESSION_TTL_SECONDS,
	});
}

export function clearSessionCookie(context: APIContext): void {
	context.cookies.delete(SESSION_COOKIE, { path: "/" });
}

export function setStateCookie(context: APIContext, state: string): void {
	context.cookies.set(STATE_COOKIE, state, {
		httpOnly: true,
		secure: context.url.protocol === "https:",
		sameSite: "lax",
		path: "/",
		maxAge: STATE_TTL_SECONDS,
	});
}

export function verifyStateCookie(context: APIContext, state: string): boolean {
	const expected = context.cookies.get(STATE_COOKIE)?.value;
	context.cookies.delete(STATE_COOKIE, { path: "/" });
	return Boolean(expected && state && expected === state);
}
