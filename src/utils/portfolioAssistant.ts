import { Project, SystemConfig } from '../types';

export interface AssistantAction {
  label: string;
  type: 'scroll' | 'contact' | 'link';
  targetId?: 'section-work' | 'section-domains' | 'section-newsletter';
  url?: string;
}

export interface ConversationContext {
  lastProjectId?: string;
  lastTopic?: 'projects' | 'stack' | 'about' | 'contact' | 'domains' | '3d' | 'fides';
}

export interface LocalAssistantReply {
  text: string;
  actions?: AssistantAction[];
  followUps?: string[];
  contextUpdate?: ConversationContext;
}

const DOMAIN_KNOWLEDGE = [
  {
    id: 'ai',
    keywords: ['ai', 'ml', 'artificial', 'intelligence', 'machine', 'learning', 'neural', 'pytorch', 'onnx', 'transformer', 'rag', 'agent', 'inference', 'cuda', 'llm'],
    title: 'Artificial Intelligence & Machine Learning',
    summary: 'Deep neural networks, quantized INT8 edge inference, RAG pipelines, and agentic systems.',
    categoryMatch: 'AI / ML',
  },
  {
    id: 'security',
    keywords: ['security', 'cyber', 'cybersecurity', 'recon', 'osint', 'dns', 'pentest', 'vulnerability', 'threat', 'forensics', 'zero-trust', 'subsurf', 'hack'],
    title: 'Cybersecurity & Threat Defense',
    summary: 'Offensive security auditing, asynchronous OSINT & DNS reconnaissance, packet forensics, and zero-trust boundaries.',
    categoryMatch: 'Cybersecurity',
  },
  {
    id: 'systems',
    keywords: ['software', 'fullstack', 'full-stack', 'web', 'frontend', 'backend', 'react', 'typescript', 'node', 'distributed', 'microservices', '3d', 'three', 'webgl', 'c++', 'spatial', 'eventsetu', 'spherewalk'],
    title: 'Software Development & Distributed Systems',
    summary: 'Full-stack TypeScript/React/Node.js apps, real-time WebSockets, 3D WebGL/Three.js interfaces, and C++ spatial simulations.',
    categoryMatch: 'Fullstack',
  },
  {
    id: 'cloud',
    keywords: ['cloud', 'devops', 'infra', 'infrastructure', 'docker', 'kubernetes', 'pipeline', 'ffmpeg', 'media', 'cicd', 'gitops', 'telemetry', 'observability', 'medialoop'],
    title: 'Cloud Infrastructure & DevOps',
    summary: 'Automated media & GitOps pipelines, GPU worker orchestration, container clusters, and end-to-end observability.',
    categoryMatch: 'Infrastructure',
  },
];

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9+#./\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 99;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[b.length];
}

function fuzzyIncludes(haystack: string, token: string): boolean {
  if (token.length < 3) return haystack.includes(token);
  if (haystack.includes(token)) return true;
  const words = haystack.split(/[\s_/.-]+/).filter(Boolean);
  const maxDist = token.length >= 6 ? 2 : 1;
  return words.some((w) => w.length >= 3 && editDistance(w, token) <= maxDist);
}

function scoreProject(project: Project, tokens: string[], fullQuery: string): number {
  let score = 0;
  const title = project.title.toLowerCase();
  const repo = (project.repoName || '').toLowerCase();
  const subtitle = (project.subtitle || '').toLowerCase();
  const category = (project.category || '').toLowerCase();
  const language = (project.language || '').toLowerCase();
  const tags = (project.tags || []).map((t) => t.toLowerCase());
  const topics = (project.topics || []).map((t) => t.toLowerCase());
  const body = `${project.description} ${project.detailedOverview}`.toLowerCase();

  if (fullQuery.includes(title) || (repo && fullQuery.includes(repo))) {
    score += 18;
  }

  for (const token of tokens) {
    if (token.length < 2) continue;
    if (fuzzyIncludes(title, token) || (repo && fuzzyIncludes(repo, token))) score += 8;
    if (fuzzyIncludes(category, token)) score += 5;
    if (fuzzyIncludes(language, token)) score += 5;
    if (tags.some((t) => fuzzyIncludes(t, token))) score += 5;
    if (topics.some((t) => fuzzyIncludes(t, token))) score += 4;
    if (fuzzyIncludes(subtitle, token)) score += 4;
    if (body.includes(token)) score += 2;
  }

  return score;
}

function formatProjectSummary(project: Project): LocalAssistantReply {
  const metricBits = [
    project.metrics?.throughput ? `Throughput: ${project.metrics.throughput}` : '',
    project.metrics?.latency ? `Latency: ${project.metrics.latency}` : '',
    project.metrics?.uptime ? `Uptime: ${project.metrics.uptime}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const lines = [
    `${project.title} — ${project.category}${project.language ? ` (${project.language})` : ''}`,
    project.detailedOverview || project.description,
    metricBits ? `Metrics: ${metricBits}` : '',
    project.tags?.length ? `Stack: ${project.tags.slice(0, 6).join(', ')}` : '',
  ].filter(Boolean);

  const actions: AssistantAction[] = [];
  if (project.githubUrl) {
    actions.push({ label: 'Source Code', type: 'link', url: project.githubUrl });
  }
  if (project.liveUrl) {
    actions.push({ label: 'Live Demo', type: 'link', url: project.liveUrl });
  }
  actions.push({ label: 'Projects Section', type: 'scroll', targetId: 'section-work' });

  return {
    text: lines.join('\n'),
    actions,
    followUps: ['All projects', 'Tech stack?', 'Contact Jeet'],
    contextUpdate: {
      lastProjectId: project.id,
      lastTopic: 'projects',
    },
  };
}

export function generateLocalPortfolioReply(
  rawQuery: string,
  projects: Project[],
  config: SystemConfig,
  context: ConversationContext = {}
): LocalAssistantReply {
  const q = normalize(rawQuery);
  const activeProjects = projects.filter((p) => p.selected !== false);
  const owner = config.ownerName || 'Jeet Patel';
  const email = config.email || 'pateljeet1466@gmail.com';
  const github = config.githubUrl && config.githubUrl !== 'https://github.com' ? config.githubUrl : 'https://github.com/Jeet1466';
  const linkedin = config.linkedinUrl && config.linkedinUrl !== 'https://linkedin.com' ? config.linkedinUrl : 'https://linkedin.com/in/jeet1466';
  const instagram = config.instagramUrl || 'https://instagram.com/jeet__1466';

  if (!q) {
    return {
      text: `I'm Fides. Ask me about ${owner}'s projects, tech stack, experience, or how to get in touch.`,
      followUps: ['Projects?', 'Tech stack?', 'About Jeet?', 'Contact?'],
    };
  }

  // Identity / Fides self-info
  if (/^(who are you|what are you|fides|help|menu|what can you do)\b/.test(q) || /\bfides\b/.test(q)) {
    return {
      text: `I'm Fides, ${owner}'s instant portfolio guide. I can walk you through his ${activeProjects.length} projects, technical stack, engineering disciplines, 3D workspace, or contact links.`,
      followUps: ['Projects?', 'Tech stack?', 'About Jeet?', 'Contact?'],
      contextUpdate: { lastTopic: 'fides' },
    };
  }

  // Greetings
  if (/^(hi|hello|hey|yo|hola|namaste|sup|good morning|good afternoon|good evening|thanks|thank you)\b/.test(q) && q.split(' ').length <= 4) {
    const isThanks = /^(thanks|thank you)/.test(q);
    return {
      text: isThanks
        ? `Happy to help! Let me know if you want to explore any of ${owner}'s projects or open the contact form.`
        : `Hi! I'm Fides, ${owner}'s portfolio assistant. Ask me about his ${activeProjects.length} featured projects, tech stack, or contact details.`,
      actions: [
        { label: 'Explore Projects', type: 'scroll', targetId: 'section-work' },
        { label: 'Contact Jeet', type: 'contact' },
      ],
      followUps: ['Projects?', 'Tech stack?', 'About Jeet?', 'Contact?'],
    };
  }

  // Context-aware follow-up on the previously discussed project
  const lastProject = context.lastProjectId
    ? activeProjects.find((p) => p.id === context.lastProjectId)
    : undefined;

  if (
    lastProject &&
    /(^|\b)(that|this|it|more|details|metric|metrics|latency|throughput|uptime|source|repo|github|demo|live|link|url|architecture|how does it work)(\b|$)/.test(q) &&
    !activeProjects.some((p) => q.includes(p.title.toLowerCase()))
  ) {
    if (/(github|source|repo|code)/.test(q)) {
      return {
        text: lastProject.githubUrl
          ? `${lastProject.title} source repository: ${lastProject.githubUrl}`
          : `${lastProject.title} doesn't have a public repository link listed yet.`,
        actions: lastProject.githubUrl
          ? [{ label: `Open ${lastProject.title} Repo`, type: 'link', url: lastProject.githubUrl }]
          : [{ label: 'GitHub Profile', type: 'link', url: github }],
        followUps: ['Live demo?', 'All projects', 'Tech stack?'],
        contextUpdate: { lastProjectId: lastProject.id, lastTopic: 'projects' },
      };
    }
    if (/(demo|live|deploy|website|url)/.test(q)) {
      return {
        text: lastProject.liveUrl
          ? `${lastProject.title} live deployment: ${lastProject.liveUrl}`
          : `${lastProject.title} is a local/CLI or research build without a live web URL—check its GitHub repository for setup details.`,
        actions: lastProject.liveUrl
          ? [{ label: 'Open Live Demo', type: 'link', url: lastProject.liveUrl }]
          : lastProject.githubUrl
          ? [{ label: 'Source Code', type: 'link', url: lastProject.githubUrl }]
          : undefined,
        followUps: ['Source code?', 'All projects', 'Contact Jeet'],
        contextUpdate: { lastProjectId: lastProject.id, lastTopic: 'projects' },
      };
    }
    return formatProjectSummary(lastProject);
  }

  // Hiring / Availability / Resume / Internship
  if (/(hire|hiring|intern|internship|job|freelance|available|availability|collaborat|resume|cv|work with)/.test(q)) {
    return {
      text: `${owner} (Integrated MScIT, Surat) is open to software engineering, full-stack, AI/ML, and cybersecurity internships, collaborations, and select projects.\nReach out directly at ${email} or send a message using the Contact form.`,
      actions: [
        { label: 'Open Contact Form', type: 'contact' },
        { label: 'LinkedIn', type: 'link', url: linkedin },
        { label: 'GitHub', type: 'link', url: github },
      ],
      followUps: ['Projects?', 'Tech stack?', 'About Jeet?'],
      contextUpdate: { lastTopic: 'contact' },
    };
  }

  // Contact / Social links
  if (/(contact|email|mail|reach|message|connect|linkedin|github|instagram|social|talk|call)/.test(q)) {
    return {
      text: [
        `You can reach ${owner} directly at ${email}.`,
        `• GitHub: ${github}`,
        `• LinkedIn: ${linkedin}`,
        `• Instagram: ${instagram}`,
      ].join('\n'),
      actions: [
        { label: 'Open Contact Form', type: 'contact' },
        { label: 'GitHub', type: 'link', url: github },
        { label: 'LinkedIn', type: 'link', url: linkedin },
      ],
      followUps: ['Projects?', 'Hiring / Internships?', 'About Jeet?'],
      contextUpdate: { lastTopic: 'contact' },
    };
  }

  // 3D Stage / Controls
  if (/(3d|room|chair|desk|battlestation|stage|orbit|rotate|zoom|controls)/.test(q) && !/(spherewalk|walk|simulation)/.test(q)) {
    return {
      text: `The landing hero is an interactive Three.js 3D Coder Room. Drag to orbit around the battlestation, scroll down to zoom smoothly into the monitor, or use the top-right fullscreen button to inspect the scene.`,
      followUps: ['Projects?', 'Tech stack?', 'About Jeet?'],
      contextUpdate: { lastTopic: '3d' },
    };
  }

  // Newsletter / Dispatch
  if (/(newsletter|dispatch|subscribe|updates|articles|writeup)/.test(q)) {
    return {
      text: `Kinetic Dispatch is ${owner}'s engineering newsletter covering AI & Architecture, Kinetic UX, and systems research. You can subscribe directly in the Dispatch section below.`,
      actions: [{ label: 'Go to Dispatch', type: 'scroll', targetId: 'section-newsletter' }],
      followUps: ['Projects?', 'Tech stack?', 'Contact?'],
    };
  }

  // About / Bio / Location / jeet / jeetpatel
  if (
    /(about|who is|who are|bio|background|education|mscit|student|surat|location|where|role|experience|jeetpatel|jeet patel|\bjeet\b)/.test(q) &&
    !/(project|built|made|app|work|stack|skill)/.test(q)
  ) {
    const roles = (config.titleRoles || []).join(' ');
    return {
      text: `${owner} (${roles}) is an Integrated MSc. IT developer in Surat, India, building Full-Stack web apps, AI/ML pipelines, interactive 3D interfaces, and Cybersecurity tools.\n${config.documentBio}`,
      actions: [
        { label: 'View Projects', type: 'scroll', targetId: 'section-work' },
        { label: 'Contact Jeet', type: 'contact' },
      ],
      followUps: ['Projects?', 'Tech stack?', 'Hiring / Internships?'],
      contextUpdate: { lastTopic: 'about' },
    };
  }

  // Tech Stack / Skills / Languages
  if (/(tech|stack|skill|language|framework|tool|what do you use|know|expertise|capabilit|discipline|what does he do)/.test(q)) {
    const languages = Array.from(
      new Set(activeProjects.map((p) => p.language).filter((l): l is string => Boolean(l)))
    );
    const topTags = Array.from(
      new Set(activeProjects.flatMap((p) => p.tags || []).slice(0, 12))
    );
    return {
      text: [
        `${owner}'s core stack covers Full-Stack, AI/ML, 3D Web, Systems, and Cybersecurity:`,
        languages.length > 0 ? `• Languages: ${languages.join(', ')}` : '',
        topTags.length > 0 ? `• Stack & Tools: ${topTags.slice(0, 8).join(', ')}` : '',
        `• Core Disciplines: AI & ML, Cybersecurity, Distributed Systems, and Cloud DevOps.`,
      ]
        .filter(Boolean)
        .join('\n'),
      actions: [
        { label: 'Engineering Disciplines', type: 'scroll', targetId: 'section-domains' },
        { label: 'View Projects', type: 'scroll', targetId: 'section-work' },
      ],
      followUps: ['AI / ML work?', 'Cybersecurity work?', 'All projects'],
      contextUpdate: { lastTopic: 'stack' },
    };
  }

  const stopWords = new Set([
    'show', 'me', 'the', 'what', 'which', 'are', 'is', 'any', 'have', 'built',
    'tell', 'about', 'all', 'his', 'your', 'with', 'for', 'and', 'project',
    'projects', 'work', 'does', 'he', 'do', 'you', 'can', 'find', 'list', 'give'
  ]);
  const tokens = q.split(' ').filter((t) => !stopWords.has(t));

  // Broad "All Projects" query
  if (/(project|projects|work|portfolio|built|showcase)/.test(q) && tokens.length === 0) {
    const top = activeProjects.slice(0, 5);
    const summary = top
      .map((p) => `• ${p.title} (${p.category}${p.language ? ` · ${p.language}` : ''}) — ${p.description}`)
      .join('\n');
    return {
      text: `${owner}'s featured projects (${activeProjects.length} total):\n${summary}`,
      actions: [{ label: 'Jump to Projects', type: 'scroll', targetId: 'section-work' }],
      followUps: top.slice(0, 3).map((p) => p.title),
      contextUpdate: { lastTopic: 'projects' },
    };
  }

  // Domain + Project matching
  const matchedDomain = DOMAIN_KNOWLEDGE.find((d) =>
    tokens.some((t) => d.keywords.some((kw) => fuzzyIncludes(kw, t)))
  );

  const expandedTokens = [...tokens];
  if (matchedDomain) {
    expandedTokens.push(...matchedDomain.keywords.slice(0, 5));
  }

  const ranked = activeProjects
    .map((p) => ({ project: p, score: scoreProject(p, expandedTokens, q) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  if (ranked.length > 0) {
    const topMatches = ranked.slice(0, 3).map((r) => r.project);
    if (topMatches.length === 1 || ranked[0].score >= 12) {
      return formatProjectSummary(topMatches[0]);
    }

    const header = matchedDomain
      ? `${matchedDomain.title}:\n${matchedDomain.summary}\n\nRelated projects:`
      : 'Matching projects:';
    const listText = topMatches
      .map((p) => `• ${p.title} (${p.category}${p.language ? ` · ${p.language}` : ''}) — ${p.description}`)
      .join('\n');

    return {
      text: `${header}\n${listText}`,
      actions: [
        { label: 'View Projects', type: 'scroll', targetId: 'section-work' },
        ...(topMatches[0].githubUrl ? [{ label: `${topMatches[0].title} Repo`, type: 'link' as const, url: topMatches[0].githubUrl }] : []),
      ],
      followUps: topMatches.map((p) => p.title),
      contextUpdate: { lastProjectId: topMatches[0].id, lastTopic: 'projects' },
    };
  }

  if (matchedDomain) {
    return {
      text: `${matchedDomain.title}:\n${matchedDomain.summary}`,
      actions: [
        { label: 'See Disciplines', type: 'scroll', targetId: 'section-domains' },
        { label: 'View Projects', type: 'scroll', targetId: 'section-work' },
      ],
      followUps: ['All projects', 'Tech stack?', 'Contact?'],
      contextUpdate: { lastTopic: 'domains' },
    };
  }

  // Helpful fallback
  return {
    text: `I'm Fides — I can help you explore ${owner}'s projects (${activeProjects.slice(0, 4).map((p) => p.title).join(', ')}), tech stack, experience, or contact details. Pick a topic below or ask about any project!`,
    actions: [
      { label: 'View Projects', type: 'scroll', targetId: 'section-work' },
      { label: 'Contact Jeet', type: 'contact' },
    ],
    followUps: ['Projects?', 'Tech stack?', 'About Jeet?', 'Contact?'],
  };
}
