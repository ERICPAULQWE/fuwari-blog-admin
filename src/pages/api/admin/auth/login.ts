import type { APIContext } from "astro";
import { assertAdminConfig, getAdminConfig } from "@/lib/admin/config";
import { createOauthState, setStateCookie } from "@/lib/admin/session";

export const prerender = false;

export function GET(context: APIContext): Response {
	const config = getAdminConfig();
	assertAdminConfig(config);

	const state = createOauthState();
	const redirectUri = new URL("/api/admin/auth/callback/", context.url).toString();
	const authorizeUrl = new URL("https://github.com/login/oauth/authorize");

	authorizeUrl.searchParams.set("client_id", config.clientId);
	authorizeUrl.searchParams.set("redirect_uri", redirectUri);
	authorizeUrl.searchParams.set("scope", config.scopes);
	authorizeUrl.searchParams.set("state", state);

	setStateCookie(context, state);
	return context.redirect(authorizeUrl.toString());
}
