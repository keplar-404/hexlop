import { defineDynamic, defineInstructions } from "eve/instructions";
import { withLibrary } from "../lib/library";

const rule = defineInstructions({
	content: `# The user's uploaded files

The user uploaded files in Settings > Upload files (contracts, reports, scans, tables). When a question may be about their own papers, people or projects, look there first with \`search_files\`, before the web and even if they don't name a file; ask again in other words when the first results don't answer. \`read_document\` gives the pages around a passage or a whole file. \`explore_graph\` shows what links to a person, company or topic across all files, and how two of them connect. Files attached to a chat message are not in there: read those as usual.
- Cite each fact from a file right after the sentence, as a markdown link whose text is the file and page: \`[report.pdf p. 3](url)\`, with the \`url\` the tool gave. It opens the page with the place marked. Never write such a url yourself.
- Say only what the passages say. If they don't answer, say you did not find it in their files, and name files that are not searchable yet or pages that could not be read. When two files disagree, give both. When a result has a warning, tell the user to check the number on the page.`,
});

export default defineDynamic(withLibrary(rule));
