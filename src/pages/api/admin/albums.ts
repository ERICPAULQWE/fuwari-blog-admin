import type { APIContext } from "astro";
import { getAdminConfig } from "@/lib/admin/config";
import { listAlbums } from "@/lib/admin/albums";
import { requireSession } from "@/lib/admin/session";

export const prerender = false;

export async function GET(context: APIContext): Promise<Response> {
	try {
		const session = requireSession(context);
		return Response.json({
			...(await listAlbums(session.accessToken)),
			source: getAdminConfig().contentSource,
		});
	} catch (error) {
		if (error instanceof Response) return error;
		console.error(error);
		return Response.json(
			{ error: error instanceof Error ? error.message : "Failed to list albums" },
			{ status: 500 },
		);
	}
}
