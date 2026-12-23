import { REPO } from "@/lib/contact";

// Terms: what the code's license covers, and what these terms cover.
export const OpenSourceTerms = () => (
	<ul>
		<li>
			Hexlop's code is <a href={REPO}>public on GitHub</a> under the{" "}
			<a href="https://www.apache.org/licenses/LICENSE-2.0">
				Apache License 2.0
			</a>
			. You may use, change and share the code, also for business, if you follow
			that license.
		</li>
		<li>
			That license covers the code. These terms cover the service we host.
			Nothing in them limits what the license lets you do with the code.
		</li>
		<li>
			The license does not cover the Hexlop name and logo. If you run your own
			version, do not present it as ours.
		</li>
		<li>
			Parts made by others keep their own licenses, listed in the repository. We
			are not responsible for copies other people run.
		</li>
	</ul>
);
