import type { APIContext } from "astro";
import { getAdminConfig } from "@/lib/admin/config";
import { listPosts } from "@/lib/admin/content";
import { requireSession } from "@/lib/admin/session";

export const prerender = false;

export async function GET(context: APIContext): Promise<Response> {
	try {
		const session = requireSession(context);
		return Response.json({
			...(await listPosts(session.accessToken)),
			source: getAdminConfig().contentSource,
		});
	} catch (error) {
		if (error instanceof Response) return error;
		console.error(error);
		return Response.json(
			{ error: error instanceof Error ? error.message : "Failed to list posts" },
			{ status: 500 },
		);
	}
}
