// The process for one file. In: a line of JSON (what to do), then the file. Out: a line of JSON (the answer),
// then the PDF to show in place of the file, if one was made.
import { draw } from "./draw";
import { open } from "./open";

// Only the answer may stand on the output, whatever a package has to say.
console.log = console.info = console.debug = () => {};

const input = await Bun.stdin.bytes();
const end = input.indexOf(10);
const ask = JSON.parse(new TextDecoder().decode(input.subarray(0, end)));
const file = input.subarray(end + 1);

const { view, ...answer } =
	Bun.argv[2] === "draw"
		? { pages: await draw(file, ask.start, ask.count), view: undefined }
		: await open(file, ask.name, ask.password);
await Bun.write(Bun.stdout, `${JSON.stringify(answer)}\n`);
if (view) await Bun.write(Bun.stdout, view);
process.exit(0);
