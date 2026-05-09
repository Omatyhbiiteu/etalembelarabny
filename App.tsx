import React, { useState, useEffect, Suspense, useMemo, useCallback, useRef } from 'react';
import { Sidebar } from './components/Sidebar';
import { LoadingScreen } from './components/LoadingScreen';
import { AlertTriangle, Book, Bookmark, Brain, ChevronDown, ChevronRight, Clock, Coffee, Copy, CreditCard, Crosshair, Crown, Feather, FileText, Filter, Flame, Gift, GraduationCap, Headphones, Heart, History, Home, Image, LayoutDashboard, LayoutGrid, LayoutTemplate, LifeBuoy, Lightbulb, Lock, LogOut, Maximize2, Menu, MessageSquare, Minimize2, MonitorSmartphone, Moon, MoreHorizontal, MoreVertical, MousePointerClick, Music, Palette, Pause, PenTool, Play, Plus, RefreshCw, Repeat, RotateCcw, Save, Search, Settings, Share2, Shield, ShieldCheck, Shuffle, SkipBack, SkipForward, Star, StopCircle, Sun, Target, Thermometer, ThumbsDown, ThumbsUp, Timer, Trash, Trash2, TrendingUp, Trophy, Type, Unlock, Upload, Users, Video, Volume2, VolumeX, X, Zap } from 'lucide-react';
import { Logo } from './components/Logo';
import { Toast } from './components/Toast';
import { LoginView } from './components/LoginView';
import { LandingPage } from './components/LandingPage';
import { SignupView } from './components/SignupView';
import { ForgotPasswordView } from './components/ForgotPasswordView';
import { authService } from './services/authService';
import { speakText, detectLang, stopSpeaking } from './services/ttsService';
import { db } from './services/db';
import { Card, Stats, Folder, Story, Language, LanguageAvailability, Module, User, AppTheme, ThemeSchedule, CustomThemeConfig, Coupon, PromoBanner, BroadcastNotification, SupportTicket, MediaItem } from './types';
import { translations } from './utils/translations';
import { AppNotification } from './types';
import { AnimatePresence, motion, LazyMotion, domMax } from 'framer-motion';
// ThemeVisuals, OnboardingWizard, and InteractiveTour are lazy-loaded for performance.
import {
  INITIAL_FOLDERS_EN,
  INITIAL_FOLDERS_DE,
  INITIAL_CARDS_EN,
  INITIAL_CARDS_DE,
  INITIAL_STORIES_EN,
  INITIAL_STORIES_DE,
  INITIAL_CURRICULUM_EN,
  INITIAL_CURRICULUM_DE,
  INITIAL_TICKETS // Import mock tickets
} from './data/initialData';
import { useAppTheme } from './hooks/useAppTheme';
import { useAppData } from './hooks/useAppData';
import { useAppAuth } from './hooks/useAppAuth';

const ADMIN_URL = import.meta.env.VITE_ADMIN_URL || '/admin/';

// --- LAZY LOAD COMPONENTS ---
// const DashboardView = React.lazy(() => import('./components/DashboardView').then(m => ({ default: m.DashboardView })));

const StoriesView = React.lazy(() => import('./components/StoriesView').then(m => ({ default: m.StoriesView })));
const FoldersView = React.lazy(() => import('./components/FoldersView').then(m => ({ default: m.FoldersView })));
const GroupsView = React.lazy(() => import('./components/GroupsView').then(m => ({ default: m.GroupsView })));
const SettingsView = React.lazy(() => import('./components/SettingsView').then(m => ({ default: m.SettingsView })));
const ReviewSession = React.lazy(() => import('./components/ReviewSession').then(m => ({ default: m.ReviewSession })));

const LearningPathView = React.lazy(() => import('./components/LearningPathView').then(m => ({ default: m.LearningPathView })));
const DictionaryView = React.lazy(() => import('./components/DictionaryView').then(m => ({ default: m.DictionaryView })));
const AIAssistantView = React.lazy(() => import('./components/AIAssistantView').then(m => ({ default: m.AIAssistantView })));
const HomeView = React.lazy(() => import('./components/HomeView').then(m => ({ default: m.HomeView })));
const SentencesView = React.lazy(() => import('./components/sentences/SentencesView').then(m => ({ default: m.SentencesView })));
const CommunityView = React.lazy(() => import('./components/CommunityView').then(m => ({ default: m.CommunityView })));
const NotificationDrawer = React.lazy(() => import('./components/NotificationDrawer').then(m => ({ default: m.NotificationDrawer })));
// const SubscriptionView = React.lazy(() => import('./components/SubscriptionView').then(m => ({ default: m.SubscriptionView })));




const PromoPopupLazy = React.lazy(() => import('./components/PromoPopup').then(m => ({ default: m.PromoPopup })));
const ThemeVisuals = React.lazy(() => import('./components/ThemeVisuals').then(m => ({ default: m.ThemeVisuals })));
const OnboardingWizard = React.lazy(() => import('./components/OnboardingWizard').then(m => ({ default: m.OnboardingWizard })));
const InteractiveTour = React.lazy(() => import('./components/InteractiveTour').then(m => ({ default: m.InteractiveTour })));

const getDayStart = (timestamp: number) => {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
};

export default function App() {
  // --- GLOBAL STATE ---
  const [activeTab, setActiveTab] = useState('home');
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [settingsTargetSection, setSettingsTargetSection] = useState<'account' | 'notifications' | 'appearance' | 'support' | 'subscription'>('appearance');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationDrawerOpen, setNotificationDrawerOpen] = useState(false);
  const [sessionQueue, setSessionQueue] = useState<Card[] | null>(null);
  const [toast, setToast] = useState<{ message: string, visible: boolean, type?: 'success' | 'error' | 'info' }>({ message: '', visible: false });
  const [showInteractiveTour, setShowInteractiveTour] = useState(false);

  // Wrapper for toast to match hook signature
  const showToast = (message: string, type: 'success' | 'error' | 'info') => {
    setToast({ message, visible: true, type });
  };

  // Notification helper defined early for hook usage (will use temporary function or we refactor addNotification)
  // Actually addNotification depends on state. We need to define addNotification *inside* App or hook.
  // BUT useAppAuth needs addNotification.
  // Let's defer addNotification logic or keep it in App.

  // We can't define addNotification before useAppData because useAppData provides setNotifications.
  // But useAppAuth needs it.
  // Solution: pass a wrapper that calls the "real" addNotification later? 
  // OR: useAppData doesn't provide addNotification, it provides setNotifications.
  // We can define the addNotification function here using setNotifications from useAppData.
  // But useAppData is called AFTER we might want to call useAppAuth?
  // React Hooks order matters.
  // We can call useAppData first (if it doesn't depend on currentUser... oh it DOES).
  // useAppData(currentUser).
  // useAppAuth produces currentUser.
  // So useAppAuth MUST be first.
  // But useAppAuth needs addNotification.
  // addNotification needs setNotifications (from useAppData).
  // Cycle detected!
  // Breaking the cycle:
  // useAppAuth should NOT take addNotification as dependency? 
  // It handles LoginSuccess (toast only usually) and OnboardingComplete (notification).
  // Maybe we just return the "triggerOnboardingComplete" from useAppAuth and let App.tsx handle the notification side effect?
  // Let's adjust useAppAuth usage strategy.
  // We will pass a "ref" or use effect? No.
  // We can define `addNotification` inside App.tsx using the setters from useAppData (which depends on currentUser).
  // But useAppData depends on currentUser.
  // So: 
  // 1. Call useAppAuth (provides currentUser).
  // 2. Call useAppData (uses currentUser).
  // 3. Define addNotification (uses useAppData.setNotifications).
  // 4. Pass addNotification to useAppAuth? NO, hooks can't update props later.
  // Solution: Pass a stable function ref or Use a useEffect to wire them up?
  // OR: Don't put heavy logic in useAppAuth handlers. Return `shouldShowOnboardingNotification` state?
  // OR: Simply pass a stub to useAppAuth for now, or move the logic of "Onboarding Notification" out of the hook back to App.tsx?
  // Let's move `handleOnboardingComplete` logic partially back to App.tsx or keep it simple.

  // Better approach: useAppAuth provides `handleOnboardingComplete(cb)` where cb is the notification action.
  // Or just keep `handleOnboardingComplete` in App.tsx and only use the hook for STATE setters.

  // Let's modify the plan slightly within this replacement.
  // I will call useAppAuth with minimal deps.
  // The handleOnboardingComplete in useAppAuth will accept the notification function as an ARGUMENT when called?
  // No, the signature in Step 50 fixed it to props.
  // Since I effectively hardcoded the prop in Step 50... I have to pass it.
  // But I can't pass a function that doesn't exist yet.

  // WAIT. setNotifications is from useAppData.
  // useAppData needs ... currentUser.
  // useAppAuth needs ... addNotification (which needs setNotifications).

  // I'll define a mutable ref for addNotification and pass that?
  // const addNotificationRef = useRef<...>(null);
  // useAppAuth({ addNotification: (n) => addNotificationRef.current?.(n) })
  // ...
  // addNotificationRef.current = realAddNotification;

  // This is a standard pattern for cyclic deps in hooks.
  const addNotificationRef = useRef<((n: Omit<AppNotification, 'id' | 'time' | 'read'>) => void) | null>(null);

  const {
    currentUser, setCurrentUser,
    authView, setAuthView,
    showOnboarding, setShowOnboarding,
    handleLoginSuccess,
    handleOnboardingComplete: hookHandleOnboardingComplete,
    handleLogout: hookHandleLogout,
    updateCurrentUser
  } = useAppAuth({
    onLoginNavigate: () => setActiveTab('home'),
    onLogoutNavigate: () => {
      setMobileMenuOpen(false);
      setActiveTab('dashboard');
    },
    showToast,
    addNotification: (n) => addNotificationRef.current && addNotificationRef.current(n)
  });

  // --- DATA LOADING ---
  const [userName, setUserName] = useState(() => db.load('username', 'User'));
  const [userImage, setUserImage] = useState<string | null>(() => db.load('userimage', null));
  const [language, setLanguage] = useState<Language>(() => db.load('lang', 'ar'));
  const [langAvailability, setLangAvailability] = useState<LanguageAvailability>(() => db.load('langAvailability', { en: true, de: true }));

  useEffect(() => {
    if (currentUser) {
      if (currentUser.name && currentUser.name !== userName) setUserName(currentUser.name);
      if (currentUser.avatar !== undefined && currentUser.avatar !== userImage) setUserImage(currentUser.avatar);
    }
  }, [currentUser]);

  // --- CUSTOM HOOKS ---
  const {
    darkMode, setDarkMode, toggleTheme,
    primaryColor, setPrimaryColor,
    fontSize, setFontSize,
    animationsEnabled, setAnimationsEnabled,
    selectedTheme, setSelectedTheme,
    themeSchedules, setThemeSchedules,
    customThemeConfig, setCustomThemeConfig
  } = useAppTheme();

  const {
    learningLang,
    folders, setFolders,
    cards, setCards,
    stories, setStories,
    curriculum, setCurriculum,
    quizStats, setQuizStats,
    reviewLog, setReviewLog,
    completedStoryIds, setCompletedStoryIds,
    completedLessonIds, setCompletedLessonIds,
    notifications, setNotifications,
    dailyGoal, setDailyGoal,
    studyPlan, setStudyPlan,
    coupons, setCoupons,
    banners, setBanners,
    broadcasts, setBroadcasts,
    tickets, setTickets,
    mediaItems, setMediaItems,
    sentenceTopics, setSentenceTopics,
    inspirationalSlides, setInspirationalSlides
  } = useAppData(currentUser, setToast);

  // --- MARKETING STATE - Active Banner Management ---
  const [activeBanner, setActiveBanner] = useState<PromoBanner | null>(null);

  // Sync Broadcasts to User Notifications
  useEffect(() => {
    // Find broadcasts that user hasn't seen/received yet
    // In a real app we'd track 'lastReceivedBroadcastId' or similar
    // For now, we check if notification with same ID (or stored ID reference) exists

    if (!currentUser) return;

    const receivedBroadcastIds = JSON.parse(localStorage.getItem(`received_broadcasts_${currentUser.id}`) || '[]');
    const newBroadcasts = broadcasts.filter(b => {
      const alreadyReceived = receivedBroadcastIds.includes(b.id);
      if (alreadyReceived) return false;

      // Filter by Target Audience
      if (b.targetAudience === 'all') return true;

      // Mock "Active" check: randomly assigned for demo or simple logic
      // In real app, we check currentUser.lastActive or currentUser.status
      const isUserActive = true; // Assuming current user is active since they are logged in

      if (b.targetAudience === 'active' && isUserActive) return true;
      if (b.targetAudience === 'inactive' && !isUserActive) return true;

      return false;
    });

    if (newBroadcasts.length > 0) {
      const newNotifs: AppNotification[] = newBroadcasts.map(b => ({
        id: crypto.randomUUID(), // New ID for user instance
        type: b.type,
        title: b.title,
        message: b.message,
        icon: b.icon,
        time: 'الآن',
        read: false
      }));

      setNotifications(prev => [...newNotifs, ...prev]);

      // Mark as received
      localStorage.setItem(`received_broadcasts_${currentUser.id}`, JSON.stringify([...receivedBroadcastIds, ...newBroadcasts.map(b => b.id)]));

      // Toast for the latest one
      const latest = newBroadcasts[0];
      setToast({ message: `إشعار جديد: ${latest.title}`, visible: true, type: 'success' });
    }
  }, [broadcasts, currentUser]);

  // --- STUDY PLAN DAILY REMINDER ---
  useEffect(() => {
    if (!currentUser || !studyPlan) return;

    // Check if we already reminded them today
    const todayStr = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD format
    const lastReminderDate = localStorage.getItem(`study_plan_reminder_${currentUser.id}`);

    if (lastReminderDate !== todayStr) {
      // Small delay to not overwhelm on load
      const timeout = setTimeout(() => {
        const planNotif: AppNotification = {
          id: crypto.randomUUID(),
          type: 'milestone',
          title: 'تذكير بخطة الدراسة 📚',
          message: 'خطتك الدراسية الذكية بانتظارك! خصص وقتاً اليوم لتحقيق أهدافك.',
          icon: 'star',
          time: 'الآن',
          read: false
        };

        setNotifications(prev => {
          if (prev.some(n => n.title === planNotif.title && n.time === 'الآن')) return prev;
          return [planNotif, ...prev].slice(0, 50);
        });

        localStorage.setItem(`study_plan_reminder_${currentUser.id}`, todayStr);
        setToast({ message: planNotif.title, visible: true, type: 'info' });
      }, 3000); // 3-second delay after load

      return () => clearTimeout(timeout);
    }
  }, [studyPlan, currentUser, setNotifications]);

  // Check for active popup banner on load/auth
  useEffect(() => {
    // Only show if user is logged in (or maybe even if not?) - let's show for logged in for now
    if (currentUser && banners.length > 0) {
      const popup = banners.find(b => b.isActive && b.type === 'popup');
      if (popup) {
        // Check session storage to not annoy user every refresh
        const seen = sessionStorage.getItem(`seen_banner_${popup.id}`);
        if (!seen) {
          // Short delay for better UX
          const timer = setTimeout(() => setActiveBanner(popup), 2000);
          return () => clearTimeout(timer);
        }
      }
    }
  }, [banners, currentUser]);

  const closePromoPopup = () => {
    if (activeBanner) {
      sessionStorage.setItem(`seen_banner_${activeBanner.id}`, 'true');
      setActiveBanner(null);
    }
  };

  const addNotification = (notif: Omit<AppNotification, 'id' | 'time' | 'read'>) => {
    const newNotif: AppNotification = {
      ...notif,
      id: crypto.randomUUID(),
      time: 'الآن',
      read: false
    };
    const updated = [newNotif, ...notifications].slice(0, 50); // Keep last 50
    setNotifications(updated);
    // Also trigger toast for instant feedback
    setToast({ message: `${notif.title}: ${notif.message} `, visible: true, type: 'success' });
  };

  // Update the ref so useAppAuth can use it
  useEffect(() => {
    addNotificationRef.current = addNotification;
  }, [notifications, setNotifications]); // Dependencies for the closure

  // Helpers to bridge the hook and the UI
  const handleLogout = hookHandleLogout;
  const handleOnboardingComplete = (data: any) => {
    hookHandleOnboardingComplete(userName);
    // Show Interactive Tour after onboarding
    setShowInteractiveTour(true);
  };

  const handleTourComplete = () => {
    setShowInteractiveTour(false);
    // Mark tour as completed
    if (currentUser) {
      localStorage.setItem(`tour_complete_${currentUser.id}`, 'true');
    }
  };

  const handleTargetLanguageChange = (newLang: 'en' | 'de') => {
    updateCurrentUser({ targetLanguage: newLang });
  };

  // Persist shared data (User preferences that are technically not handled by hooks completely yet)
  useEffect(() => { db.save('lang', language); }, [language]);
  useEffect(() => { db.save('username', userName); }, [userName]);
  useEffect(() => { if (userImage) db.save('userimage', userImage); }, [userImage]);
  useEffect(() => { db.save('langAvailability', langAvailability); }, [langAvailability]);

  const dir = language === 'ar' ? 'rtl' : 'ltr';
  const t = translations[language];

  useEffect(() => {
    document.documentElement.dir = dir;
    document.documentElement.lang = language;
  }, [dir, language]);

  useEffect(() => {
    stopSpeaking();
    if (activeTab === 'admin_trigger') {
      setActiveTab('home'); // Redirect to home instead of dashboard
    }
  }, [activeTab]);

  // --- CONTENT LOADING LOGIC - Handled in useAppData ---

  // --- HANDLERS ---
  // toggleTheme is now from hook





  const handleAddFolder = useCallback((name: string, color: string, parentId?: string) => {
    const newFolder: Folder = { id: crypto.randomUUID(), name, color, createdAt: Date.now(), parentId };
    setFolders(prev => [...prev, newFolder]);
    
    // Background API Sync
    import('./services/apiClient').then(({ ContentAPI }) => {
      ContentAPI.createFolder(language, newFolder).catch(console.error);
    });
  }, [language]);

  const handleDeleteFolder = useCallback((id: string) => {
    const getFolderFamily = (parentId: string): string[] => {
      const children = folders.filter(f => f.parentId === parentId);
      let ids = children.map(c => c.id);
      children.forEach(c => {
        ids = [...ids, ...getFolderFamily(c.id)];
      });
      return ids;
    };

    const folderIdsToDelete = [id, ...getFolderFamily(id)];
    setFolders(prev => prev.filter(f => !folderIdsToDelete.includes(f.id)));
    setCards(prev => prev.filter(c => !folderIdsToDelete.includes(c.folderId)));
    setToast({ message: 'تم حذف المجلد بنجاح', visible: true, type: 'success' });

    // Background API Sync
    import('./services/apiClient').then(({ ContentAPI }) => {
      ContentAPI.deleteFolder(language, id).catch(console.error);
      if (folderIdsToDelete.length > 1) {
          // Ideally we would have a bulk delete folders, but for now we just delete the root one,
          // and maybe rely on cascade or let it be orphaned if the backend handles it.
          // Or delete them in a loop:
          folderIdsToDelete.filter(fId => fId !== id).forEach(fId => {
              ContentAPI.deleteFolder(language, fId).catch(console.error);
          });
      }
    });
  }, [folders, language]);

  const handleEditFolder = useCallback((id: string, updates: Partial<Folder>) => {
    setFolders(prev => prev.map(f => f.id === id ? { ...f, ...updates } : f));
    setToast({ message: 'تم تعديل المجلد بنجاح ✨', visible: true, type: 'success' });

    import('./services/apiClient').then(({ ContentAPI }) => {
      ContentAPI.updateFolder(language, id, updates).catch(console.error);
    });
  }, [language]);

  const handleAddCard = useCallback((card: Partial<Card>) => {
    // 🛡️ التحقق من أن المجلد ليس من مجلدات النظام قبل الإضافة
    const targetFolder = folders.find(f => f.id === card.folderId);
    if (targetFolder?.isSystem) {
      setToast({ message: 'عذراً، لا يمكن إضافة كروت لمجلدات النظام 🛡️', visible: true, type: 'error' });
      return;
    }

    const newCard: Card = {
      ...card,
      id: crypto.randomUUID(), createdAt: Date.now(), nextReview: Date.now(), interval: 0, reviews: 0, easeFactor: 2.5, status: 'new',
    } as Card;
    setCards(prev => [...prev, newCard]);
    addNotification({
      type: 'system',
      title: 'بطاقة جديدة 📚',
      message: `تم إضافة "${card.frontText}" بنجاح إلى مجلدك.`,
      icon: 'book'
    });
    setToast({ message: 'تمت الإضافة بنجاح', visible: true, type: 'success' });

    import('./services/apiClient').then(({ ContentAPI }) => {
      ContentAPI.createCard(language, newCard).catch(console.error);
    });
  }, [folders, addNotification, language]);

  const handleEditCard = (cardId: string, updates: Partial<Card>) => {
    setCards(prevCards => prevCards.map(c => c.id === cardId ? { ...c, ...updates } : c));
    setToast({ message: 'تم تعديل البطاقة بنجاح', visible: true, type: 'success' });

    import('./services/apiClient').then(({ ContentAPI }) => {
      ContentAPI.updateCard(language, cardId, updates).catch(console.error);
    });
  };

  const handleEditCards = useCallback((cardIds: string[], updates: Partial<Card>) => {
    if (cardIds.length === 0) return;
    setCards(prevCards => prevCards.map(c => cardIds.includes(c.id) ? { ...c, ...updates } : c));
    setToast({ message: 'تم تحديث البطاقات المحددة', visible: true, type: 'success' });
    
    import('./services/apiClient').then(({ ContentAPI }) => {
      const updatedCards = cardIds.map(id => ({ id, ...updates }));
      ContentAPI.bulkUpdateCards(language, updatedCards).catch(console.error);
    });
  }, [language]);

  const handleDeleteCard = (id: string) => {
    setCards(prevCards => prevCards.filter(c => c.id !== id));
    import('./services/apiClient').then(({ ContentAPI }) => {
      ContentAPI.deleteCard(language, id).catch(console.error);
    });
  };

  const handleDeleteCards = useCallback((cardIds: string[]) => {
    if (cardIds.length === 0) return;
    setCards(prevCards => prevCards.filter(c => !cardIds.includes(c.id)));
    setToast({ message: 'تم حذف البطاقات المحددة', visible: true, type: 'success' });
    
    import('./services/apiClient').then(({ ContentAPI }) => {
      ContentAPI.bulkDeleteCards(language, cardIds).catch(console.error);
    });
  }, [language]);

  const handleDeleteAll = () => {
    db.clear();
  };

  const startSession = (folderId: string | null, mode: 'due' | 'all', specificCardIds?: string[]) => {
    let candidates: Card[] = [];

    if (specificCardIds && specificCardIds.length > 0) {
      // Custom Practice Mode: Specific cards selected by user
      candidates = cards.filter(c => specificCardIds.includes(c.id));
    } else if (folderId) {
      // Strict Mode: Only cards in THIS folder, ignoring subfolders
      candidates = cards.filter(c => c.folderId === folderId);
    } else {
      // Global session for all cards
      candidates = [...cards];
    }

    // Shuffle/Sort Logic
    let queue: Card[] = [];
    if (mode === 'due') {
      queue = candidates
        .filter(c => c.nextReview <= Date.now() || c.status === 'new')
        .sort((a, b) => {
          // 1. Sort by difficulty (easeFactor) - Harder cards first (lower easeFactor)
          if (a.easeFactor !== b.easeFactor) {
            return a.easeFactor - b.easeFactor;
          }
          // 2. Sort by time - Closest to current time first (latest nextReview)
          return b.nextReview - a.nextReview;
        });
    } else {
      queue = [...candidates];
      // Fisher-Yates Shuffle
      for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[j]] = [queue[j], queue[i]];
      }
    }

    if (queue.length === 0) {
      setToast({ message: 'لا توجد بطاقات متاحة للمراجعة حالياً! 👏', visible: true, type: 'info' });
      return;
    }

    setSessionQueue(queue);

    // Auto-speak first card using the known learning language
    setTimeout(() => {
      if (queue[0]) speakText(queue[0].frontText, learningLang as 'en' | 'de');
    }, 500);
  };



  const handleQuizComplete = (score: number, storyId: string) => {
    setQuizStats(prev => {
      const newTotal = prev.totalQuizzes + 1;
      const oldSum = prev.averageScore * prev.totalQuizzes;
      const newAvg = (oldSum + score) / newTotal;
      return { totalQuizzes: newTotal, averageScore: Math.round(newAvg) };
    });
    if (score >= 70) {
      setCompletedStoryIds(prev => {
        if (prev.includes(storyId)) return prev;
        addNotification({
          type: 'milestone',
          title: 'بطل القصص! 📖',
          message: `لقد أنهيت قصة بنجاح وحصلت على ${Math.round(score)}% في الاختبار.مذهل!`,
          icon: 'star'
        });
        return [...prev, storyId];
      });
    }
  };

  const handleLessonComplete = async (lessonId: string) => {
    setCompletedLessonIds(prev => {
      if (prev.includes(lessonId)) return prev;
      addNotification({
        type: 'achievement',
        title: 'درس مكتمل! 🌟',
        message: 'أحسنت! لقد أتممت درساً جديداً في مسارك التعليمي. استمر في التألق!',
        icon: 'trophy'
      });
      return [...prev, lessonId];
    });

    if (!authService.isMockMode) {
      try {
        const { UserAPI } = await import('./services/apiClient');
        await UserAPI.completeLesson(lessonId);
      } catch (err) {
        console.error("Failed to sync completed lesson to backend", err);
      }
    }
  };



  const logReviewCount = useCallback((count: number, timestamp = Date.now()) => {
    const safeCount = Math.max(0, Math.floor(count));
    if (!safeCount) return;
    const dayKey = getDayStart(timestamp);
    setReviewLog((prev) => {
      const next = [...prev];
      const existingIndex = next.findIndex((entry) => entry.date === dayKey);
      if (existingIndex >= 0) {
        next[existingIndex] = { ...next[existingIndex], count: next[existingIndex].count + safeCount };
      } else {
        next.push({ date: dayKey, count: safeCount });
      }
      next.sort((a, b) => a.date - b.date);
      const maxEntries = 365;
      return next.slice(-maxEntries);
    });
  }, [setReviewLog]);

  const stats: Stats = useMemo(() => ({
    totalCards: cards.length,
    reviewedToday: reviewLog.find((entry) => entry.date === getDayStart(Date.now()))?.count || 0,
    streak: 1, successRate: 67,
    byStatus: {
      new: cards.filter(c => c.status === 'new').length,
      learning: cards.filter(c => c.status === 'learning').length,
      review: cards.filter(c => c.status === 'review').length,
      mastered: cards.filter(c => c.status === 'mastered').length,
      completedStoryIds: completedStoryIds
    },
    quizStats: quizStats
  }), [cards, completedStoryIds, quizStats, reviewLog]);
  // --- GAMIFICATION LOGIC (XP & Levels) ---
  const levelData = useMemo(() => {
    // XP Calculation: Reviewed cards + (Success rate * 2) + Total cards / 10
    const totalXP = (stats.reviewedToday * 5) + (stats.successRate * 10) + (stats.totalCards * 2);
    const level = Math.floor(Math.sqrt(totalXP / 100)) + 1;
    const currentLevelXP = Math.pow(level - 1, 2) * 100;
    const nextLevelXP = Math.pow(level, 2) * 100;
    const progressToNext = ((totalXP - currentLevelXP) / (nextLevelXP - currentLevelXP)) * 100;

    return { level, totalXP, progressToNext };
  }, [stats]);

  const statsWithXP = useMemo(() => ({
    ...stats,
    level: levelData.level,
    xp: levelData.totalXP,
    xpProgress: levelData.progressToNext
  }), [stats, levelData]);

  const dueCardsCount = cards.filter(c => c.nextReview <= Date.now()).length;

  // --- ROUTING LOGIC ---
  if (!currentUser) {
    if (authView === 'landing') {
      return (
        <LandingPage
          onLoginClick={() => setAuthView('login')}
          isDarkMode={darkMode}
          toggleTheme={toggleTheme}
        />
      );
    }
    if (authView === 'signup') {
      return (
        <div className="font-sans" dir={dir}>
          <SignupView
            onSignupSuccess={handleLoginSuccess}
            onNavigateToLogin={() => setAuthView('login')}
            onBackToHome={() => setAuthView('landing')}
            isDarkMode={darkMode}
            toggleTheme={toggleTheme}
            langAvailability={langAvailability}
          />
        </div>
      );
    }
    if (authView === 'forgot-password') {
      return (
        <div className="font-sans" dir={dir}>
          <ForgotPasswordView
            onBackToLogin={() => setAuthView('login')}
            onBackToHome={() => setAuthView('landing')}
            isDarkMode={darkMode}
            toggleTheme={toggleTheme}
          />
        </div>
      );
    }
    return (
      <div className="font-sans" dir={dir}>
        <LoginView
          onLoginSuccess={handleLoginSuccess}
          onBackToHome={() => setAuthView('landing')}
          onNavigateToSignup={() => setAuthView('signup')}
          onForgotPassword={() => setAuthView('forgot-password')}
          isDarkMode={darkMode}
          toggleTheme={toggleTheme}
          langAvailability={langAvailability}
        />
      </div>
    );
  }

  return (
    <LazyMotion features={domMax}>
      <div className="min-h-screen w-full overflow-x-hidden bg-background dark:bg-dark-bg transition-colors duration-300 font-sans" dir={dir}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[9999] focus:bg-white focus:text-gray-900 focus:px-4 focus:py-2 focus:rounded-xl focus:shadow-lg"
        >
          تخطي إلى المحتوى الرئيسي
        </a>

        {/* Onboarding Wizard Overlay - Loaded above everything */}
        <AnimatePresence>
          {showOnboarding && currentUser && (
            <Suspense fallback={null}>
              <OnboardingWizard
                userName={userName.split(' ')[0]}
                onComplete={handleOnboardingComplete}
                langAvailability={langAvailability}
              />
            </Suspense>
          )}

          {/* Interactive Tour - After Onboarding */}
          {showInteractiveTour && currentUser && (
            <Suspense fallback={null}>
              <InteractiveTour
                targetLanguage={(currentUser.targetLanguage === 'ar' ? 'en' : (currentUser.targetLanguage || 'en')) as 'en' | 'de'}
                onComplete={handleTourComplete}
              />
            </Suspense>
          )}

          {/* Marketing Popup */}
          {activeBanner && (
            <Suspense fallback={null}>
              <PromoPopupLazy
                banner={activeBanner}
                onClose={closePromoPopup}
                coupon={activeBanner.relatedCouponCode ? coupons.find(c => c.code === activeBanner.relatedCouponCode) : undefined}
              />
            </Suspense>
          )}
        </AnimatePresence>

        <Suspense fallback={null}>
          <ThemeVisuals theme={selectedTheme} isDarkMode={darkMode} customConfig={customThemeConfig} />
        </Suspense>
        <Toast message={toast.message} isVisible={toast.visible} onClose={() => setToast({ ...toast, visible: false })} type={toast.type} />



        {!showOnboarding && (
          <Sidebar
            activeTab={activeTab} setActiveTab={setActiveTab}
            isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)}
            isDarkMode={darkMode} toggleTheme={toggleTheme}
            t={t} dir={dir} userName={userName} userImage={userImage}
            onLogout={handleLogout}
            unreadCount={notifications.filter(n => !n.read).length}
            levelData={levelData}
            isMockMode={authService.isMockMode}
            selectedTheme={selectedTheme}
            onStartTour={() => setShowInteractiveTour(true)}
            onToggleNotifications={() => setNotificationDrawerOpen(true)}
            onNavigateToAccount={() => {
              setSettingsTargetSection('account');
              setActiveTab('settings');
            }}
            learningLang={learningLang as 'en' | 'de'}
            onLanguageChange={handleTargetLanguageChange}
          />
        )}

        <Suspense fallback={<LoadingScreen />}>
          {sessionQueue ? (
            <ReviewSession
              queue={sessionQueue}
              onExit={() => setSessionQueue(null)}
              onUpdateCard={(updatedCard) => setCards(prev => prev.map(c => c.id === updatedCard.id ? updatedCard : c))}
              onLogReview={logReviewCount}
              t={t} dir={dir}
              targetLanguage={learningLang as 'en' | 'de'}
            />
          ) : !showOnboarding ? (
            <div className={`${dir === 'rtl' ? 'md:mr-72' : 'md:ml-72'}`}>
              <header className="md:hidden bg-white dark:bg-dark-card shadow-sm p-4 flex justify-between items-center sticky top-0 z-30">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <Logo variant="full" size="sm" className="!justify-end" />
                </div>
                <button onClick={() => setMobileMenuOpen(true)} className="p-2 text-gray-600 dark:text-gray-300 shrink-0"><Menu size={24} /></button>
              </header>

              <main id="main-content" tabIndex={-1} className="min-h-screen relative">
                {/* Notification Drawer - Always available */}
                <Suspense fallback={null}>
                  <NotificationDrawer
                    isOpen={notificationDrawerOpen}
                    onClose={() => setNotificationDrawerOpen(false)}
                    notifications={notifications}
                    setNotifications={(updated) => { setNotifications(updated); db.save('notifications', updated, learningLang); }}
                    t={t}
                    dir={dir}
                  />
                </Suspense>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 1.02 }}
                    transition={{
                      duration: 0.35,
                      ease: [0.23, 1, 0.32, 1]
                    }}
                    className="w-full h-full"
                  >


                    {activeTab === 'home' && <HomeView
                      stats={stats}
                      dueCardsCount={dueCardsCount}
                      cards={cards}
                      reviewLog={reviewLog}
                      stories={stories}
                      curriculum={curriculum}
                      completedLessonIds={completedLessonIds}
                      userName={userName}
                      userImage={userImage}
                      t={t}
                      selectedTheme={selectedTheme}
                      darkMode={darkMode}
                      onStartSession={() => startSession(null, 'due')}
                      setActiveTab={setActiveTab}
                      studyPlan={studyPlan}
                      onNavigateToSettings={(section) => {
                        setSettingsTargetSection(section);
                        setActiveTab('settings');
                      }}
                    />}
                    {/* Notifications removed from routing - Now handled by Drawer */}
                    {/* Dashboard merged into Home */}


                    {activeTab === 'learning_path' && <LearningPathView t={t} curriculum={curriculum} completedLessonIds={completedLessonIds} onCompleteLesson={handleLessonComplete} dir={dir} learningLang={learningLang as 'en' | 'de'} />}
                    {activeTab === 'cards' && <FoldersView user={currentUser} folders={folders} cards={cards} onAddFolder={handleAddFolder} onDeleteFolder={handleDeleteFolder} onEditFolder={handleEditFolder} onAddCard={handleAddCard} onDeleteCard={handleDeleteCard} onEditCard={handleEditCard} onEditCards={handleEditCards} onDeleteCards={handleDeleteCards} onDeleteAll={handleDeleteAll} onStartSession={startSession} onNavigate={setActiveTab} t={t} currentFolderId={activeFolderId} onFolderChange={setActiveFolderId} targetLanguage={learningLang as 'en' | 'de'} />}
                    {activeTab === 'stories' && <StoriesView stories={stories} t={t} onQuizComplete={handleQuizComplete} completedStoryIds={completedStoryIds} onAddCard={handleAddCard} folders={folders} />}
                    {activeTab === 'dictionary' && <DictionaryView t={t} onAddCard={handleAddCard} folders={folders} targetLanguage={learningLang as 'en' | 'de'} />}
                    {activeTab === 'ai_assistant' && <AIAssistantView t={t} targetLanguage={learningLang as 'en' | 'de'} userImage={userImage} userName={userName} studyPlan={studyPlan} setStudyPlan={setStudyPlan} />}
                    {activeTab === 'community' && <CommunityView userName={userName} userImage={userImage} cards={cards} reviewLog={reviewLog} completedStoryIds={completedStoryIds} quizStats={quizStats} selectedTheme={selectedTheme} />}
                    {activeTab === 'sentences' && <SentencesView topics={sentenceTopics} />}
                    {activeTab === 'settings' && (
                      <Suspense fallback={<LoadingScreen />}>
                        <SettingsView
                          darkMode={darkMode}
                          toggleTheme={toggleTheme}
                          onAdminClick={() => { window.location.href = ADMIN_URL; }}
                          language={language}
                          setLanguage={setLanguage}
                          t={t}
                          primaryColor={primaryColor}
                          setPrimaryColor={setPrimaryColor}
                          targetLanguage={learningLang as 'en' | 'de'}
                          onTargetLanguageChange={(lang) => handleTargetLanguageChange(lang)}
                          fontSize={fontSize}
                          setFontSize={setFontSize}
                          animationsEnabled={animationsEnabled}
                          setAnimationsEnabled={setAnimationsEnabled}
                          userName={userName}
                          userImage={userImage}
                          userEmail={currentUser.email}
                          onProfileUpdate={(name, image, email) => {
                            setUserName(name);
                            setUserImage(image);
                            const updatedUser = { ...currentUser, name, email, avatar: image || undefined };
                            updateCurrentUser(updatedUser);
                            db.save('username', name);
                            db.save('userimage', image);
                            setToast({ message: 'تم حفظ التغييرات بنجاح! ✨', visible: true, type: 'success' });
                          }}
                          onNavigate={setActiveTab}
                          targetSection={settingsTargetSection}
                          userStats={{
                            level: levelData.level,
                            totalXP: levelData.totalXP,
                            xpProgress: levelData.progressToNext,
                            completedStories: completedStoryIds.length,
                            totalStories: stories.length,
                            completedLessons: completedLessonIds.length,
                            totalLessons: curriculum.reduce((acc, mod) => acc + (mod.lessons?.length ?? 0), 0),
                            completedTopics: sentenceTopics.filter(t => t.progress === 100).length,
                            totalTopics: sentenceTopics.length,
                            masteredCards: cards.filter(c => c.status === 'mastered').length,
                            totalCards: cards.length,
                            streakDays: stats.streak ?? 0,
                          }}
                        />
                      </Suspense>
                    )}
                  </motion.div>
                </AnimatePresence>
              </main>
            </div>
          ) : null}
        </Suspense>
      </div >
    </LazyMotion >
  );
}
