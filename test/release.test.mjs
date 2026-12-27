import assert from "node:assert/strict";
import { test } from "node:test";
import { run } from "../lib/main.js";

const title = "ANN: New CFITSIO 4.2.0 released";
const changes = `Version 4.2.0 - November 2022
- New change
Version 4.1.0 - January 2022
- Old change`;

function mockRequests(t, items = [], incomplete = false) {
    process.env.GITHUB_REPOSITORY = "owner/project";
    process.env.INPUT_CFITSIO_CHECK_N_DAYS = "7";
    t.mock.method(globalThis, "fetch", async () => new Response(changes, {
        headers: { "Last-Modified": "Tue, 01 Nov 2022 00:00:00 GMT" }
    }));

    const created = [];
    const octokit = {
        async request(route, params) {
            if (route === "GET /search/issues") {
                assert.equal(params.q, `repo:owner/project is:issue in:title "${title}"`);
                return { data: { items, total_count: items.length, incomplete_results: incomplete } };
            }
            assert.equal(route, "POST /repos/{owner}/{repo}/issues");
            created.push(params);
        }
    };
    return { octokit, created };
}

test("a late announcement includes only the latest version", async t => {
    const { octokit, created } = mockRequests(t, [{ title: "ANN: New CFITSIO 4.1.0 released" }]);
    await run(octokit);
    assert.equal(created.length, 1);
    assert.equal(created[0].title, title);
    assert.match(created[0].body, /New change/);
    assert.doesNotMatch(created[0].body, /Old change/);
});

for (const state of ["open", "closed"]) {
    test(`skip an existing ${state} announcement`, async t => {
        const { octokit, created } = mockRequests(t, [{ title, state }]);
        await run(octokit);
        assert.equal(created.length, 0);
    });
}

test("an incomplete search cannot create a duplicate", async t => {
    const { octokit, created } = mockRequests(t, [], true);
    await assert.rejects(run(octokit), /Incomplete search/);
    assert.equal(created.length, 0);
});

test("an invalid change log cannot announce an unknown version", async t => {
    t.mock.method(globalThis, "fetch", async () => new Response("No releases"));
    await assert.rejects(run({}), /Could not find a CFITSIO version/);
});

test("a failed download cannot trigger a search", async t => {
    t.mock.method(globalThis, "fetch", async () => new Response(changes, { status: 503 }));
    await assert.rejects(run({}), /HTTP 503/);
});

test("the action waits for issue creation and reports failures", async t => {
    const { octokit } = mockRequests(t);
    const request = octokit.request;
    octokit.request = async (route, params) => {
        if (route.startsWith("POST ")) throw new Error("creation failed");
        return request(route, params);
    };
    await assert.rejects(run(octokit), /creation failed/);
});
