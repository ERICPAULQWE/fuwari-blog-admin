import type { APIContext } from "astro";
import { getAdminConfig } from "@/lib/admin/config";
import { listOtherData, saveOtherData } from "@/lib/admin/other";
import { requireSession } from "@/lib/admin/session";

export const prerender = false;

export async function GET(context: APIContext): Promise<Response> {
	try {
		const session = requireSession(context);
		return Response.json({
			...(await listOtherData(session.accessToken)),
			source: getAdminConfig().contentSource,
		});
	} catch (error) {
		if (error instanceof Response) return error;
		console.error(error);
		return Response.json(
			{ error: error instanceof Error ? error.message : "Failed to list admin data" },
			{ status: 500 },
		);
	}
}

export async function PUT(context: APIContext): Promise<Response> {
	try {
		const session = requireSession(context);
		const body = await context.request.json();
		const result = await saveOtherData(body, session.accessToken);
		return Response.json({ ok: true, ...result });
	} catch (error) {
		if (error instanceof Response) return error;
		console.error(error);
		return Response.json(
			{ error: error instanceof Error ? error.message : "Failed to save admin data" },
			{ status: 500 },
		);
	}
}
