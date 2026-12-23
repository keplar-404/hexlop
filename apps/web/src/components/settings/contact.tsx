"use client";

import { CopyIcon, MailIcon } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { CONTACT, POLICIES } from "@/lib/contact";
import { Row, Rows, SectionHead } from "./layout";

export function ContactSettings() {
	const copy = () =>
		navigator.clipboard
			.writeText(CONTACT)
			.then(() => toast("Email address copied"))
			.catch(() => toast.error("Couldn't copy it."));
	return (
		<>
			<SectionHead title="Contact us">
				Questions, problems, billing or your data: write to us.
			</SectionHead>
			<Rows>
				<Row label="Email" hint={CONTACT}>
					<div className="flex gap-2">
						<Button variant="outline" size="sm" onClick={copy}>
							<CopyIcon />
							Copy
						</Button>
						<a
							href={`mailto:${CONTACT}?subject=Hexlop`}
							className={buttonVariants({ size: "sm" })}
						>
							<MailIcon />
							Write an email
						</a>
					</div>
				</Row>
				<Row label="Policies">
					<div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
						{POLICIES.map(([label, href]) => (
							<Link
								key={href}
								href={href}
								target="_blank"
								className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
							>
								{label}
							</Link>
						))}
					</div>
				</Row>
			</Rows>
		</>
	);
}
