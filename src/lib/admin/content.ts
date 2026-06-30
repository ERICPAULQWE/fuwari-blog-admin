import { getAdminConfig } from "./config";
import * as githubContent from "./github";
import * as localContent from "./local";

type SavePostInput = Parameters<typeof githubContent.savePost>[0];

function useLocalContent(): boolean {
	return getAdminConfig().contentSource === "local";
}

export async function listPosts(token: string) {
	return useLocalContent()
		? localContent.listPosts()
		: githubContent.listPosts(token);
}

export async function readPost(path: string, token: string) {
	return useLocalContent()
		? localContent.readPost(path)
		: githubContent.readPost(path, token);
}

export async function savePost(input: SavePostInput, token: string) {
	return useLocalContent()
		? localContent.savePost(input)
		: githubContent.savePost(input, token);
}

export async function deletePath(path: string, token: string) {
	return useLocalContent()
		? localContent.deletePath(path)
		: githubContent.deletePath(path, token);
}
