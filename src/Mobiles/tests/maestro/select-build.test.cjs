const assert = require('node:assert/strict');
const test = require('node:test');
const selectBuild = require('./select-build.cjs');

const repository = { full_name: 'owner/repo', html_url: 'https://github.com/owner/repo' };
const context = {
  repo: { owner: 'owner', repo: 'repo' },
  ref: 'refs/heads/main',
  payload: { repository },
  runId: 100,
  sha: 'current',
};

function select(choice, runs, app = 'flutter', platform = 'ios', artifact = app + '-ios-simulator') {
  const actions = {
    listArtifactsForRepo: 'repo',
    listWorkflowRunArtifacts: 'run',
    getWorkflowRun: async ({ run_id }) => ({
      data: {
        id: Number(run_id),
        path: '.github/workflows/build-mobile-flutter.yml',
        event: 'push',
        head_repository: repository,
        head_branch: 'main',
        conclusion: 'success',
        ...runs[run_id].run,
      },
    }),
  };
  const github = {
    rest: { actions },
    paginate: async (list, query) => {
      assert.equal(query.name, artifact);
      assert.equal(list, query.run_id ? 'run' : 'repo');
      return Object.entries(runs)
        .filter(([id]) => !query.run_id || id === query.run_id)
        .map(([id, item]) => ({
          name: query.name,
          size_in_bytes: 100,
          created_at: new Date(Number(id) * 1000).toISOString(),
          workflow_run: { id, head_branch: 'main' },
          ...item.artifact,
        }));
    },
  };
  return selectBuild(github, context, app, choice, platform);
}

test('latest chooses the newest available successful same-branch build', async () => {
  const build = await select('latest', {
    1: {}, 2: {},
    3: { artifact: { expired: true } },
    4: { run: { conclusion: 'failure' } },
    5: { run: { head_branch: 'other' } },
    6: { run: { event: 'pull_request' } },
    7: { run: { head_repository: { full_name: 'fork/repo' } } },
    8: { run: { path: '.github/workflows/build-mobile-maui.yml' } },
  });
  assert.equal(build.id, 2);
});

test('a pinned run never falls back to another archive', async () => {
  assert.equal((await select('1', { 1: {}, 2: {} })).id, 1);
  await assert.rejects(select('1', { 2: {} }), /No usable/);
  await assert.rejects(select('1', { 1: { run: { event: 'pull_request' } } }), /No usable/);
});

test('a manual UI run that built an app is reusable', async () => {
  const run = { path: '.github/workflows/e2e-mobile-ios-flutter.yml', event: 'workflow_dispatch' };
  assert.equal((await select('latest', { 7: { run } })).id, 7);
});

test('new requires the artifact from this run', async () => {
  assert.equal((await select('new', { 100: {} })).head_sha, 'current');
  await assert.rejects(select('new', { 99: {} }), /No usable/);
});

test('rejects unknown modes or missing artifacts before starting the backend', async () => {
  await assert.rejects(select('latest', {}), /No usable/);
  await assert.rejects(select('invalid', {}), /numeric workflow run ID/);
});

test('Swift chooses its signed simulator build and excludes other app workflows', async () => {
  const build = await select('latest', {
    1: { run: { path: '.github/workflows/build-mobile-swift.yml' } },
    2: {},
  }, 'swift');
  assert.equal(build.id, 1);
});

test('Android selects each APK and excludes iOS manual runs', async () => {
  for (const [app, suffix] of Object.entries({
    flutter: 'debug', kotlin: 'debug', capacitor: 'debug', reactnative: 'release-ci', maui: '',
  })) {
    const name = [app, 'android', suffix].filter(Boolean).join('-');
    const runs = {
      1: { run: { path: `.github/workflows/build-mobile-${app}.yml` } },
      2: { run: { path: `.github/workflows/e2e-mobile-ios-${app}.yml`, event: 'workflow_dispatch' } },
    };
    const selected = await select('latest', runs, app, 'android', name);
    assert.equal(selected.id, 1);
    assert.equal(selected.artifactName, name);
  }
});
