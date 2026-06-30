import type { APIContext } from "astro";
import { clearSessionCookie } from "@/lib/admin/session";

export const prerender = false;

export function POST(context: APIContext): Response {
	clearSessionCookie(context);
	return Response.json({ ok: true });
}
