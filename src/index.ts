import * as core from "@actions/core";
import * as github from "@actions/github";
import { run } from "./main.js";

async function main() {
    const token = core.getInput("GITHUB_TOKEN", { required: true });
    await run(github.getOctokit(token));
}

main().catch(err => core.setFailed(`Action failed with error ${err}`));
