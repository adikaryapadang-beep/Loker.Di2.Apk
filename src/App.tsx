import { useCallback, useEffect, useState } from 'react';
import { FolderKanban, Search, User, Plus } from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  DEFAULT_ADMOB_CONFIG,
  type AdMobConfig,
  type GeoPointApprox,
  type JobPost,
} from './types/loker';
import {
  fetchAdMobConfig,
  fetchPostById,
  fetchPublicActivePosts,
  subscribePublicActivePosts,
} from './services/lokerService';
import { MyPostsView } from './components/MyPostsView';
import { SearchView } from './components/SearchView';
import { ProfileView } from './components/ProfileView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { PostFormModal } from './components/PostFormModal';
import { PostDetailModal } from './components/PostDetailModal';
import { WhatsAppConfirmModal } from './components/WhatsAppConfirmModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallBanner';
import { AdMobConsentPrompt, AppOpenAdOverlay } from './components/AdMobSlots';

type NavTab = 'pencarian' | 'postingan_saya' | 'profil' | 'admin';

function LokerAppShell() {
  const { profile, authReady } = useAuth();
  const [activeTab, setActiveTab] = useState<NavTab>('pencarian');
  const [posts, setPosts] = useState<JobPost[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [feedError, setFeedError] = useState('');
  const [adConfig, setAdConfig] = useState<AdMobConfig>(DEFAULT_ADMOB_CONFIG);
  const [userLocation, setUserLocation] = useState<GeoPointApprox | null>(null);

  const [selectedPost, setSelectedPost] = useState<JobPost | null>(null);
  const [whatsAppPost, setWhatsAppPost] = useState<JobPost | null>(null);
  const [postFormOpen, setPostFormOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<JobPost | null>(null);

  const loadFeed = useCallback(async () => {
    setLoadingPosts(true);
    setFeedError('');
    try {
      const [activePosts, cfg] = await Promise.all([
        fetchPublicActivePosts(100),
        fetchAdMobConfig(),
      ]);
      setPosts(activePosts);
      setAdConfig(cfg);
    } catch (err) {
      setFeedError(
        err instanceof Error ? err.message : 'Tidak dapat memuat daftar postingan saat ini.'
      );
    } finally {
      setLoadingPosts(false);
    }
  }, []);

  useEffect(() => {
    fetchAdMobConfig().then(setAdConfig).catch(() => {});
    const unsubscribe = subscribePublicActivePosts(
      (activePosts) => {
        setPosts(activePosts);
        setFeedError('');
        setLoadingPosts(false);
      },
      (msg) => {
        setFeedError(msg);
        setLoadingPosts(false);
      },
      100
    );
    return unsubscribe;
  }, []);

  // Handle shared deep links (?post=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedPostId = params.get('post');
    if (sharedPostId) {
      fetchPostById(sharedPostId)
        .then((post) => {
          if (post && post.status === 'active') {
            setSelectedPost(post);
          }
        })
        .catch(() => {});
    }
  }, []);

  const handleRequestCreatePost = () => {
    setEditingPost(null);
    setPostFormOpen(true);
  };

  const handleTabChange = (tab: NavTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems: { id: Exclude<NavTab, 'admin'>; label: string; icon: typeof Search }[] = [
    { id: 'pencarian', label: 'Pencarian', icon: Search },
    { id: 'postingan_saya', label: 'Postingan Saya', icon: FolderKanban },
    { id: 'profil', label: 'Profil', icon: User },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <OfflineIndicator />
      <AppOpenAdOverlay config={adConfig} />

      {/* Desktop & Mobile Top Navigation */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => handleTabChange('pencarian')}
            className="text-lg font-extrabold tracking-tight text-blue-800 whitespace-nowrap shrink-0"
          >
            LOKER.DI
          </button>

          <nav
            aria-label="Navigasi Utama"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabChange(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-blue-800 font-bold border-blue-700'
                      : 'border-transparent hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton />
            </div>
            <button
              type="button"
              onClick={handleRequestCreatePost}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-700 text-white text-xs sm:text-sm font-semibold hover:bg-blue-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Buat Postingan
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 pb-24 md:pb-12">
        {!authReady ? (
          <div className="space-y-4">
            <div className="h-48 bg-white border border-slate-200 rounded-2xl animate-pulse" />
            <div className="h-64 bg-white border border-slate-200 rounded-2xl animate-pulse" />
          </div>
        ) : activeTab === 'pencarian' ? (
          <SearchView
            posts={posts}
            loading={loadingPosts}
            error={feedError}
            adConfig={adConfig}
            userLocation={userLocation}
            onUpdateUserLocation={setUserLocation}
            onRefresh={loadFeed}
            onCreatePost={handleRequestCreatePost}
            onSelectPost={setSelectedPost}
            onWhatsAppPost={setWhatsAppPost}
          />
        ) : activeTab === 'postingan_saya' ? (
          <MyPostsView
            profile={profile}
            onCreatePost={handleRequestCreatePost}
            onEditPost={(p) => {
              setEditingPost(p);
              setPostFormOpen(true);
            }}
            onViewPost={setSelectedPost}
            onWhatsAppPost={setWhatsAppPost}
          />
        ) : activeTab === 'profil' ? (
          <ProfileView
            onGoToMyPosts={() => handleTabChange('postingan_saya')}
            onOpenAdmin={() => handleTabChange('admin')}
          />
        ) : (
          <AdminDashboardView
            adConfig={adConfig}
            onAdConfigSaved={setAdConfig}
            onBack={() => handleTabChange('pencarian')}
          />
        )}
      </main>

      {/* Quiet Footer (Desktop) */}
      <footer className="hidden md:block border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            LOKER.DI — Temukan Pekerjaan, Temukan Karyawan · Papan Informasi Publik Gratis.
          </p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => handleTabChange('profil')}
              className="hover:text-slate-800"
            >
              Bantuan & Kebijakan
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('admin')}
              className="hover:text-slate-800"
            >
              Portal Admin
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      {activeTab !== 'admin' && (
        <nav
          aria-label="Navigasi Bawah"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
        >
          <div className="grid grid-cols-3 h-16 items-center">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabChange(item.id)}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                    active ? 'text-blue-700 font-bold' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[11px] leading-none whitespace-nowrap">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Post Detail Modal */}
      {selectedPost && (
        <PostDetailModal
          post={selectedPost}
          userLocation={userLocation}
          onClose={() => setSelectedPost(null)}
        />
      )}

      {/* Direct WhatsApp Modal from Card */}
      {whatsAppPost && (
        <WhatsAppConfirmModal
          post={whatsAppPost}
          onClose={() => setWhatsAppPost(null)}
        />
      )}

      {/* Create / Edit Post Modal (works directly without account registration) */}
      {postFormOpen && (
        <PostFormModal
          profile={profile}
          editingPost={editingPost}
          onClose={() => {
            setPostFormOpen(false);
            setEditingPost(null);
          }}
          onSaved={() => {
            setPostFormOpen(false);
            setEditingPost(null);
            loadFeed();
          }}
        />
      )}

      <AdMobConsentPrompt />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <LokerAppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
