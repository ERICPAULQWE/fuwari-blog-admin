import type { APIContext } from "astro";
import { getAdminConfig } from "@/lib/admin/config";
import { listDiary, saveDiary } from "@/lib/admin/diary";
import { requireSession } from "@/lib/admin/session";

export const prerender = false;

export async function GET(context: APIContext): Promise<Response> {
	try {
		const session = requireSession(context);
		return Response.json({
			...(await listDiary(session.accessToken)),
			source: getAdminConfig().contentSource,
		});
	} catch (error) {
		if (error instanceof Response) return error;
		console.error(error);
		return Response.json(
			{ error: error instanceof Error ? error.message : "Failed to list diary" },
			{ status: 500 },
		);
	}
}

export async function PUT(context: APIContext): Promise<Response> {
	try {
		const session = requireSession(context);
		const body = await context.request.json();
		if (!Array.isArray(body.items)) {
			return Response.json({ error: "Missing diary items" }, { status: 400 });
		}

		const result = await saveDiary(body, session.accessToken);
		return Response.json({ ok: true, ...result });
	} catch (error) {
		if (error instanceof Response) return error;
		console.error(error);
		return Response.json(
			{ error: error instanceof Error ? error.message : "Failed to save diary" },
			{ status: 500 },
		);
	}
}
