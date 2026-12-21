import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  Project,
  Subscriber,
  NewsletterCampaign,
  SystemConfig,
  ScreenMode,
  TopicInterest,
  ContactMessage,
  ContactStatus
} from '../types';
import {
  INITIAL_PROJECTS,
  INITIAL_SUBSCRIBERS,
  INITIAL_CAMPAIGNS,
  INITIAL_SYSTEM_CONFIG,
  INITIAL_CONTACTS
} from './seedData';
import {
  listenToProjects,
  listenToSubscribers,
  listenToContacts,
  syncProjectToCloud,
  syncProjectsBatchToCloud,
  deleteProjectFromCloud,
  syncSubscriberToCloud,
  deleteSubscriberFromCloud,
  syncContactToCloud,
  deleteContactFromCloud,
  sanitizeId
} from '../lib/firestoreService';
import { isFirebaseConfigured } from '../lib/firebase';
import {
  toggleProjectSelectedById,
  setAllProjectsSelected,
  mergeCloudProjectsPreservingOrder,
  reorderProjectsList,
  moveProjectById
} from '../utils/projects';

interface AppContextType {
  screen: ScreenMode;
  setScreen: (screen: ScreenMode) => void;
  projects: Project[];
  subscribers: Subscriber[];
  campaigns: NewsletterCampaign[];
  contacts: ContactMessage[];
  config: SystemConfig;

  // Database status
  dbStatus: 'connected' | 'syncing' | 'offline';
  lastSyncedAt: string;
  isCloudConnected: boolean;

  // Project actions
  setProjects: React.Dispatch<React.SetStateAction<Project[]>>;
  addProject: (project: Omit<Project, 'id' | 'updatedAt'>) => void;
  addPreparedProject: (project: Project) => void;
  addPreparedProjectsBatch: (newProjects: Project[]) => void;
  syncProjectsBatch: (updatedProjects: Project[]) => void;
  updateProject: (id: string, updates: Partial<Project>) => void;
  deleteProject: (id: string) => void;
  toggleFeatured: (id: string) => void;
  toggleProjectSelection: (id: string) => void;
  selectAllProjects: (selected: boolean) => void;
  moveProject: (id: string, direction: 'up' | 'down') => void;
  reorderProjects: (fromIndex: number, toIndex: number) => void;

  // Newsletter actions
  subscribe: (name: string, email: string, topic: TopicInterest) => { success: boolean; message: string };
  addSubscriber: (subscriber: { name: string; email: string; topic: TopicInterest; status?: 'ACTIVE' | 'UNSUBSCRIBED' }) => { success: boolean; message: string };
  updateSubscriberStatus: (id: string, status: 'ACTIVE' | 'UNSUBSCRIBED') => void;
  deleteSubscriber: (id: string) => void;
  sendCampaign: (data: { subject: string; previewText: string; content: string; targetTopic: TopicInterest | 'All' }) => void;
  deleteCampaign: (id: string) => void;

  // Contact actions
  addContact: (data: { name: string; email: string; message: string; notes?: string }) => { id: string; success: boolean; message: string };
  updateContactStatus: (id: string, status: ContactStatus, notes?: string) => void;
  deleteContact: (id: string) => void;

  // Config
  updateConfig: (updates: Partial<SystemConfig>) => void;
  resetToDefaults: () => void;

  // Modals & 3D view states
  isAdminOpen: boolean;
  setIsAdminOpen: (open: boolean) => void;
  selectedProject: Project | null;
  setSelectedProject: (p: Project | null) => void;
  isContactOpen: boolean;
  setIsContactOpen: (open: boolean) => void;
  isTelemetryOpen: boolean;
  setIsTelemetryOpen: (open: boolean) => void;
  is3DFullscreen: boolean;
  setIs3DFullscreen: (full: boolean) => void;

  // Theme state (default dark)
  theme: 'dark' | 'light';
  setTheme: (theme: 'dark' | 'light') => void;
  toggleTheme: () => void;
}

const AppContext = createContext<AppContextType | null>(null);

const STORAGE_KEYS = {
  PROJECTS: 'kinetic_projects_v7',
  SUBSCRIBERS: 'kinetic_subscribers_v5',
  CAMPAIGNS: 'kinetic_campaigns_v5',
  CONTACTS: 'kinetic_contacts_v2',
  CONFIG: 'kinetic_config_v6',
  THEME: 'kinetic_theme_v1'
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [screen, setScreen] = useState<ScreenMode>('portfolio');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.THEME);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const toggleTheme = () => setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));

  const [dbStatus, setDbStatus] = useState<'connected' | 'syncing' | 'offline'>(
    isFirebaseConfigured ? 'syncing' : 'offline'
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string>(new Date().toLocaleTimeString());

  const [projects, setProjects] = useState<Project[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.PROJECTS);
      return saved ? JSON.parse(saved) : INITIAL_PROJECTS;
    } catch {
      return INITIAL_PROJECTS;
    }
  });

  const [subscribers, setSubscribers] = useState<Subscriber[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SUBSCRIBERS);
      return saved ? JSON.parse(saved) : INITIAL_SUBSCRIBERS;
    } catch {
      return INITIAL_SUBSCRIBERS;
    }
  });

  const [campaigns, setCampaigns] = useState<NewsletterCampaign[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CAMPAIGNS);
      return saved ? JSON.parse(saved) : INITIAL_CAMPAIGNS;
    } catch {
      return INITIAL_CAMPAIGNS;
    }
  });

  const [contacts, setContacts] = useState<ContactMessage[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CONTACTS);
      return saved ? JSON.parse(saved) : INITIAL_CONTACTS;
    } catch {
      return INITIAL_CONTACTS;
    }
  });

  const [config, setConfig] = useState<SystemConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CONFIG);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...INITIAL_SYSTEM_CONFIG,
          ...parsed,
          ownerName: parsed.ownerName === 'NEHAL PATEL' || !parsed.ownerName ? 'Jeet Patel' : parsed.ownerName,
          titleRoles:
            parsed.ownerName === 'NEHAL PATEL' || !parsed.titleRoles
              ? INITIAL_SYSTEM_CONFIG.titleRoles
              : parsed.titleRoles,
          githubUrl:
            parsed.githubUrl && parsed.githubUrl !== 'https://github.com'
              ? parsed.githubUrl
              : INITIAL_SYSTEM_CONFIG.githubUrl,
          linkedinUrl:
            parsed.linkedinUrl && parsed.linkedinUrl !== 'https://linkedin.com'
              ? parsed.linkedinUrl
              : INITIAL_SYSTEM_CONFIG.linkedinUrl,
          instagramUrl: parsed.instagramUrl || INITIAL_SYSTEM_CONFIG.instagramUrl,
          email: parsed.email || INITIAL_SYSTEM_CONFIG.email,
        };
      }
      return INITIAL_SYSTEM_CONFIG;
    } catch {
      return INITIAL_SYSTEM_CONFIG;
    }
  });

  // Live refs so mutations never perform async side effects inside React state updaters
  const projectsRef = useRef<Project[]>(projects);
  projectsRef.current = projects;

  const subscribersRef = useRef<Subscriber[]>(subscribers);
  subscribersRef.current = subscribers;

  const contactsRef = useRef<ContactMessage[]>(contacts);
  contactsRef.current = contacts;

  // Track in-flight local optimistic writes so out-of-band cloud snapshots never wipe them
  const pendingProjectUpsertsRef = useRef<Map<string, Project>>(new Map());
  const pendingProjectDeletesRef = useRef<Set<string>>(new Set());

  // Modals
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [isTelemetryOpen, setIsTelemetryOpen] = useState(false);
  const [is3DFullscreen, setIs3DFullscreen] = useState(false);

  // ==========================================
  // REAL-TIME FIRESTORE CENTRALIZED DB LISTENERS
  // ==========================================
  useEffect(() => {
    if (!isFirebaseConfigured) {
      setDbStatus('offline');
      return;
    }

    setDbStatus('syncing');

    const unsubscribeProjects = listenToProjects(
      cloudProjects => {
        const merged = mergeCloudProjectsPreservingOrder(
          projectsRef.current,
          cloudProjects,
          pendingProjectUpsertsRef.current,
          pendingProjectDeletesRef.current
        );
        projectsRef.current = merged;
        setProjects(merged);
        setDbStatus('connected');
        setLastSyncedAt(new Date().toLocaleTimeString());
      },
      () => setDbStatus('offline')
    );

    const unsubscribeSubscribers = listenToSubscribers(
      cloudSubscribers => {
        if (cloudSubscribers.length > 0) {
          subscribersRef.current = cloudSubscribers;
          setSubscribers(cloudSubscribers);
          setDbStatus('connected');
          setLastSyncedAt(new Date().toLocaleTimeString());
        }
      },
      () => setDbStatus('offline')
    );

    const unsubscribeContacts = listenToContacts(
      cloudContacts => {
        if (cloudContacts.length > 0) {
          contactsRef.current = cloudContacts;
          setContacts(cloudContacts);
          setDbStatus('connected');
          setLastSyncedAt(new Date().toLocaleTimeString());
        }
      },
      () => setDbStatus('offline')
    );

    return () => {
      unsubscribeProjects();
      unsubscribeSubscribers();
      unsubscribeContacts();
    };
  }, []);

  // Sync to local storage for instant offline cache and resilience
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
    } catch (e) {
      console.warn('Storage failed', e);
    }
  }, [projects]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SUBSCRIBERS, JSON.stringify(subscribers));
    } catch (e) {
      console.warn('Storage failed', e);
    }
  }, [subscribers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CAMPAIGNS, JSON.stringify(campaigns));
    } catch (e) {
      console.warn('Storage failed', e);
    }
  }, [campaigns]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CONTACTS, JSON.stringify(contacts));
    } catch (e) {
      console.warn('Storage failed', e);
    }
  }, [contacts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(config));
    } catch (e) {
      console.warn('Storage failed', e);
    }
  }, [config]);

  const themeTransitionTimerRef = useRef<number | null>(null);
  const didMountThemeRef = useRef(false);

  // Sync theme class on <html>, localStorage, and theme-color meta with scoped smooth crossfade
  useEffect(() => {
    const isDark = theme === 'dark';
    const root = document.documentElement;

    if (didMountThemeRef.current) {
      root.classList.add('theme-transitioning');
      if (themeTransitionTimerRef.current !== null) {
        window.clearTimeout(themeTransitionTimerRef.current);
      }
      // Force style commit before toggling class so every surface animates synchronously
      void root.offsetHeight;
      themeTransitionTimerRef.current = window.setTimeout(() => {
        root.classList.remove('theme-transitioning');
        themeTransitionTimerRef.current = null;
      }, 720);
    } else {
      didMountThemeRef.current = true;
    }

    root.classList.toggle('dark', isDark);
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) {
      meta.content = isDark ? '#121414' : '#F9FBE5';
    }
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, theme);
    } catch (e) {
      console.warn('Theme storage failed', e);
    }
  }, [theme]);

  useEffect(() => {
    return () => {
      if (themeTransitionTimerRef.current !== null) {
        window.clearTimeout(themeTransitionTimerRef.current);
      }
      document.documentElement.classList.remove('theme-transitioning');
    };
  }, []);

  // Helper to track pending project upserts and flush cleanly to Firestore
  const persistSingleProject = (project: Project) => {
    if (!isFirebaseConfigured) return;
    pendingProjectDeletesRef.current.delete(project.id);
    pendingProjectUpsertsRef.current.set(project.id, project);
    syncProjectToCloud(project)
      .then(() => {
        if (pendingProjectUpsertsRef.current.get(project.id) === project) {
          pendingProjectUpsertsRef.current.delete(project.id);
        }
        setLastSyncedAt(new Date().toLocaleTimeString());
      })
      .catch(() => {
        setDbStatus('offline');
      });
  };

  const persistBatchProjects = (batchProjects: Project[]) => {
    if (!isFirebaseConfigured || batchProjects.length === 0) return;
    batchProjects.forEach(p => {
      pendingProjectDeletesRef.current.delete(p.id);
      pendingProjectUpsertsRef.current.set(p.id, p);
    });
    syncProjectsBatchToCloud(batchProjects)
      .then(() => {
        batchProjects.forEach(p => {
          if (pendingProjectUpsertsRef.current.get(p.id) === p) {
            pendingProjectUpsertsRef.current.delete(p.id);
          }
        });
        setLastSyncedAt(new Date().toLocaleTimeString());
      })
      .catch(() => {
        setDbStatus('offline');
      });
  };

  // Project CRUD & Selection
  const toggleProjectSelection = (id: string) => {
    const { nextProjects, updatedProject } = toggleProjectSelectedById(projectsRef.current, id);
    if (!updatedProject) return;
    projectsRef.current = nextProjects;
    setProjects(nextProjects);
    persistSingleProject(updatedProject);
  };

  const selectAllProjects = (selected: boolean) => {
    const nextProjects = setAllProjectsSelected(projectsRef.current, selected);
    projectsRef.current = nextProjects;
    setProjects(nextProjects);
    persistBatchProjects(nextProjects);
  };

  const moveProject = (id: string, direction: 'up' | 'down') => {
    const nextProjects = moveProjectById(projectsRef.current, id, direction);
    if (nextProjects === projectsRef.current) return;
    projectsRef.current = nextProjects;
    setProjects(nextProjects);
    persistBatchProjects(nextProjects);
  };

  const reorderProjects = (fromIndex: number, toIndex: number) => {
    const nextProjects = reorderProjectsList(projectsRef.current, fromIndex, toIndex);
    if (nextProjects === projectsRef.current) return;
    projectsRef.current = nextProjects;
    setProjects(nextProjects);
    persistBatchProjects(nextProjects);
  };

  // Helper to ensure order indices stay sequential when new projects are prepended
  const prependWithOrder = (items: Project[], existing: Project[]): { nextProjects: Project[]; reorderedAll: boolean } => {
    const combined = [...items, ...existing];
    const hasCustomOrder = existing.some(p => typeof p.order === 'number');
    if (hasCustomOrder) {
      return {
        nextProjects: combined.map((p, idx) => ({ ...p, order: idx })),
        reorderedAll: true
      };
    }
    return { nextProjects: combined, reorderedAll: false };
  };

  // Project CRUD
  const addProject = (projectData: Omit<Project, 'id' | 'updatedAt'>) => {
    const newProject: Project = {
      ...projectData,
      id: sanitizeId(`proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
      updatedAt: new Date().toISOString().split('T')[0],
      source: projectData.source || 'manual'
    };
    const { nextProjects, reorderedAll } = prependWithOrder([newProject], projectsRef.current);
    projectsRef.current = nextProjects;
    setProjects(nextProjects);
    if (reorderedAll) {
      persistBatchProjects(nextProjects);
    } else {
      persistSingleProject(newProject);
    }
  };

  const addPreparedProject = (project: Project) => {
    const normalized: Project = { ...project, id: sanitizeId(project.id) };
    const { nextProjects, reorderedAll } = prependWithOrder([normalized], projectsRef.current);
    projectsRef.current = nextProjects;
    setProjects(nextProjects);
    if (reorderedAll) {
      persistBatchProjects(nextProjects);
    } else {
      persistSingleProject(normalized);
    }
  };

  const addPreparedProjectsBatch = (newProjects: Project[]) => {
    if (newProjects.length === 0) return;
    const normalized = newProjects.map(p => ({ ...p, id: sanitizeId(p.id) }));
    const { nextProjects, reorderedAll } = prependWithOrder(normalized, projectsRef.current);
    projectsRef.current = nextProjects;
    setProjects(nextProjects);
    persistBatchProjects(reorderedAll ? nextProjects : normalized);
  };

  const syncProjectsBatch = (updatedProjects: Project[]) => {
    projectsRef.current = updatedProjects;
    setProjects(updatedProjects);
    persistBatchProjects(updatedProjects);
  };

  const updateProject = (id: string, updates: Partial<Project>) => {
    let updatedItem: Project | null = null;
    const nextProjects = projectsRef.current.map(p => {
      if (p.id === id) {
        updatedItem = { ...p, ...updates, updatedAt: new Date().toISOString().split('T')[0] };
        return updatedItem;
      }
      return p;
    });
    if (!updatedItem) return;
    projectsRef.current = nextProjects;
    setProjects(nextProjects);
    persistSingleProject(updatedItem);
    if (selectedProject?.id === id) {
      setSelectedProject(prev => (prev ? { ...prev, ...updates } : null));
    }
  };

  const deleteProject = (id: string) => {
    const nextProjects = projectsRef.current.filter(p => p.id !== id);
    projectsRef.current = nextProjects;
    setProjects(nextProjects);
    pendingProjectUpsertsRef.current.delete(id);
    pendingProjectDeletesRef.current.add(id);
    if (isFirebaseConfigured) {
      deleteProjectFromCloud(id)
        .then(() => {
          pendingProjectDeletesRef.current.delete(id);
        })
        .catch(() => setDbStatus('offline'));
    }
    if (selectedProject?.id === id) {
      setSelectedProject(null);
    }
  };

  const toggleFeatured = (id: string) => {
    let updatedItem: Project | null = null;
    const nextProjects = projectsRef.current.map(p => {
      if (p.id === id) {
        updatedItem = { ...p, featured: !p.featured };
        return updatedItem;
      }
      return p;
    });
    if (!updatedItem) return;
    projectsRef.current = nextProjects;
    setProjects(nextProjects);
    persistSingleProject(updatedItem);
  };

  // Newsletter
  const subscribe = (name: string, email: string, topic: TopicInterest) => {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      return { success: false, message: 'ERR_INVALID_DISPATCH_ADDRESS: Valid email required' };
    }
    const exists = subscribersRef.current.some(s => s.email.toLowerCase() === trimmedEmail && s.status === 'ACTIVE');
    if (exists) {
      return { success: false, message: 'DISPATCH_PROTOCOL: Node already registered in telemetry roster' };
    }

    const newSub: Subscriber = {
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: name.trim() || 'Anonymous Engineer',
      email: trimmedEmail,
      topic,
      status: 'ACTIVE',
      subscribedAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };

    const next = [newSub, ...subscribersRef.current];
    subscribersRef.current = next;
    setSubscribers(next);
    if (isFirebaseConfigured) {
      syncSubscriberToCloud(newSub).catch(() => setDbStatus('offline'));
    }
    return { success: true, message: 'NODE_INITIALIZED: Connected to Kinetic Dispatch protocol' };
  };

  const addSubscriber = (data: { name: string; email: string; topic: TopicInterest; status?: 'ACTIVE' | 'UNSUBSCRIBED' }) => {
    const trimmedEmail = data.email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      return { success: false, message: 'Valid email required' };
    }
    const exists = subscribersRef.current.some(s => s.email.toLowerCase() === trimmedEmail);
    if (exists) {
      return { success: false, message: 'Subscriber with this email address already exists' };
    }

    const newSub: Subscriber = {
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: data.name.trim() || 'Anonymous Engineer',
      email: trimmedEmail,
      topic: data.topic,
      status: data.status || 'ACTIVE',
      subscribedAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };

    const next = [newSub, ...subscribersRef.current];
    subscribersRef.current = next;
    setSubscribers(next);
    if (isFirebaseConfigured) {
      syncSubscriberToCloud(newSub).catch(() => setDbStatus('offline'));
    }
    return { success: true, message: 'Subscriber added successfully' };
  };

  const updateSubscriberStatus = (id: string, status: 'ACTIVE' | 'UNSUBSCRIBED') => {
    let updatedItem: Subscriber | null = null;
    const next = subscribersRef.current.map(s => {
      if (s.id === id) {
        updatedItem = { ...s, status };
        return updatedItem;
      }
      return s;
    });
    if (!updatedItem) return;
    subscribersRef.current = next;
    setSubscribers(next);
    if (isFirebaseConfigured) {
      syncSubscriberToCloud(updatedItem).catch(() => setDbStatus('offline'));
    }
  };

  const deleteSubscriber = (id: string) => {
    const next = subscribersRef.current.filter(s => s.id !== id);
    subscribersRef.current = next;
    setSubscribers(next);
    if (isFirebaseConfigured) {
      deleteSubscriberFromCloud(id).catch(() => setDbStatus('offline'));
    }
  };

  // Contact actions
  const addContact = (data: { name: string; email: string; message: string; notes?: string }) => {
    const trimmedEmail = data.email.trim().toLowerCase();
    const trimmedName = data.name.trim();
    const trimmedMessage = data.message.trim();

    if (!trimmedEmail || !trimmedEmail.includes('@') || !trimmedMessage) {
      return { id: '', success: false, message: 'Valid email and message required' };
    }

    const newContact: ContactMessage = {
      id: `cnt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: trimmedName || 'Anonymous Inquirer',
      email: trimmedEmail,
      message: trimmedMessage,
      submittedAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
      status: 'UNREAD',
      notes: data.notes || ''
    };

    const next = [newContact, ...contactsRef.current];
    contactsRef.current = next;
    setContacts(next);
    if (isFirebaseConfigured) {
      syncContactToCloud(newContact).catch(() => setDbStatus('offline'));
    }
    return { id: newContact.id, success: true, message: 'Inquiry received and logged to database.' };
  };

  const updateContactStatus = (id: string, status: ContactStatus, notes?: string) => {
    let updatedItem: ContactMessage | null = null;
    const next = contactsRef.current.map(c => {
      if (c.id === id) {
        updatedItem = { ...c, status, notes: notes !== undefined ? notes : c.notes };
        return updatedItem;
      }
      return c;
    });
    if (!updatedItem) return;
    contactsRef.current = next;
    setContacts(next);
    if (isFirebaseConfigured) {
      syncContactToCloud(updatedItem).catch(() => setDbStatus('offline'));
    }
  };

  const deleteContact = (id: string) => {
    const next = contactsRef.current.filter(c => c.id !== id);
    contactsRef.current = next;
    setContacts(next);
    if (isFirebaseConfigured) {
      deleteContactFromCloud(id).catch(() => setDbStatus('offline'));
    }
  };

  const sendCampaign = (data: { subject: string; previewText: string; content: string; targetTopic: TopicInterest | 'All' }) => {
    const targetCount = data.targetTopic === 'All'
      ? subscribersRef.current.filter(s => s.status === 'ACTIVE').length
      : subscribersRef.current.filter(s => s.status === 'ACTIVE' && s.topic === data.targetTopic).length;

    const newCampaign: NewsletterCampaign = {
      id: `camp-${Date.now()}`,
      subject: data.subject,
      previewText: data.previewText,
      content: data.content,
      targetTopic: data.targetTopic,
      recipientCount: Math.max(targetCount, 1),
      openRate: '0.0%',
      clickRate: '0.0%',
      status: 'SENT',
      sentAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };

    setCampaigns(prev => [newCampaign, ...prev]);
  };

  const deleteCampaign = (id: string) => {
    setCampaigns(prev => prev.filter(c => c.id !== id));
  };

  // Config
  const updateConfig = (updates: Partial<SystemConfig>) => {
    setConfig(prev => ({ ...prev, ...updates }));
  };

  const resetToDefaults = () => {
    projectsRef.current = INITIAL_PROJECTS;
    setProjects(INITIAL_PROJECTS);
    subscribersRef.current = INITIAL_SUBSCRIBERS;
    setSubscribers(INITIAL_SUBSCRIBERS);
    setCampaigns(INITIAL_CAMPAIGNS);
    contactsRef.current = INITIAL_CONTACTS;
    setContacts(INITIAL_CONTACTS);
    setConfig(INITIAL_SYSTEM_CONFIG);
    localStorage.removeItem(STORAGE_KEYS.PROJECTS);
    localStorage.removeItem(STORAGE_KEYS.SUBSCRIBERS);
    localStorage.removeItem(STORAGE_KEYS.CAMPAIGNS);
    localStorage.removeItem(STORAGE_KEYS.CONTACTS);
    localStorage.removeItem(STORAGE_KEYS.CONFIG);
  };

  return (
    <AppContext.Provider
      value={{
        screen,
        setScreen,
        projects,
        setProjects,
        subscribers,
        campaigns,
        contacts,
        config,
        dbStatus,
        lastSyncedAt,
        isCloudConnected: isFirebaseConfigured,
        addProject,
        addPreparedProject,
        addPreparedProjectsBatch,
        syncProjectsBatch,
        updateProject,
        deleteProject,
        toggleFeatured,
        toggleProjectSelection,
        selectAllProjects,
        moveProject,
        reorderProjects,
        subscribe,
        addSubscriber,
        updateSubscriberStatus,
        deleteSubscriber,
        sendCampaign,
        deleteCampaign,
        addContact,
        updateContactStatus,
        deleteContact,
        updateConfig,
        resetToDefaults,
        isAdminOpen,
        setIsAdminOpen,
        selectedProject,
        setSelectedProject,
        isContactOpen,
        setIsContactOpen,
        isTelemetryOpen,
        setIsTelemetryOpen,
        is3DFullscreen,
        setIs3DFullscreen,
        theme,
        setTheme,
        toggleTheme
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
