// Only run binaries published by this repository's trusted workflows on the selected branch.
module.exports = async function selectBuild(github, context, app, requested, platform = 'ios') {
  const choice = requested.trim().toLowerCase() || 'latest';
  if (!/^(latest|new|[1-9][0-9]*)$/.test(choice)) {
    throw new Error('Choose latest, a numeric workflow run ID, or new.');
  }

  const { actions } = github.rest;
  const suffix = { maui: 'android', reactnative: 'android-release-ci' }[app] ?? 'android-debug';
  const name = `${app}-${platform === 'android' ? suffix : 'ios-simulator'}`;
  const branch = context.ref.replace(/^refs\/heads\//, '');
  const query = { ...context.repo, name, per_page: 100 };
  const fresh = choice === 'new';
  const runId = fresh ? String(context.runId) : choice;
  const list = choice === 'latest' ? actions.listArtifactsForRepo : actions.listWorkflowRunArtifacts;
  if (choice !== 'latest') {
    query.run_id = runId;
  }

  const artifacts = await github.paginate(list, query);
  artifacts.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  for (const artifact of artifacts) {
    if (artifact.name !== name || artifact.expired || !artifact.size_in_bytes) {
      continue;
    }
    if (fresh) {
      // The caller has already verified the build job. This UI run is still in progress.
      return {
        artifactName: name,
        id: context.runId,
        head_sha: context.sha,
        html_url: context.payload.repository.html_url + '/actions/runs/' + context.runId,
      };
    }
    const source = artifact.workflow_run;
    if (source && source.head_branch !== branch) {
      continue;
    }
    const id = choice === 'latest' ? source?.id : runId;
    if (!id) {
      continue;
    }
    const { data: run } = await actions.getWorkflowRun({ ...context.repo, run_id: id });
    const build = run.path === `.github/workflows/build-mobile-${app}.yml`;
    const manualBuild = run.path === `.github/workflows/e2e-mobile-${platform}-${app}.yml` && run.event === 'workflow_dispatch';
    if ((build || manualBuild) && ['push', 'workflow_dispatch'].includes(run.event) &&
        run.head_repository?.full_name === context.payload.repository.full_name &&
        run.head_branch === branch && run.conclusion === 'success') {
      return { ...run, artifactName: name };
    }
  }

  throw new Error(`No usable ${name} archive for ${choice} on ${branch}. Select a successful same-branch build run ID or choose new.`);
};
