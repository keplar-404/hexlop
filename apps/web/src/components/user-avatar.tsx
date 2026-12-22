import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export type User = { name: string; email: string; image?: string | null };

// The signed-in user's photo, or their initials.
export function UserAvatar({
	user,
	className,
	fallbackClassName,
}: {
	user: User;
	className?: string;
	fallbackClassName?: string;
}) {
	const initials = user.name
		.split(" ")
		.map((w) => w[0])
		.join("")
		.slice(0, 2)
		.toUpperCase();
	return (
		<Avatar className={className}>
			<AvatarImage
				src={user.image ?? undefined}
				alt={user.name}
				// Google profile photos refuse requests that send a referrer.
				referrerPolicy="no-referrer"
			/>
			<AvatarFallback className={fallbackClassName}>{initials}</AvatarFallback>
		</Avatar>
	);
}
