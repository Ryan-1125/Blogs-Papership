import type {
	ExpressiveCodeConfig,
	LicenseConfig,
	NavBarConfig,
	ProfileConfig,
	SiteConfig,
} from "./types/config";
import { LinkPreset } from "./types/config";

export const siteConfig: SiteConfig = {
	title: "旅行家说",
	subtitle: "纸船",
	lang: "zh_CN", // Language code, e.g. 'en', 'zh_CN', 'ja', etc.
	themeColor: {
		hue: 240, // Default hue for the theme color, from 0 to 360. e.g. red: 0, teal: 200, cyan: 250, pink: 345
		fixed: false, // Hide the theme color picker for visitors
	},
	banner: {
		enable: true,
		src: "assets/images/banner.jpg", // Relative to the /src directory. Relative to the /public directory if it starts with '/'
		position: "center", // Equivalent to object-position, only supports 'top', 'center', 'bottom'. 'center' by default
		credit: {
			enable: false, // Display the credit text of the banner image
			text: "", // Credit text to be displayed
			url: "", // (Optional) URL link to the original artwork or artist's page
		},
	},
	toc: {
		enable: true, // Display the table of contents on the right side of the post
		depth: 2, // Maximum heading depth to show in the table, from 1 to 3
	},
	favicon: [
		// Leave this array empty to use the default favicon
		// {
		//   src: '/favicon/icon.png',    // Path of the favicon, relative to the /public directory
		//   theme: 'light',              // (Optional) Either 'light' or 'dark', set only if you have different favicons for light and dark mode
		//   sizes: '32x32',              // (Optional) Size of the favicon, set only if you have favicons of different sizes
		// }
	],
};

export const navBarConfig: NavBarConfig = {
	links: [
		LinkPreset.Home,
		LinkPreset.Archive,
		LinkPreset.Friends,
		LinkPreset.About,
		{
			name: "GitHub",
			url: "https://github.com/Ryan-1125/Blogs-Papership/", // Internal links should not include the base path, as it is automatically added
			external: true, // Show an external link icon and will open in a new tab
		},
	],
};

export const profileConfig: ProfileConfig = {
	avatar: "assets/images/avatar.png", // Relative to the /src directory. Relative to the /public directory if it starts with '/'
	name: "纸船",
	bio: "去走上一座山吧，走在夕阳下",
	links: [
		{
			name: "前往笔记站",
			icon: "fa6-solid:arrow-up-right-from-square",
			url: "https://notes.papership.top",
		},
		{
			name: "Bilibili",
			icon: "fa6-brands:bilibili",
			url: "https://space.bilibili.com/510746790?spm_id_from=333.1007.0.0",
		},
		{
			name: "NeteaseMusic",
			icon: "ri:netease-cloud-music-fill",
			url: "https://music.163.com/#/user/home?id=1606919932",
		},
		{
			name: "Steam",
			icon: "fa6-brands:steam", // Visit https://icones.js.org/ for icon codes
			// You will need to install the corresponding icon set if it's not already included
			// `pnpm add @iconify-json/<icon-set-name>`
			url: "https://steamcommunity.com/profiles/76561199722712686/",
		},
	],
};

export const licenseConfig: LicenseConfig = {
	enable: true,
	name: "CC BY-NC-SA 4.0",
	url: "https://creativecommons.org/licenses/by-nc-sa/4.0/",
};

export const expressiveCodeConfig: ExpressiveCodeConfig = {
	// Note: Some styles (such as background color) are being overridden, see the astro.config.mjs file.
	// Please select a dark theme, as this blog theme currently only supports dark background color
	theme: "github-dark",
};

// Comment configuration for Giscus.
export const commentConfig = {
	enable: true,
	repo: "Ryan-1125/Blogs-Papership", // 你的 GitHub 仓库名
	repoId: "R_kgDORqAGkA", // 你的仓库 ID（从 Giscus 官网获取）
	category: "General", // 你在仓库里创建的 Discussions 分类名
	categoryId: "DIC_kwDORqAGkM4C5Tgn", // 你的分类 ID（从 Giscus 官网获取）
	mapping: "title", // 保持不变，用文章路径映射
	strict: "0",
	reactionsEnabled: "0", // 1：开启表情反应
	emitMetadata: "0",
	inputPosition: "top", // 评论输入框在顶部
	lang: "zh-CN", // 中文界面
	loading: "lazy", // 懒加载评论区
};
