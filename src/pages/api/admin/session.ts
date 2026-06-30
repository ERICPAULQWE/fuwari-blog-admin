import type { APIContext } from "astro";
import { getSession } from "@/lib/admin/session";

export const prerender = false;

export function GET(context: APIContext): Response {
	const session = getSession(context);
	return Response.json({
		authenticated: Boolean(session),
		user: session
			? {
					login: session.login,
					name: session.name,
					avatarUrl: session.avatarUrl,
				}
			: null,
	});
}
