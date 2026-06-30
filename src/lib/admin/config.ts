export type AdminConfig = {
	allowedUsers: string[];
	clientId: string;
	clientSecret: string;
	repoOwner: string;
	repoName: string;
	branch: string;
	sessionSecret: string;
	scopes: string;
	httpProxy: string;
	contentSource: "github" | "local";
	r2UploadEndpoint: string;
	r2UploadToken: string;
	r2PublicBaseUrl: string;
	r2ImageKeyPrefix: string;
};

const readEnv = (name: string, fallback = ""): string => {
	const viteEnv = (import.meta as ImportMeta & {
		env?: Record<string, string | undefined>;
	}).env;

	return viteEnv?.[name] ?? process.env[name] ?? fallback;
};

function isDevServer(): boolean {
	const viteEnv = (import.meta as ImportMeta & {
		env?: Record<string, string | boolean | undefined>;
	}).env;

	return viteEnv?.DEV === true || process.env.NODE_ENV === "development";
}

function readContentSource(): "github" | "local" {
	const value = readEnv("ADMIN_CONTENT_SOURCE").toLowerCase();
	if (value === "github" || value === "local") return value;
	return isDevServer() ? "local" : "github";
}

export function getAdminConfig(): AdminConfig {
	const allowedUsers = readEnv("ADMIN_ALLOWED_GITHUB_USERS")
		.split(",")
		.map((item) => item.trim().toLowerCase())
		.filter(Boolean);

	return {
		allowedUsers,
		clientId: readEnv("GITHUB_CLIENT_ID"),
		clientSecret: readEnv("GITHUB_CLIENT_SECRET"),
		repoOwner: readEnv("ADMIN_REPO_OWNER"),
		repoName: readEnv("ADMIN_REPO_NAME"),
		branch: readEnv("ADMIN_REPO_BRANCH", "main"),
		sessionSecret: readEnv("ADMIN_SESSION_SECRET"),
		scopes: readEnv("ADMIN_GITHUB_SCOPES", "repo read:user"),
		httpProxy: readEnv("ADMIN_HTTP_PROXY") || readEnv("HTTPS_PROXY") || readEnv("HTTP_PROXY"),
		contentSource: readContentSource(),
		r2UploadEndpoint: readEnv("R2_UPLOAD_ENDPOINT"),
		r2UploadToken: readEnv("R2_UPLOAD_TOKEN"),
		r2PublicBaseUrl: readEnv("R2_PUBLIC_BASE_URL"),
		r2ImageKeyPrefix: readEnv("R2_IMAGE_KEY_PREFIX", "blog"),
	};
}

export function assertAdminConfig(config = getAdminConfig()): void {
	const missing = Object.entries({
		GITHUB_CLIENT_ID: config.clientId,
		GITHUB_CLIENT_SECRET: config.clientSecret,
		ADMIN_ALLOWED_GITHUB_USERS: config.allowedUsers.join(","),
		ADMIN_SESSION_SECRET: config.sessionSecret,
		...(config.contentSource === "github"
			? {
					ADMIN_REPO_OWNER: config.repoOwner,
					ADMIN_REPO_NAME: config.repoName,
				}
			: {}),
	}).filter(([, value]) => !value);

	if (missing.length > 0) {
		throw new Error(
			`Missing admin environment variables: ${missing
				.map(([name]) => name)
				.join(", ")}`,
		);
	}
}

export const POSTS_ROOT = "src/content/posts";
export const SPEC_ROOT = "src/content/spec";
export const ALBUMS_ROOT = "public/images/albums";
export const DIARY_DATA_PATH = "src/data/diary.ts";
export const FRIENDS_DATA_PATH = "src/data/friends.ts";
export const PROJECTS_DATA_PATH = "src/data/projects.ts";
export const SKILLS_DATA_PATH = "src/data/skills.ts";
export const TIMELINE_DATA_PATH = "src/data/timeline.ts";
export const SITE_CONFIG_PATH = "src/config/siteConfig.ts";
export const PROFILE_CONFIG_PATH = "src/config/profileConfig.ts";
export const ANNOUNCEMENT_CONFIG_PATH = "src/config/announcementConfig.ts";
export const MUSIC_PLAYLIST_PATH = "src/components/widgets/music-player/constants.ts";
export const MUSIC_ASSET_ROOT = "public/assets/music/url";
