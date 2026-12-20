import { auth } from "@/lib/auth/server";

// /eve is excluded: the agent checks its own bearer token.
export default auth.middleware({
	loginUrl: "/login",
	// The login page's picture is shown before sign-in.
	publicRoutes: [
		"/",
		"/login",
		"/eve",
		"/login-bots.webp",
		"/privacy",
		"/terms",
		"/acceptable-use",
		"/cookies",
	],
});

export const config = {
	// landing/: the home page's screenshots, shown before sign-in.
	matcher: [
		"/((?!_next/static|_next/image|icon.png|apple-icon.png|landing/).*)",
	],
};
