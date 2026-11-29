import { Project, ProjectCategory } from '../types';

/**
 * Infers category domain from repository metadata
 */
export function inferCategory(name: string, description: string, language: string): ProjectCategory {
  const n = name.toLowerCase();
  const d = (description || '').toLowerCase();
  const l = (language || '').toLowerCase();
  
  if (n.includes('cyber') || n.includes('subsurf') || d.includes('subdomain') || d.includes('security') || d.includes('recon')) {
    return 'Cybersecurity';
  }
  if (l === 'python' || n.includes('ai') || n.includes('ml') || d.includes('neural') || d.includes('model') || d.includes('intelligence')) {
    return 'AI / ML';
  }
  if (l === 'c++' || l === 'rust' || l === 'c' || n.includes('engine') || n.includes('kernel') || n.includes('sphere')) {
    return 'Systems';
  }
  if (n.includes('infra') || n.includes('docker') || n.includes('cloud') || n.includes('cluster')) {
    return 'Infrastructure';
  }
  return 'Fullstack';
}

export interface RepoLike {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  homepage?: string | null;
  stargazers_count: number;
  forks_count: number;
  language: string | null;
  topics?: string[];
  updated_at: string;
}

/**
 * Syncs incoming GitHub repositories with current projects without removing any current projects!
 * Updates stars, forks, description, specs, language, topics/tags, liveUrl, and metrics on matching cards
 * while strictly preserving all manual projects and visibility/order settings.
 */
export function syncGithubWithCurrentProjects(
  currentProjects: Project[],
  incomingRepos: RepoLike[]
): { updatedProjects: Project[]; updatedCount: number } {
  let updatedCount = 0;

  const updatedProjects = currentProjects.map((existingProject) => {
    const matchingRepo = incomingRepos.find(
      (r) =>
        (existingProject.repoName && r.full_name.toLowerCase() === existingProject.repoName.toLowerCase()) ||
        (existingProject.repoName && r.name.toLowerCase() === existingProject.repoName.toLowerCase()) ||
        r.name.toLowerCase() === existingProject.title.toLowerCase() ||
        (existingProject.githubUrl && r.html_url.toLowerCase() === existingProject.githubUrl.toLowerCase())
    );

    if (matchingRepo) {
      updatedCount++;
      const isManual = existingProject.source === 'manual';
      const nextLanguage = isManual
        ? existingProject.language || matchingRepo.language || undefined
        : matchingRepo.language || existingProject.language || undefined;
      const nextDescription = isManual
        ? existingProject.description
        : matchingRepo.description || existingProject.description;

      const descriptionChanged =
        Boolean(matchingRepo.description) && matchingRepo.description !== existingProject.description;

      const nextDetailedOverview = isManual
        ? existingProject.detailedOverview
        : matchingRepo.description &&
          (descriptionChanged ||
            !existingProject.detailedOverview ||
            existingProject.detailedOverview.includes('Engineered with'))
        ? `${matchingRepo.description} Engineered with ${nextLanguage || 'modern toolchains'}.`
        : existingProject.detailedOverview;

      const nextTopics =
        matchingRepo.topics && matchingRepo.topics.length > 0
          ? matchingRepo.topics
          : existingProject.topics;

      const nextTags =
        !isManual && matchingRepo.topics && matchingRepo.topics.length > 0
          ? matchingRepo.topics.map((t) => t.toUpperCase())
          : existingProject.tags;

      const nextMetrics = { ...existingProject.metrics };
      if (!isManual) {
        if (!nextMetrics.throughput || /\bStars?\b/i.test(nextMetrics.throughput)) {
          nextMetrics.throughput = `${matchingRepo.stargazers_count} Stars`;
        }
        if (!nextMetrics.latency || /\bForks?\b/i.test(nextMetrics.latency)) {
          nextMetrics.latency = `${matchingRepo.forks_count} Forks`;
        }
      }

      const nextSubtitle =
        !isManual && matchingRepo.language && existingProject.subtitle?.endsWith('ARCHITECTURE')
          ? `${matchingRepo.language.toUpperCase()} ARCHITECTURE`
          : existingProject.subtitle;

      return {
        ...existingProject,
        subtitle: nextSubtitle,
        description: nextDescription,
        detailedOverview: nextDetailedOverview,
        tags: nextTags,
        metrics: nextMetrics,
        stars: matchingRepo.stargazers_count,
        forks: matchingRepo.forks_count,
        updatedAt: matchingRepo.updated_at ? matchingRepo.updated_at.split('T')[0] : existingProject.updatedAt,
        language: nextLanguage,
        topics: nextTopics,
        repoName: matchingRepo.full_name,
        githubUrl: matchingRepo.html_url || existingProject.githubUrl,
        liveUrl: !isManual && matchingRepo.homepage ? matchingRepo.homepage : existingProject.liveUrl,
      };
    }

    // Unmatched projects (e.g. manual projects or non-matching repos) are strictly preserved!
    return existingProject;
  });

  return { updatedProjects, updatedCount };
}

/**
 * Reorders projects from `fromIndex` to `toIndex` and assigns sequential `order` indices.
 */
export function reorderProjectsList(projects: Project[], fromIndex: number, toIndex: number): Project[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= projects.length ||
    toIndex >= projects.length ||
    fromIndex === toIndex
  ) {
    return projects;
  }
  const copy = [...projects];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy.map((p, idx) => ({ ...p, order: idx }));
}

/**
 * Moves a project up or down by one slot and assigns sequential `order` indices.
 */
export function moveProjectById(projects: Project[], id: string, direction: 'up' | 'down'): Project[] {
  const index = projects.findIndex((p) => p.id === id);
  if (index === -1) return projects;
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  return reorderProjectsList(projects, index, targetIndex);
}

/**
 * Toggles the visibility (`selected`) of a single project by ID without touching or removing any other project.
 */
export function toggleProjectSelectedById(projects: Project[], id: string): {
  nextProjects: Project[];
  updatedProject: Project | null;
} {
  let updatedProject: Project | null = null;
  const nextProjects = projects.map((p) => {
    if (p.id === id) {
      updatedProject = { ...p, selected: p.selected === false };
      return updatedProject;
    }
    return p;
  });
  return { nextProjects, updatedProject };
}

/**
 * Sets visibility (`selected`) across all projects without dropping any entries.
 */
export function setAllProjectsSelected(projects: Project[], selected: boolean): Project[] {
  return projects.map((p) => ({ ...p, selected }));
}

/**
 * Merges incoming Firestore project snapshots with current local state while preserving display order
 * (honoring persisted `order` indices when present) and protecting in-flight local optimistic writes.
 */
export function mergeCloudProjectsPreservingOrder(
  currentProjects: Project[],
  cloudProjects: Project[],
  pendingUpserts: Map<string, Project> = new Map(),
  pendingDeletes: Set<string> = new Set()
): Project[] {
  const cloudById = new Map<string, Project>();
  for (const proj of cloudProjects) {
    if (!pendingDeletes.has(proj.id)) {
      cloudById.set(proj.id, proj);
    }
  }

  for (const [id, pendingProj] of pendingUpserts.entries()) {
    if (!pendingDeletes.has(id)) {
      cloudById.set(id, pendingProj);
    }
  }

  const ordered: Project[] = [];
  for (const existing of currentProjects) {
    const updated = cloudById.get(existing.id);
    if (updated) {
      ordered.push(updated);
      cloudById.delete(existing.id);
    }
  }

  const newlyDiscovered = Array.from(cloudById.values()).sort((a, b) =>
    (b.updatedAt || '').localeCompare(a.updatedAt || '')
  );

  const combined = [...newlyDiscovered, ...ordered];
  const hasExplicitOrder = combined.some((p) => typeof p.order === 'number');
  if (!hasExplicitOrder) {
    return combined;
  }

  // Sort stably: ordered projects come in ascending `order`, preserving relative order when `order` is unset/equal
  return combined
    .map((p, idx) => ({ p, idx }))
    .sort((a, b) => {
      const ao = typeof a.p.order === 'number' ? a.p.order : Number.MAX_SAFE_INTEGER;
      const bo = typeof b.p.order === 'number' ? b.p.order : Number.MAX_SAFE_INTEGER;
      if (ao !== bo) return ao - bo;
      return a.idx - b.idx;
    })
    .map((entry) => entry.p);
}

