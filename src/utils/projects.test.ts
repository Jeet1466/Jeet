import test from 'node:test';
import assert from 'node:assert/strict';
import {
  inferCategory,
  syncGithubWithCurrentProjects,
  toggleProjectSelectedById,
  setAllProjectsSelected,
  mergeCloudProjectsPreservingOrder,
  reorderProjectsList,
  moveProjectById,
  RepoLike,
} from './projects';
import { Project } from '../types';

test('inferCategory accurately maps repository attributes to project categories', () => {
  assert.equal(inferCategory('subsurf-recon', 'DNS enumeration tool', 'Python'), 'Cybersecurity');
  assert.equal(inferCategory('neural-vision', 'Transformer model', 'Python'), 'AI / ML');
  assert.equal(inferCategory('sphere-kernel', 'Low level engine', 'Rust'), 'Systems');
  assert.equal(inferCategory('docker-cluster', 'Kubernetes manager', 'Go'), 'Infrastructure');
  assert.equal(inferCategory('web-portfolio', 'React client app', 'TypeScript'), 'Fullstack');
});

test('syncGithubWithCurrentProjects preserves all manual projects and updates matching ones', () => {
  const manualProject: Project = {
    id: 'proj-manual-1',
    title: 'Custom Proprietary Core',
    subtitle: 'SYSTEMS _ ARCHITECTURE',
    category: 'Systems',
    description: 'An internal custom high-performance storage engine',
    detailedOverview: 'Built from scratch without public repo',
    tags: ['C++', 'STORAGE'],
    metrics: { throughput: '1M IOPS' },
    imageUrl: 'https://example.com/img.png',
    featured: true,
    updatedAt: '2026-01-01',
    source: 'manual',
    selected: true,
  };

  const existingGithubProject: Project = {
    id: 'gh-101',
    title: 'EventSetu',
    subtitle: 'JAVASCRIPT ARCHITECTURE',
    category: 'Fullstack',
    description: 'Event platform',
    detailedOverview: 'Event platform Engineered with JavaScript.',
    tags: ['REACT', 'NODE.JS'],
    metrics: { throughput: '5 Stars', latency: '1 Forks' },
    imageUrl: 'https://example.com/eventsetu.png',
    githubUrl: 'https://github.com/Jeet1466/EventSetu',
    repoName: 'Jeet1466/EventSetu',
    featured: true,
    updatedAt: '2026-01-01',
    stars: 5,
    forks: 1,
    language: 'JavaScript',
    source: 'github',
    selected: true,
  };

  const incomingRepos: RepoLike[] = [
    {
      id: 999,
      name: 'EventSetu',
      full_name: 'Jeet1466/EventSetu',
      description: 'Updated event description from GitHub',
      html_url: 'https://github.com/Jeet1466/EventSetu',
      homepage: 'https://eventsetu.live',
      stargazers_count: 42,
      forks_count: 8,
      language: 'TypeScript',
      topics: ['typescript', 'nextjs', 'events'],
      updated_at: '2026-11-09T12:00:00Z',
    },
    {
      id: 888,
      name: 'RandomUnrelatedRepo',
      full_name: 'Jeet1466/RandomUnrelatedRepo',
      description: 'Not yet in portfolio',
      html_url: 'https://github.com/Jeet1466/RandomUnrelatedRepo',
      stargazers_count: 10,
      forks_count: 2,
      language: 'Rust',
      updated_at: '2026-11-09T12:00:00Z',
    },
  ];

  const current = [manualProject, existingGithubProject];
  const { updatedProjects, updatedCount } = syncGithubWithCurrentProjects(current, incomingRepos);

  // CRITICAL REQUIREMENT: manual project MUST NOT be removed!
  assert.equal(updatedProjects.length, 2);
  assert.equal(updatedCount, 1);

  // Manual project is 100% untouched
  const manualFound = updatedProjects.find((p) => p.id === 'proj-manual-1');
  assert.ok(manualFound);
  assert.equal(manualFound?.title, 'Custom Proprietary Core');
  assert.equal(manualFound?.source, 'manual');

  // Existing github project refreshes all GitHub-derived fields cleanly
  const githubFound = updatedProjects.find((p) => p.id === 'gh-101');
  assert.ok(githubFound);
  assert.equal(githubFound?.stars, 42);
  assert.equal(githubFound?.forks, 8);
  assert.equal(githubFound?.language, 'TypeScript');
  assert.equal(githubFound?.description, 'Updated event description from GitHub');
  assert.equal(githubFound?.detailedOverview, 'Updated event description from GitHub Engineered with TypeScript.');
  assert.equal(githubFound?.liveUrl, 'https://eventsetu.live');
  assert.deepEqual(githubFound?.tags, ['TYPESCRIPT', 'NEXTJS', 'EVENTS']);
  assert.equal(githubFound?.metrics?.throughput, '42 Stars');
  assert.equal(githubFound?.metrics?.latency, '8 Forks');
  assert.equal(githubFound?.updatedAt, '2026-11-09');
});

test('toggleProjectSelectedById hides/shows target project without removing or mutating other projects', () => {
  const mkProj = (id: string, title: string, selected = true): Project => ({
    id,
    title,
    subtitle: 'SUB',
    category: 'Fullstack',
    description: 'Desc',
    detailedOverview: 'Spec',
    tags: ['TS'],
    metrics: {},
    imageUrl: 'https://example.com/a.png',
    featured: true,
    updatedAt: '2026-11-10',
    selected,
  });

  const initial = [
    mkProj('gh-101', 'EventSetu', true),
    mkProj('gh-102', 'SubSurf', true),
    mkProj('proj-4', 'Neural Sentinel', true),
  ];

  // Hide gh-102
  const afterHide = toggleProjectSelectedById(initial, 'gh-102');
  assert.equal(afterHide.nextProjects.length, 3);
  assert.equal(afterHide.updatedProject?.selected, false);
  assert.equal(afterHide.nextProjects[0].selected, true);
  assert.equal(afterHide.nextProjects[1].selected, false);
  assert.equal(afterHide.nextProjects[2].selected, true);

  // Show gh-102 again
  const afterShow = toggleProjectSelectedById(afterHide.nextProjects, 'gh-102');
  assert.equal(afterShow.nextProjects.length, 3);
  assert.equal(afterShow.updatedProject?.selected, true);
  assert.deepEqual(
    afterShow.nextProjects.map((p) => p.id),
    ['gh-101', 'gh-102', 'proj-4']
  );
});

test('setAllProjectsSelected, reorderProjectsList, moveProjectById, and mergeCloudProjectsPreservingOrder honor explicit order', () => {
  const mkProj = (id: string, title: string, selected = true): Project => ({
    id,
    title,
    subtitle: 'SUB',
    category: 'Systems',
    description: 'Desc',
    detailedOverview: 'Spec',
    tags: ['TS'],
    metrics: {},
    imageUrl: 'https://example.com/a.png',
    featured: true,
    updatedAt: '2026-11-10',
    selected,
  });

  const local = [
    mkProj('gh-101', 'EventSetu', true),
    mkProj('gh-102', 'SubSurf', false),
    mkProj('proj-new', 'Added Repo', true),
  ];

  const allHidden = setAllProjectsSelected(local, false);
  assert.equal(allHidden.length, 3);
  assert.ok(allHidden.every((p) => p.selected === false));

  // Reorder: move index 2 (proj-new) to index 0
  const reordered = reorderProjectsList(local, 2, 0);
  assert.deepEqual(
    reordered.map((p) => [p.id, p.order]),
    [
      ['proj-new', 0],
      ['gh-101', 1],
      ['gh-102', 2],
    ]
  );

  // Move gh-102 up by one slot
  const movedUp = moveProjectById(reordered, 'gh-102', 'up');
  assert.deepEqual(
    movedUp.map((p) => [p.id, p.order]),
    [
      ['proj-new', 0],
      ['gh-102', 1],
      ['gh-101', 2],
    ]
  );

  // Cloud snapshot arrives with ordered docs — must respect persisted order even on fresh local order
  const merged = mergeCloudProjectsPreservingOrder(local, [movedUp[2], movedUp[1], movedUp[0]]);
  assert.deepEqual(
    merged.map((p) => p.id),
    ['proj-new', 'gh-102', 'gh-101']
  );
});

