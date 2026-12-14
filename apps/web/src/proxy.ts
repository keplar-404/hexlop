import { auth } from "@/lib/auth/server";

// /eve is excluded: the agent checks its own bearer token.
export default auth.middleware({
	loginUrl: "/login",
	// The login page's picture is shown before sign-in.
	publicRoutes: ["/", "/login", "/eve", "/login-bots.webp"],
});

export const config = {
	matcher: ["/((?!_next/static|_next/image|icon.png|apple-icon.png).*)"],
};
