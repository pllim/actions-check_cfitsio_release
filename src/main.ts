import * as core from "@actions/core";
import * as github from "@actions/github";

export async function run(octokit: ReturnType<typeof github.getOctokit>) {
    const headers = {'user-agent': 'actions-check-cfitsio-release/0.2.0'}
    const changes_url = 'https://heasarc.gsfc.nasa.gov/FTP/software/fitsio/c/docs/changes.txt';
    const response_changes = await fetch(changes_url, {headers: headers});
    if (!response_changes.ok) {
        throw new Error(`Could not fetch CFITSIO changes: HTTP ${response_changes.status}`);
    }

    const changes_content = await response_changes.text();
    const changes_lines = changes_content.split("\n");
    let found_ver:boolean = false;
    let cfitsio_version:string = 'unknown';
    let cfitsio_reldate:string = 'unknown';
    const latest_change_lines:Array<string> = [];
    for (let i = 0; i < changes_lines.length; i++) {
        let line:string = changes_lines[i];
        if (line.startsWith('Version')) {
            if (found_ver) {
                break;
            } else {
                found_ver = true;
                let words = line.split(/\s+/);
                cfitsio_version = words[1];
                cfitsio_reldate = `${words[3]} ${words[4]}`;
                latest_change_lines.push(line);
            }
        } else if (found_ver) {
            latest_change_lines.push(line);
        }
    }

    if (!found_ver || !/^\d+(?:\.\d+)+[\w.-]*$/.test(cfitsio_version)) {
        throw new Error("Could not find a CFITSIO version in the change log");
    }

    // A release may be announced long after changes.txt was last modified.
    // The announcement issue records the version even after it is closed.
    const { owner, repo } = github.context.repo;
    const issue_title = `ANN: New CFITSIO ${cfitsio_version} released`;
    const { data } = await octokit.request("GET /search/issues", {
        q: `repo:${owner}/${repo} is:issue in:title "${issue_title}"`,
        per_page: 100
    });
    if (data.items.some(issue => issue.title === issue_title)) {
        core.info(`CFITSIO ${cfitsio_version} was already announced.`);
        return;
    }
    if (data.incomplete_results || data.items.length < data.total_count) {
        throw new Error("Incomplete search for previous CFITSIO announcements");
    }

    const change_log = latest_change_lines.join("\n");
    const issue_body = `New CFITSIO release found.

Version: ${cfitsio_version} (${cfitsio_reldate})

#### Change log

${change_log}

(For complete change log information, see ${changes_url} .)`;

    core.info(`${issue_title}\n\n${issue_body}`);
    await octokit.request("POST /repos/{owner}/{repo}/issues", {
        owner,
        repo,
        title: issue_title,
        body: issue_body
    });
}
