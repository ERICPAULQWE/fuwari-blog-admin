import type { APIContext } from "astro";
import { assertAdminConfig, getAdminConfig } from "@/lib/admin/config";
import { exchangeCodeForToken, getGitHubUser } from "@/lib/admin/github";
import {
	createSessionToken,
	setSessionCookie,
	verifyStateCookie,
} from "@/lib/admin/session";

export const prerender = false;

export async function GET(context: APIContext): Promise<Response> {
	const config = getAdminConfig();
	assertAdminConfig(config);

	const code = context.url.searchParams.get("code");
	const state = context.url.searchParams.get("state");
	if (!code || !state || !verifyStateCookie(context, state)) {
		return context.redirect("/admin/?error=oauth_state");
	}

	try {
		const redirectUri = new URL(
			"/api/admin/auth/callback/",
			context.url,
		).toString();
		const accessToken = await exchangeCodeForToken(code, redirectUri);
		const user = await getGitHubUser(accessToken);

		if (!config.allowedUsers.includes(user.login.toLowerCase())) {
			return context.redirect("/admin/?error=forbidden");
		}

		const token = createSessionToken({
			login: user.login,
			name: user.name,
			avatarUrl: user.avatar_url,
			accessToken,
		});

		setSessionCookie(context, token);
		return context.redirect("/admin/");
	} catch (error) {
		console.error(error);
		return context.redirect("/admin/?error=oauth_failed");
	}
}
