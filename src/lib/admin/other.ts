import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import ts from "typescript";
import {
	FRIENDS_DATA_PATH,
	MUSIC_PLAYLIST_PATH,
	ANNOUNCEMENT_CONFIG_PATH,
	PROJECTS_DATA_PATH,
	PROFILE_CONFIG_PATH,
	SITE_CONFIG_PATH,
	SKILLS_DATA_PATH,
	TIMELINE_DATA_PATH,
	getAdminConfig,
} from "./config";
import {
	readTextFile as readGitHubTextFile,
	writeFile as writeGitHubFile,
} from "./github";
import {
	collectMusicFilePathsFromSongs,
	deleteMusicFiles,
	getMusicFileSizes,
	musicUrlToPath,
} from "./music";
import { deleteImagesFromR2, extractR2KeysFromContent } from "./r2";

export type AdminFriend = {
	id: number;
	title: string;
	imgurl: string;
	desc: string;
	siteurl: string;
	tags: string[];
};

export type AdminProject = {
	id: string;
	title: string;
	description: string;
	image: string;
	category: "web" | "mobile" | "desktop" | "other";
	techStack: string[];
	status: "completed" | "in-progress" | "planned";
	liveDemo?: string;
	sourceCode?: string;
	visitUrl?: string;
	startDate: string;
	endDate?: string;
	featured?: boolean;
	tags?: string[];
	showImage?: boolean;
};

export type AdminSkill = {
	id: string;
	name: string;
	description: string;
	icon: string;
	category: "frontend" | "backend" | "database" | "tools" | "other";
	level: "beginner" | "intermediate" | "advanced" | "expert";
	experience: {
		years: number;
		months: number;
	};
	projects?: string[];
	certifications?: string[];
	color?: string;
};

export type AdminTimelineLink = {
	name: string;
	url: string;
	type: "website" | "certificate" | "project" | "other";
};

export type AdminTimelineItem = {
	id: string;
	title: string;
	description: string;
	type: "education" | "work" | "project" | "achievement";
	startDate: string;
	endDate?: string;
	location?: string;
	organization?: string;
	position?: string;
	skills?: string[];
	achievements?: string[];
	links?: AdminTimelineLink[];
	icon?: string;
	color?: string;
	featured?: boolean;
};

export type AdminMusicTrack = {
	id: number;
	title: string;
	artist: string;
	cover: string;
	url: string;
	duration: number;
	size?: number;
};

export type AdminHomeImages = {
	desktop: string[];
	mobile: string[];
	r2Keys: string[];
	position: "top" | "center" | "bottom";
	carousel: {
		enable: boolean;
		interval: number;
		switchable: boolean;
	};
	waves: {
		enable: boolean;
		performanceMode: boolean;
		mobileDisable: boolean;
		switchable: boolean;
	};
	imageApi: {
		enable: boolean;
		url: string;
	};
	homeText: {
		enable: boolean;
		title: string;
		subtitle: string[];
		switchable: boolean;
		typewriter: {
			enable: boolean;
			speed: number;
			deleteSpeed: number;
			pauseTime: number;
		};
	};
	credit: {
		enable: boolean;
		text: string;
		url: string;
	};
	navbar: {
		transparentMode: "semi" | "full" | "semifull";
	};
};

export type AdminProfileLink = {
	name: string;
	url: string;
	icon: string;
};

export type AdminSiteInfo = {
	profile: {
		avatar: string;
		name: string;
		bio: string;
		typewriter: {
			enable: boolean;
			speed: number;
		};
		links: AdminProfileLink[];
	};
	announcement: {
		title: string;
		content: string;
		icon: string;
		type: "info" | "warning" | "success" | "error";
		closable: boolean;
		link: {
			enable: boolean;
			text: string;
			url: string;
			external: boolean;
		};
	};
};

export type AdminOtherData = {
	friends: AdminFriend[];
	projects: AdminProject[];
	skills: AdminSkill[];
	timeline: AdminTimelineItem[];
	music: AdminMusicTrack[];
	homeImages: AdminHomeImages;
	siteInfo: AdminSiteInfo;
};

export type SaveOtherInput = Partial<AdminOtherData> & {
	deleteR2Keys?: string[];
	deleteMusicPaths?: string[];
};

const HOME_R2_KEYS_MARKER = "admin:home-r2-keys=";

const DATA_FILES = [
	FRIENDS_DATA_PATH,
	PROJECTS_DATA_PATH,
	SKILLS_DATA_PATH,
	TIMELINE_DATA_PATH,
	SITE_CONFIG_PATH,
	PROFILE_CONFIG_PATH,
	ANNOUNCEMENT_CONFIG_PATH,
	MUSIC_PLAYLIST_PATH,
] as const;

function useLocalContent(): boolean {
	return getAdminConfig().contentSource === "local";
}

function dataAbsPath(filePath: string): string {
	const normalized = normalizeDataPath(filePath);
	return path.resolve(process.cwd(), normalized);
}

function normalizeDataPath(input: string): (typeof DATA_FILES)[number] {
	const normalized = input.replaceAll("\\", "/").replace(/^\/+/, "");
	if (!DATA_FILES.includes(normalized as (typeof DATA_FILES)[number])) {
		throw new Error("Invalid admin data path");
	}
	return normalized as (typeof DATA_FILES)[number];
}

async function readSource(filePath: string, token: string): Promise<string> {
	const normalized = normalizeDataPath(filePath);
	if (!useLocalContent()) {
		return (await readGitHubTextFile(normalized, token))?.content ?? "";
	}

	try {
		return await readFile(dataAbsPath(normalized), "utf8");
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return "";
		throw error;
	}
}

async function writeSource(filePath: string, content: string, token: string): Promise<void> {
	const normalized = normalizeDataPath(filePath);
	if (!useLocalContent()) {
		await writeGitHubFile(
			normalized,
			Buffer.from(content, "utf8").toString("base64"),
			`chore(admin): update ${normalized}`,
			token,
		);
		return;
	}

	const target = dataAbsPath(normalized);
	await mkdir(path.dirname(target), { recursive: true });
	await writeFile(target, content, "utf8");
}

function expressionToValue(node: ts.Expression): unknown {
	if (ts.isStringLiteralLike(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
		return node.text;
	}
	if (ts.isNumericLiteral(node)) {
		return Number(node.text);
	}
	if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
	if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
	if (ts.isArrayLiteralExpression(node)) {
		return node.elements
			.map((element) => (ts.isSpreadElement(element) ? undefined : expressionToValue(element)))
			.filter((item) => item !== undefined);
	}
	if (ts.isObjectLiteralExpression(node)) {
		return objectLiteralToValue(node);
	}
	return undefined;
}

function propertyNameText(name: ts.PropertyName): string {
	if (ts.isIdentifier(name) || ts.isStringLiteralLike(name) || ts.isNumericLiteral(name)) {
		return name.text;
	}
	return "";
}

function objectLiteralToValue(node: ts.ObjectLiteralExpression): Record<string, unknown> {
	const value: Record<string, unknown> = {};
	for (const property of node.properties) {
		if (!ts.isPropertyAssignment(property)) continue;
		const key = propertyNameText(property.name);
		if (!key) continue;
		value[key] = expressionToValue(property.initializer);
	}
	return value;
}

function parseExportedArray(content: string, variableName: string): unknown[] {
	const source = ts.createSourceFile("admin-data.ts", content, ts.ScriptTarget.Latest, true);
	let result: unknown[] = [];

	const visit = (node: ts.Node) => {
		if (
			ts.isVariableDeclaration(node) &&
			ts.isIdentifier(node.name) &&
			node.name.text === variableName &&
			node.initializer &&
			ts.isArrayLiteralExpression(node.initializer)
		) {
			result = expressionToValue(node.initializer) as unknown[];
			return;
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
	return Array.isArray(result) ? result : [];
}

function parseExportedObject(content: string, variableName: string, fileName: string): Record<string, unknown> {
	const source = ts.createSourceFile(fileName, content, ts.ScriptTarget.Latest, true);
	let result: Record<string, unknown> = {};

	const visit = (node: ts.Node) => {
		if (
			ts.isVariableDeclaration(node) &&
			ts.isIdentifier(node.name) &&
			node.name.text === variableName &&
			node.initializer &&
			ts.isObjectLiteralExpression(node.initializer)
		) {
			result = objectLiteralToValue(node.initializer);
			return;
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
	return result;
}

function parseSiteConfig(content: string): Record<string, unknown> {
	return parseExportedObject(content, "siteConfig", SITE_CONFIG_PATH);
}

function toStringArray(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	return value.map((item) => String(item).trim()).filter(Boolean);
}

function optionalString(value: unknown): string | undefined {
	const text = String(value ?? "").trim();
	return text || undefined;
}

function numberValue(value: unknown, fallback = 0): number {
	const number = Number(value);
	return Number.isFinite(number) ? number : fallback;
}

function boolValue(value: unknown, fallback = false): boolean {
	return typeof value === "boolean" ? value : fallback;
}

function enumValue<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
	return options.includes(value as T) ? (value as T) : fallback;
}

function toStringList(value: unknown): string[] {
	if (typeof value === "string") return [value].filter(Boolean);
	return toStringArray(value);
}

function normalizeFriend(value: Record<string, unknown>, index: number): AdminFriend {
	return {
		id: Number.isFinite(Number(value.id)) ? Number(value.id) : index + 1,
		title: String(value.title ?? ""),
		imgurl: String(value.imgurl ?? ""),
		desc: String(value.desc ?? ""),
		siteurl: String(value.siteurl ?? ""),
		tags: toStringArray(value.tags),
	};
}

function normalizeProject(value: Record<string, unknown>, index: number): AdminProject {
	const title = String(value.title ?? "");
	const id = optionalString(value.id) ?? normalizeId(title || `project-${index + 1}`);
	return {
		id,
		title,
		description: String(value.description ?? ""),
		image: String(value.image ?? ""),
		category: enumValue(value.category, ["web", "mobile", "desktop", "other"], "web"),
		techStack: toStringArray(value.techStack),
		status: enumValue(value.status, ["completed", "in-progress", "planned"], "planned"),
		liveDemo: optionalString(value.liveDemo),
		sourceCode: optionalString(value.sourceCode),
		visitUrl: optionalString(value.visitUrl),
		startDate: optionalString(value.startDate) ?? new Date().toISOString().slice(0, 10),
		endDate: optionalString(value.endDate),
		featured: boolValue(value.featured, false),
		tags: toStringArray(value.tags),
		showImage: typeof value.showImage === "boolean" ? value.showImage : undefined,
	};
}

function normalizeSkill(value: Record<string, unknown>, index: number): AdminSkill {
	const experience =
		value.experience && typeof value.experience === "object"
			? (value.experience as Record<string, unknown>)
			: {};
	const name = String(value.name ?? "");
	const id = optionalString(value.id) ?? normalizeId(name || `skill-${index + 1}`);
	return {
		id,
		name,
		description: String(value.description ?? ""),
		icon: String(value.icon ?? "material-symbols:widgets-outline-rounded"),
		category: enumValue(value.category, ["frontend", "backend", "database", "tools", "other"], "other"),
		level: enumValue(value.level, ["beginner", "intermediate", "advanced", "expert"], "beginner"),
		experience: {
			years: Math.max(0, numberValue(experience.years, 0)),
			months: Math.max(0, numberValue(experience.months, 0)),
		},
		projects: toStringArray(value.projects),
		certifications: toStringArray(value.certifications),
		color: optionalString(value.color),
	};
}

function normalizeTimelineLink(value: Record<string, unknown>): AdminTimelineLink | null {
	const name = optionalString(value.name);
	const url = optionalString(value.url);
	if (!name || !url) return null;
	return {
		name,
		url,
		type: enumValue(value.type, ["website", "certificate", "project", "other"], "website"),
	};
}

function normalizeTimelineItem(value: Record<string, unknown>, index: number): AdminTimelineItem {
	const title = String(value.title ?? "");
	const id = optionalString(value.id) ?? normalizeId(title || `timeline-${index + 1}`);
	return {
		id,
		title,
		description: String(value.description ?? ""),
		type: enumValue(value.type, ["education", "work", "project", "achievement"], "project"),
		startDate: optionalString(value.startDate) ?? new Date().toISOString().slice(0, 10),
		endDate: optionalString(value.endDate),
		location: optionalString(value.location),
		organization: optionalString(value.organization),
		position: optionalString(value.position),
		skills: toStringArray(value.skills),
		achievements: toStringArray(value.achievements),
		links: Array.isArray(value.links)
			? value.links
					.map((link) => normalizeTimelineLink(link as Record<string, unknown>))
					.filter((link): link is AdminTimelineLink => Boolean(link))
			: [],
		icon: optionalString(value.icon),
		color: optionalString(value.color),
		featured: boolValue(value.featured, false),
	};
}

function normalizeMusicTrack(value: Record<string, unknown>, index: number): AdminMusicTrack {
	const title = String(value.title ?? "");
	const artist = String(value.artist ?? "");
	return {
		id: Number.isFinite(Number(value.id)) ? Number(value.id) : index + 1,
		title,
		artist,
		cover: String(value.cover ?? ""),
		url: String(value.url ?? ""),
		duration: Math.max(0, numberValue(value.duration, 0)),
		size: Math.max(0, numberValue(value.size, 0)) || undefined,
	};
}

function normalizeHomeImages(siteConfig: Record<string, unknown>, content: string): AdminHomeImages {
	const banner =
		siteConfig.banner && typeof siteConfig.banner === "object"
			? (siteConfig.banner as Record<string, unknown>)
			: {};
	const src =
		banner.src && typeof banner.src === "object" && !Array.isArray(banner.src)
			? (banner.src as Record<string, unknown>)
			: { desktop: banner.src, mobile: banner.src };
	const carousel =
		banner.carousel && typeof banner.carousel === "object"
			? (banner.carousel as Record<string, unknown>)
			: {};
	const waves =
		banner.waves && typeof banner.waves === "object"
			? (banner.waves as Record<string, unknown>)
			: {};
	const imageApi =
		banner.imageApi && typeof banner.imageApi === "object"
			? (banner.imageApi as Record<string, unknown>)
			: {};
	const homeText =
		banner.homeText && typeof banner.homeText === "object"
			? (banner.homeText as Record<string, unknown>)
			: {};
	const typewriter =
		homeText.typewriter && typeof homeText.typewriter === "object"
			? (homeText.typewriter as Record<string, unknown>)
			: {};
	const credit =
		banner.credit && typeof banner.credit === "object"
			? (banner.credit as Record<string, unknown>)
			: {};
	const navbar =
		banner.navbar && typeof banner.navbar === "object"
			? (banner.navbar as Record<string, unknown>)
			: {};

	return {
		desktop: toStringList(src.desktop),
		mobile: toStringList(src.mobile),
		r2Keys: readHomeR2Keys(content),
		position: enumValue(banner.position, ["top", "center", "bottom"], "center"),
		carousel: {
			enable: boolValue(carousel.enable, true),
			interval: numberValue(carousel.interval, 3),
			switchable: boolValue(carousel.switchable, true),
		},
		waves: {
			enable: boolValue(waves.enable, true),
			performanceMode: boolValue(waves.performanceMode, false),
			mobileDisable: boolValue(waves.mobileDisable, false),
			switchable: boolValue(waves.switchable, true),
		},
		imageApi: {
			enable: boolValue(imageApi.enable, false),
			url: String(imageApi.url ?? ""),
		},
		homeText: {
			enable: boolValue(homeText.enable, true),
			title: String(homeText.title ?? ""),
			subtitle: toStringList(homeText.subtitle),
			switchable: boolValue(homeText.switchable, true),
			typewriter: {
				enable: boolValue(typewriter.enable, true),
				speed: numberValue(typewriter.speed, 100),
				deleteSpeed: numberValue(typewriter.deleteSpeed, 50),
				pauseTime: numberValue(typewriter.pauseTime, 2000),
			},
		},
		credit: {
			enable: boolValue(credit.enable, false),
			text: String(credit.text ?? ""),
			url: String(credit.url ?? ""),
		},
		navbar: {
			transparentMode: enumValue(navbar.transparentMode, ["semi", "full", "semifull"], "semifull"),
		},
	};
}

function normalizeProfileLink(value: Record<string, unknown>): AdminProfileLink | null {
	const name = optionalString(value.name);
	const url = optionalString(value.url);
	if (!name || !url) return null;
	return {
		name,
		url,
		icon: String(value.icon ?? "material-symbols:link-rounded"),
	};
}

function normalizeSiteInfo(
	profileConfig: Record<string, unknown>,
	announcementConfig: Record<string, unknown>,
): AdminSiteInfo {
	const typewriter =
		profileConfig.typewriter && typeof profileConfig.typewriter === "object"
			? (profileConfig.typewriter as Record<string, unknown>)
			: {};
	const announcementLink =
		announcementConfig.link && typeof announcementConfig.link === "object"
			? (announcementConfig.link as Record<string, unknown>)
			: {};
	return {
		profile: {
			avatar: String(profileConfig.avatar ?? ""),
			name: String(profileConfig.name ?? ""),
			bio: String(profileConfig.bio ?? ""),
			typewriter: {
				enable: boolValue(typewriter.enable, false),
				speed: numberValue(typewriter.speed, 80),
			},
			links: Array.isArray(profileConfig.links)
				? profileConfig.links
						.map((link) => normalizeProfileLink(link as Record<string, unknown>))
						.filter((link): link is AdminProfileLink => Boolean(link))
				: [],
		},
		announcement: {
			title: String(announcementConfig.title ?? ""),
			content: String(announcementConfig.content ?? ""),
			icon: String(announcementConfig.icon ?? ""),
			type: enumValue(announcementConfig.type, ["info", "warning", "success", "error"], "info"),
			closable: boolValue(announcementConfig.closable, true),
			link: {
				enable: boolValue(announcementLink.enable, false),
				text: String(announcementLink.text ?? ""),
				url: String(announcementLink.url ?? ""),
				external: boolValue(announcementLink.external, false),
			},
		},
	};
}

function normalizeId(value: string): string {
	const normalized = value
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9_-]+/g, "-")
		.replace(/-+/g, "-")
		.replace(/^-|-$/g, "");
	return normalized || `item-${Date.now()}`;
}

function quote(value: string): string {
	return JSON.stringify(value);
}

function renderStringArray(name: string, values: string[] | undefined, indent: string): string[] {
	if (!values || values.length === 0) return [];
	return [`${indent}${name}: [${values.map(quote).join(", ")}],`];
}

function renderOptionalString(name: string, value: string | undefined, indent: string): string[] {
	return value ? [`${indent}${name}: ${quote(value)},`] : [];
}

function renderOptionalBoolean(name: string, value: boolean | undefined, indent: string): string[] {
	return value === undefined ? [] : [`${indent}${name}: ${value},`];
}

function renderFriends(items: AdminFriend[]): string {
	const entries = items.map((item, index) => {
		const friend = normalizeFriend(item as unknown as Record<string, unknown>, index);
		return [
			"\t{",
			`\t\tid: ${Number(friend.id)},`,
			`\t\ttitle: ${quote(friend.title)},`,
			`\t\timgurl: ${quote(friend.imgurl)},`,
			`\t\tdesc: ${quote(friend.desc)},`,
			`\t\tsiteurl: ${quote(friend.siteurl)},`,
			...renderStringArray("tags", friend.tags, "\t\t"),
			"\t}",
		].join("\n");
	});

	return `// Friend link data configuration
// Used to manage data for the friends page
export interface FriendItem {
\tid: number;
\ttitle: string;
\timgurl: string;
\tdesc: string;
\tsiteurl: string;
\ttags: string[];
}

export const friendsData: FriendItem[] = [
${entries.join(",\n")}
];

export function getFriendsList(): FriendItem[] {
\treturn friendsData;
}

export function getShuffledFriendsList(): FriendItem[] {
\tconst shuffled = [...friendsData];
\tfor (let i = shuffled.length - 1; i > 0; i--) {
\t\tconst j = Math.floor(Math.random() * (i + 1));
\t\t[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
\t}
\treturn shuffled;
}
`;
}

function renderProjects(items: AdminProject[]): string {
	const entries = items.map((item, index) => {
		const project = normalizeProject(item as unknown as Record<string, unknown>, index);
		return [
			"\t{",
			`\t\tid: ${quote(project.id)},`,
			`\t\ttitle: ${quote(project.title)},`,
			`\t\tdescription: ${quote(project.description)},`,
			`\t\timage: ${quote(project.image)},`,
			`\t\tcategory: ${quote(project.category)},`,
			...renderStringArray("techStack", project.techStack, "\t\t"),
			`\t\tstatus: ${quote(project.status)},`,
			...renderOptionalString("liveDemo", project.liveDemo, "\t\t"),
			...renderOptionalString("sourceCode", project.sourceCode, "\t\t"),
			...renderOptionalString("visitUrl", project.visitUrl, "\t\t"),
			`\t\tstartDate: ${quote(project.startDate)},`,
			...renderOptionalString("endDate", project.endDate, "\t\t"),
			...renderOptionalBoolean("featured", project.featured || undefined, "\t\t"),
			...renderStringArray("tags", project.tags, "\t\t"),
			...renderOptionalBoolean("showImage", project.showImage, "\t\t"),
			"\t}",
		].join("\n");
	});

	return `// Project data configuration file
// Used to manage data for the project display page

export interface Project {
\tid: string;
\ttitle: string;
\tdescription: string;
\timage: string;
\tcategory: "web" | "mobile" | "desktop" | "other";
\ttechStack: string[];
\tstatus: "completed" | "in-progress" | "planned";
\tliveDemo?: string;
\tsourceCode?: string;
\tvisitUrl?: string;
\tstartDate: string;
\tendDate?: string;
\tfeatured?: boolean;
\ttags?: string[];
\tshowImage?: boolean;
}

export const projectsData: Project[] = [
${entries.join(",\n")}
];

export const getProjectStats = () => {
\tconst total = projectsData.length;
\tconst completed = projectsData.filter((p) => p.status === "completed").length;
\tconst inProgress = projectsData.filter((p) => p.status === "in-progress").length;
\tconst planned = projectsData.filter((p) => p.status === "planned").length;

\treturn {
\t\ttotal,
\t\tbyStatus: {
\t\t\tcompleted,
\t\t\tinProgress,
\t\t\tplanned,
\t\t},
\t};
};

export const getProjectsByCategory = (category?: string) => {
\tif (!category || category === "all") {
\t\treturn projectsData;
\t}
\treturn projectsData.filter((p) => p.category === category);
};

export const getFeaturedProjects = () => {
\treturn projectsData.filter((p) => p.featured);
};

export const getAllTechStack = () => {
\tconst techSet = new Set<string>();
\tprojectsData.forEach((project) => {
\t\tproject.techStack.forEach((tech) => {
\t\t\ttechSet.add(tech);
\t\t});
\t});
\treturn Array.from(techSet).sort();
};
`;
}

function renderSkills(items: AdminSkill[]): string {
	const entries = items.map((item, index) => {
		const skill = normalizeSkill(item as unknown as Record<string, unknown>, index);
		return [
			"\t{",
			`\t\tid: ${quote(skill.id)},`,
			`\t\tname: ${quote(skill.name)},`,
			`\t\tdescription: ${quote(skill.description)},`,
			`\t\ticon: ${quote(skill.icon)},`,
			`\t\tcategory: ${quote(skill.category)},`,
			`\t\tlevel: ${quote(skill.level)},`,
			`\t\texperience: { years: ${Number(skill.experience.years)}, months: ${Number(skill.experience.months)} },`,
			...renderStringArray("projects", skill.projects, "\t\t"),
			...renderStringArray("certifications", skill.certifications, "\t\t"),
			...renderOptionalString("color", skill.color, "\t\t"),
			"\t}",
		].join("\n");
	});

	return `// Skill data configuration file
// Used to manage data for the skill display page

export interface Skill {
\tid: string;
\tname: string;
\tdescription: string;
\ticon: string;
\tcategory: "frontend" | "backend" | "database" | "tools" | "other";
\tlevel: "beginner" | "intermediate" | "advanced" | "expert";
\texperience: {
\t\tyears: number;
\t\tmonths: number;
\t};
\tprojects?: string[];
\tcertifications?: string[];
\tcolor?: string;
}

export const skillsData: Skill[] = [
${entries.join(",\n")}
];
`;
}

function renderTimeline(items: AdminTimelineItem[]): string {
	const entries = items.map((item, index) => {
		const timeline = normalizeTimelineItem(item as unknown as Record<string, unknown>, index);
		const links = timeline.links?.length
			? [
					"\t\tlinks: [",
					...timeline.links.map((link) =>
						[
							"\t\t\t{",
							`\t\t\t\tname: ${quote(link.name)},`,
							`\t\t\t\turl: ${quote(link.url)},`,
							`\t\t\t\ttype: ${quote(link.type)},`,
							"\t\t\t},",
						].join("\n"),
					),
					"\t\t],",
				]
			: [];
		return [
			"\t{",
			`\t\tid: ${quote(timeline.id)},`,
			`\t\ttitle: ${quote(timeline.title)},`,
			`\t\tdescription: ${quote(timeline.description)},`,
			`\t\ttype: ${quote(timeline.type)},`,
			`\t\tstartDate: ${quote(timeline.startDate)},`,
			...renderOptionalString("endDate", timeline.endDate, "\t\t"),
			...renderOptionalString("location", timeline.location, "\t\t"),
			...renderOptionalString("organization", timeline.organization, "\t\t"),
			...renderOptionalString("position", timeline.position, "\t\t"),
			...renderStringArray("skills", timeline.skills, "\t\t"),
			...renderStringArray("achievements", timeline.achievements, "\t\t"),
			...links,
			...renderOptionalString("icon", timeline.icon, "\t\t"),
			...renderOptionalString("color", timeline.color, "\t\t"),
			...renderOptionalBoolean("featured", timeline.featured || undefined, "\t\t"),
			"\t}",
		].join("\n");
	});

	return `import type { TimelineItem } from "../components/features/timeline/types";

export const timelineData: TimelineItem[] = [
${entries.join(",\n")}
];
`;
}

function renderMusicTrackObject(track: AdminMusicTrack, index: number): string {
	const music = normalizeMusicTrack(track as unknown as Record<string, unknown>, index);
	return [
		"\t{",
		`\t\tid: ${Number(music.id)},`,
		`\t\ttitle: ${quote(music.title)},`,
		`\t\tartist: ${quote(music.artist)},`,
		`\t\tcover: ${quote(music.cover)},`,
		`\t\turl: ${quote(music.url)},`,
		`\t\tduration: ${Number(music.duration)},`,
		"\t}",
	].join("\n");
}

function renderMusicPlaylist(items: AdminMusicTrack[]): string {
	return `export const LOCAL_PLAYLIST: Song[] = [
${items.map(renderMusicTrackObject).join(",\n")}
]`;
}

function replaceLocalPlaylist(content: string, items: AdminMusicTrack[]): string {
	const source = ts.createSourceFile(MUSIC_PLAYLIST_PATH, content, ts.ScriptTarget.Latest, true);
	let playlistStart = -1;
	let playlistEnd = -1;

	const visit = (node: ts.Node) => {
		if (
			ts.isVariableStatement(node) &&
			node.declarationList.declarations.some(
				(declaration) =>
					ts.isIdentifier(declaration.name) &&
					declaration.name.text === "LOCAL_PLAYLIST" &&
					declaration.initializer &&
					ts.isArrayLiteralExpression(declaration.initializer),
			)
		) {
			playlistStart = node.getStart(source);
			playlistEnd = node.getEnd();
			return;
		}
		ts.forEachChild(node, visit);
	};
	visit(source);

	if (playlistStart < 0 || playlistEnd < 0) {
		throw new Error("LOCAL_PLAYLIST was not found");
	}

	return `${content.slice(0, playlistStart)}${renderMusicPlaylist(items)};${content.slice(playlistEnd)}`;
}

function renderSiteProfile(siteInfo: AdminSiteInfo): string {
	const profile = normalizeSiteInfo(siteInfo.profile, {}).profile;
	const links = profile.links.map((link) =>
		[
			"\t\t{",
			`\t\t\tname: ${quote(link.name)},`,
			`\t\t\ticon: ${quote(link.icon)},`,
			`\t\t\turl: ${quote(link.url)},`,
			"\t\t},",
		].join("\n"),
	);
	return `import type { ProfileConfig } from "../types/config";

// 个人资料配置
export const profileConfig: ProfileConfig = {
\tavatar: ${quote(profile.avatar)},
\tname: ${quote(profile.name)},
\tbio: ${quote(profile.bio)},
\ttypewriter: {
\t\tenable: ${profile.typewriter.enable},
\t\tspeed: ${Number(profile.typewriter.speed)},
\t},
\tlinks: [
${links.join("\n")}
\t],
};
`;
}

function renderAnnouncement(siteInfo: AdminSiteInfo): string {
	const announcement = normalizeSiteInfo({}, siteInfo.announcement).announcement;
	return `import type { AnnouncementConfig } from "../types/config";

// 公告栏配置
export const announcementConfig: AnnouncementConfig = {
\ttitle: ${quote(announcement.title)},
\tcontent: ${quote(announcement.content)},
${announcement.icon ? `\ticon: ${quote(announcement.icon)},\n` : ""}\ttype: ${quote(announcement.type)},
\tclosable: ${announcement.closable},
\tlink: {
\t\tenable: ${announcement.link.enable},
\t\ttext: ${quote(announcement.link.text)},
\t\turl: ${quote(announcement.link.url)},
\t\texternal: ${announcement.link.external},
\t},
};
`;
}

function readHomeR2Keys(content: string): string[] {
	const markerPattern = /admin:home-r2-keys=([A-Za-z0-9+/=]+)/;
	const match = markerPattern.exec(content);
	if (match?.[1]) {
		try {
			const parsed = JSON.parse(Buffer.from(match[1], "base64").toString("utf8"));
			if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
		} catch {
			return [];
		}
	}
	return extractR2KeysFromContent(content).filter((key) => key.startsWith("site/"));
}

function homeR2KeysComment(keys: string[]): string {
	const payload = Buffer.from(JSON.stringify(Array.from(new Set(keys))), "utf8").toString("base64");
	return `\n// ${HOME_R2_KEYS_MARKER}${payload}\n`;
}

function replaceOrAppendHomeR2Keys(content: string, keys: string[]): string {
	const comment = homeR2KeysComment(keys);
	const pattern = new RegExp(`\\n?// ${HOME_R2_KEYS_MARKER}[A-Za-z0-9+/=]+\\n?`);
	if (pattern.test(content)) {
		return content.replace(pattern, comment);
	}
	return content.trimEnd() + comment;
}

function renderBannerSrc(homeImages: AdminHomeImages): string {
	const desktop = homeImages.desktop.map((item) => item.trim()).filter(Boolean);
	const mobile = homeImages.mobile.map((item) => item.trim()).filter(Boolean);
	return [
		"src: {",
		`\t\tdesktop: [${desktop.map(quote).join(", ")}],`,
		`\t\tmobile: [${mobile.map(quote).join(", ")}],`,
		"\t},",
	].join("\n\t");
}

function replaceBannerSrc(content: string, homeImages: AdminHomeImages): string {
	const source = ts.createSourceFile(SITE_CONFIG_PATH, content, ts.ScriptTarget.Latest, true);
	let srcStart = -1;
	let srcEnd = -1;

	const visit = (node: ts.Node) => {
		if (
			ts.isPropertyAssignment(node) &&
			propertyNameText(node.name) === "banner" &&
			ts.isObjectLiteralExpression(node.initializer)
		) {
			const found = node.initializer.properties.find(
				(property) => ts.isPropertyAssignment(property) && propertyNameText(property.name) === "src",
			);
			if (found && ts.isPropertyAssignment(found)) {
				srcStart = found.getStart(source);
				srcEnd = found.getEnd();
			}
			return;
		}
		ts.forEachChild(node, visit);
	};
	visit(source);

	if (srcStart < 0 || srcEnd < 0) throw new Error("siteConfig.banner.src was not found");
	return `${content.slice(0, srcStart)}${renderBannerSrc(homeImages)}${content.slice(srcEnd)}`;
}

function collectHomeKeysFromImages(homeImages: AdminHomeImages): string[] {
	return extractR2KeysFromContent([...homeImages.desktop, ...homeImages.mobile].join("\n")).filter((key) =>
		key.startsWith("site/"),
	);
}

function collectSiteInfoKeys(siteInfo: AdminSiteInfo): string[] {
	return extractR2KeysFromContent(siteInfo.profile.avatar).filter((key) => key.startsWith("site/"));
}

export async function listOtherData(token: string): Promise<AdminOtherData> {
	const [
		friendsContent,
		projectsContent,
		skillsContent,
		timelineContent,
		siteContent,
		profileContent,
		announcementContent,
		musicContent,
	] =
		await Promise.all([
			readSource(FRIENDS_DATA_PATH, token),
			readSource(PROJECTS_DATA_PATH, token),
			readSource(SKILLS_DATA_PATH, token),
			readSource(TIMELINE_DATA_PATH, token),
			readSource(SITE_CONFIG_PATH, token),
			readSource(PROFILE_CONFIG_PATH, token),
			readSource(ANNOUNCEMENT_CONFIG_PATH, token),
			readSource(MUSIC_PLAYLIST_PATH, token),
		]);

	return {
		friends: parseExportedArray(friendsContent, "friendsData").map((item, index) =>
			normalizeFriend(item as Record<string, unknown>, index),
		),
		projects: parseExportedArray(projectsContent, "projectsData").map((item, index) =>
			normalizeProject(item as Record<string, unknown>, index),
		),
		skills: parseExportedArray(skillsContent, "skillsData").map((item, index) =>
			normalizeSkill(item as Record<string, unknown>, index),
		),
		timeline: parseExportedArray(timelineContent, "timelineData").map((item, index) =>
			normalizeTimelineItem(item as Record<string, unknown>, index),
		),
		music: await (async () => {
			const tracks = parseExportedArray(musicContent, "LOCAL_PLAYLIST").map((item, index) =>
				normalizeMusicTrack(item as Record<string, unknown>, index),
			);
			const sizes = await getMusicFileSizes(tracks.map((item) => item.url), token);
			return tracks.map((item) => ({
				...item,
				size: sizes[musicUrlToPath(item.url)] ?? item.size,
			}));
		})(),
		homeImages: normalizeHomeImages(parseSiteConfig(siteContent), siteContent),
		siteInfo: normalizeSiteInfo(
			parseExportedObject(profileContent, "profileConfig", PROFILE_CONFIG_PATH),
			parseExportedObject(announcementContent, "announcementConfig", ANNOUNCEMENT_CONFIG_PATH),
		),
	};
}

export async function saveOtherData(
	input: SaveOtherInput,
	token: string,
): Promise<{ paths: string[]; deletedR2: number; deletedMusic: number }> {
	const paths: string[] = [];
	let deletedR2 = 0;
	let deletedMusic = 0;

	if (input.friends) {
		await writeSource(FRIENDS_DATA_PATH, renderFriends(input.friends), token);
		paths.push(FRIENDS_DATA_PATH);
	}
	if (input.projects) {
		await writeSource(PROJECTS_DATA_PATH, renderProjects(input.projects), token);
		paths.push(PROJECTS_DATA_PATH);
	}
	if (input.skills) {
		await writeSource(SKILLS_DATA_PATH, renderSkills(input.skills), token);
		paths.push(SKILLS_DATA_PATH);
	}
	if (input.timeline) {
		await writeSource(TIMELINE_DATA_PATH, renderTimeline(input.timeline), token);
		paths.push(TIMELINE_DATA_PATH);
	}
	if (input.music) {
		const existingContent = await readSource(MUSIC_PLAYLIST_PATH, token);
		const existingMusic = parseExportedArray(existingContent, "LOCAL_PLAYLIST").map((item, index) =>
			normalizeMusicTrack(item as Record<string, unknown>, index),
		);
		const existingPaths = collectMusicFilePathsFromSongs(existingMusic);
		const nextPaths = collectMusicFilePathsFromSongs(input.music);
		const removedPaths = [
			...existingPaths.filter((filePath) => !nextPaths.includes(filePath)),
			...(input.deleteMusicPaths ?? []),
		].filter((filePath) => !nextPaths.includes(filePath));
		deletedMusic += await deleteMusicFiles(removedPaths, token);
		const existingCoverKeys = extractR2KeysFromContent(existingMusic.map((item) => item.cover).join("\n"));
		const nextCoverKeys = extractR2KeysFromContent(input.music.map((item) => item.cover).join("\n"));
		const removedCoverKeys = [
			...existingCoverKeys,
			...(input.deleteR2Keys ?? []),
		].filter((key) => !nextCoverKeys.includes(key));
		deletedR2 += await deleteImagesFromR2(removedCoverKeys);
		await writeSource(MUSIC_PLAYLIST_PATH, replaceLocalPlaylist(existingContent, input.music), token);
		paths.push(MUSIC_PLAYLIST_PATH);
	}
	if (input.homeImages) {
		const existingContent = await readSource(SITE_CONFIG_PATH, token);
		const existingKeys = readHomeR2Keys(existingContent);
		const nextKeys = collectHomeKeysFromImages(input.homeImages);
		const removedKeys = [
			...existingKeys,
			...(input.deleteR2Keys ?? []),
		].filter((key) => !nextKeys.includes(key));
		deletedR2 += await deleteImagesFromR2(removedKeys);

		const nextContent = replaceOrAppendHomeR2Keys(
			replaceBannerSrc(existingContent, input.homeImages),
			nextKeys,
		);
		await writeSource(SITE_CONFIG_PATH, nextContent, token);
		paths.push(SITE_CONFIG_PATH);
	}
	if (input.siteInfo) {
		const existingProfileContent = await readSource(PROFILE_CONFIG_PATH, token);
		const existingSiteInfo = normalizeSiteInfo(
			parseExportedObject(existingProfileContent, "profileConfig", PROFILE_CONFIG_PATH),
			{},
		);
		const nextKeys = collectSiteInfoKeys(input.siteInfo);
		const removedKeys = [
			...collectSiteInfoKeys(existingSiteInfo),
			...(input.deleteR2Keys ?? []),
		].filter((key) => !nextKeys.includes(key));
		deletedR2 += await deleteImagesFromR2(removedKeys);

		await writeSource(PROFILE_CONFIG_PATH, renderSiteProfile(input.siteInfo), token);
		await writeSource(ANNOUNCEMENT_CONFIG_PATH, renderAnnouncement(input.siteInfo), token);
		paths.push(PROFILE_CONFIG_PATH, ANNOUNCEMENT_CONFIG_PATH);
	} else if (!input.homeImages && input.deleteR2Keys?.length) {
		deletedR2 += await deleteImagesFromR2(input.deleteR2Keys);
	}

	return { paths, deletedR2, deletedMusic };
}
