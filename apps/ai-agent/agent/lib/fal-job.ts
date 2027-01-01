import type { WorkflowStepToolContext } from "eve/tools";
import { sleep } from "eve/workflow";
import { falGet } from "./fal";
import { keepResult } from "./fal-keep";
import { holdOf } from "./fal-start";

// Work running at fal.ai, and the credits reserved for it. Workflow steps hand it on.
export type FalJob = {
	id: string;
	status: string;
	response: string;
	owner: string;
	usd: number;
	note: string;
	name: string;
};

// × 15 s = 20 minutes
const POLLS = 80;

// The rest of a workflow once fal has the job: wait, save, pay. Nothing made: nothing paid.
export async function finishFal(ctx: WorkflowStepToolContext, job: FalJob) {
	for (let i = 0; i < POLLS; i++) {
		await sleep("15s");
		const state = await look(job);
		if (state.error) return drop(ctx, job, `It failed: ${state.error}`);
		if (state.status === "COMPLETED") return save(ctx, job);
	}
	return drop(ctx, job, "It took over 20 minutes, so I stopped waiting.");
}

async function look(job: FalJob): Promise<{ status?: string; error?: string }> {
	"use step";
	return falGet<{ status: string; error?: string }>(job.status);
}

async function drop(ctx: WorkflowStepToolContext, job: FalJob, error: string) {
	"use step";
	await holdOf(ctx, job).free();
	return { error };
}

async function save(ctx: WorkflowStepToolContext, job: FalJob) {
	"use step";
	const hold = holdOf(ctx, job);
	const result = await falGet<object>(job.response);
	const kept =
		"error" in result
			? { error: String(result.error) }
			: await keepResult(ctx, job.name, result);
	if ("error" in kept) {
		await hold.free();
		return kept;
	}
	// The job's id makes a repeated step pay once.
	await hold.pay(job.usd, job.note, `media:fal:${job.id}`);
	return kept;
}
