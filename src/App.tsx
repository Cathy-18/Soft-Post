import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, Minus, Send, X, Search, ThumbsUp, ThumbsDown, ArrowRight, Sparkles, Heart, Shield } from 'lucide-react';
import { io, Socket } from 'socket.io-client';
import { BrowserRouter, Routes, Route, Link, useNavigate } from 'react-router-dom';

interface Post {
  id: number | string;
  title?: string;
  content: string;
  tag?: string;
  image_url?: string;
  gradient?: string;
  votes: number;
  created_at: string;
}

// --- Components ---

function Header() {
  return (
    <header className="glass-header px-6 py-4 flex items-center justify-between lg:px-20 sticky top-0 z-50">
      <Link to="/" className="flex items-center gap-3 group">
        <div className="w-10 h-10 bg-accent-soft rounded-xl flex items-center justify-center transition-transform group-hover:scale-110">
          <div className="w-5 h-5 bg-white rounded-full shadow-sm" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-text-soft">Soft Post</h1>
      </Link>
      <nav className="hidden md:flex items-center gap-8">
        <Link to="/feed" className="text-text-soft/60 hover:text-text-soft font-medium transition-colors">Feed</Link>
        <Link to="/create" className="bg-accent-soft hover:bg-white transition-all px-6 py-2.5 rounded-soft font-bold shadow-sm border border-transparent hover:border-accent-soft text-text-soft">
          Start Posting
        </Link>
      </nav>
    </header>
  );
}

function Footer() {
  return (
    <footer className="py-12 text-center text-text-soft/40 text-sm border-t border-accent-soft/20 bg-white/50">
      <p>© {new Date().getFullYear()} Soft Post • Anonymous & Gentle</p>
    </footer>
  );
}

// --- Pages ---

function LandingPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background-soft">
      <Header />
      
      {/* Hero Section */}
      <section className="px-6 py-20 lg:py-32 flex flex-col items-center text-center max-w-4xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent-soft/30 text-text-soft text-sm font-bold mb-8"
        >
          <Sparkles size={16} />
          <span>Anonymous & Gentle</span>
        </motion.div>
        
        <motion.h1 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-5xl lg:text-7xl font-bold tracking-tight text-text-soft mb-8"
        >
          A Gentle Space for <br />
          <span className="text-accent-soft-dark">Anonymous Expression</span>
        </motion.h1>
        
        <motion.p 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-xl text-text-soft/60 mb-12 max-w-2xl leading-relaxed"
        >
          Share your thoughts, confessions, and advice in a clean, airy environment. 
          No profiles, no tracking, just pure expression.
        </motion.p>
        
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto"
        >
          <button 
            onClick={() => navigate('/create')}
            className="bg-accent-soft hover:bg-white transition-all px-10 py-5 rounded-soft font-bold text-lg shadow-md border border-transparent hover:border-accent-soft text-text-soft flex items-center justify-center gap-2"
          >
            Start Posting Now
            <ArrowRight size={20} />
          </button>
          <button 
            onClick={() => navigate('/feed')}
            className="bg-white hover:bg-accent-soft/10 transition-all px-10 py-5 rounded-soft font-bold text-lg shadow-sm border border-accent-soft/30 text-text-soft"
          >
            View Post Feed
          </button>
        </motion.div>
      </section>

      {/* Preview Section */}
      <section className="bg-white py-24 border-y border-accent-soft/20">
        <div className="max-w-4xl mx-auto px-6 text-center space-y-12">
          <div className="space-y-8">
            <h2 className="text-4xl font-bold text-text-soft">Experience the Feed</h2>
            <p className="text-lg text-text-soft/60 leading-relaxed max-w-2xl mx-auto">
              Our feed is designed to be calming and scannable. Whether it's a deep late-night thought or a simple thank you, every post finds its place in our soft-pink-and-white visual system.
            </p>
            <ul className="flex flex-wrap justify-center gap-8">
              {[
                { icon: <Heart className="text-pink-400" />, text: "Positive-first engagement" },
                { icon: <Shield className="text-blue-400" />, text: "Automated safety filtering" },
                { icon: <Sparkles className="text-yellow-400" />, text: "Minimalist, airy design" }
              ].map((item, i) => (
                <li key={i} className="flex items-center gap-3 font-medium text-text-soft">
                  <div className="p-2 bg-background-soft rounded-lg">{item.icon}</div>
                  {item.text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-24 text-center px-6">
        <h2 className="text-4xl font-bold text-text-soft mb-8">Ready to share your thoughts?</h2>
        <button 
          onClick={() => navigate('/create')}
          className="bg-accent-soft hover:bg-white transition-all px-12 py-6 rounded-soft font-bold text-xl shadow-lg border border-transparent hover:border-accent-soft text-text-soft"
        >
          Start Posting Now
        </button>
      </section>

      <Footer />
    </div>
  );
}

function FeedPage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [userVotes, setUserVotes] = useState<Record<string | number, number>>({});

  useEffect(() => {
    const savedVotes = localStorage.getItem('softpost_votes');
    if (savedVotes) setUserVotes(JSON.parse(savedVotes));

    fetch('/api/posts')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setPosts(data);
        } else {
          console.error('Expected array of posts, got:', data);
          setPosts([]);
        }
      })
      .catch(err => {
        console.error('Fetch error:', err);
        setPosts([]);
      });

    const socket = io();
    socket.on('new_post', (post: Post) => setPosts(prev => [post, ...prev]));
    socket.on('post_updated', ({ id, delta, type }: any) => {
      setPosts(prev => prev.map(p => {
        if (p.id === id && type === 'vote' && delta !== undefined) {
          return { ...p, votes: p.votes + delta };
        }
        return p;
      }));
    });

    return () => { socket.close(); };
  }, []);

  useEffect(() => {
    localStorage.setItem('softpost_votes', JSON.stringify(userVotes));
  }, [userVotes]);

  const filteredPosts = useMemo(() => {
    if (!searchQuery.trim()) return posts;
    const q = searchQuery.toLowerCase();
    return posts.filter(p => 
      p.content.toLowerCase().includes(q) || 
      p.title?.toLowerCase().includes(q) || 
      p.tag?.toLowerCase().includes(q)
    );
  }, [posts, searchQuery]);

  const handleVote = async (id: number | string, type: 'like' | 'dislike') => {
    if (userVotes[id]) return; // Already voted
    
    const voteValue = type === 'like' ? 1 : -1;
    
    try {
      setUserVotes(prev => ({ ...prev, [id]: voteValue }));
      const res = await fetch('/api/posts/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, delta: voteValue })
      });

      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Unknown server error');
      } else {
        const text = await res.text();
        console.error('Server returned non-JSON response:', text.substring(0, 200));
        throw new Error('Server returned an unexpected response format. Please try again later.');
      }
    } catch (err: any) {
      console.error('Failed to vote', err);
      // Rollback if it wasn't a "already voted" error
      if (!err.message?.includes('already voted')) {
        setUserVotes(prev => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
      }
    }
  };

  return (
    <div className="min-h-screen bg-background-soft flex flex-col">
      <Header />
      <main className="flex-1 max-w-3xl mx-auto w-full px-4 py-12 space-y-12">
        <div className="relative group">
          <div className="absolute inset-y-0 left-6 flex items-center pointer-events-none text-text-soft/30 group-focus-within:text-text-soft/60 transition-colors">
            <Search size={22} />
          </div>
          <input 
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search anonymous thoughts..."
            className="w-full h-16 pl-16 pr-8 rounded-soft bg-white border-2 border-transparent focus:border-accent-soft focus:ring-0 shadow-sm transition-all text-lg placeholder:text-text-soft/30"
          />
        </div>

        <div className="space-y-8">
          <AnimatePresence initial={false}>
            {filteredPosts.map((post) => (
              <PostCard 
                key={post.id} 
                post={post} 
                userVote={userVotes[post.id] || 0}
                onVote={handleVote} 
              />
            ))}
          </AnimatePresence>
          {filteredPosts.length === 0 && (
            <div className="text-center py-20 text-text-soft/40">
              <p className="text-lg">No thoughts found matching your search.</p>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}

function CreatePostPage() {
  const navigate = useNavigate();
  const [content, setContent] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    if (!content.trim() || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Something went wrong');
      } else {
        navigate('/feed');
      }
    } catch (err) {
      setError('Failed to connect to server');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background-soft flex flex-col">
      <Header />
      <main className="flex-1 flex items-center justify-center p-6">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white w-full max-w-2xl rounded-soft shadow-xl p-10 border border-accent-soft/20"
        >
          <div className="mb-8">
            <h2 className="text-3xl font-bold text-text-soft mb-2">Share a thought</h2>
            <p className="text-text-soft/60">Your words will be shared anonymously with the community.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="relative">
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="What's on your mind?"
                maxLength={400}
                className="w-full h-64 p-6 rounded-soft bg-background-soft border-2 border-transparent focus:border-accent-soft focus:ring-0 resize-none text-xl placeholder:text-text-soft/30 transition-all"
                autoFocus
              />
              <div className="absolute bottom-6 right-6 text-sm font-bold text-text-soft/30">
                {content.length}/400
              </div>
            </div>

            {error && (
              <motion.p 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-red-500 text-sm font-bold bg-red-50 p-4 rounded-xl border border-red-100"
              >
                {error}
              </motion.p>
            )}

            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="flex-1 bg-white hover:bg-background-soft transition-all py-5 rounded-soft font-bold text-lg border border-accent-soft/30 text-text-soft"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !content.trim()}
                className="flex-[2] bg-accent-soft hover:bg-white transition-all py-5 rounded-soft font-bold text-lg flex items-center justify-center gap-2 shadow-md border border-transparent hover:border-accent-soft disabled:opacity-50"
              >
                {isSubmitting ? 'Posting...' : (
                  <>
                    <span>Post Anonymously</span>
                    <Send size={20} />
                  </>
                )}
              </button>
            </div>
          </form>
        </motion.div>
      </main>
      <Footer />
    </div>
  );
}

function PostCard({ post, userVote, onVote }: any) {
  const isImagePost = !!post.image_url;
  const isGradientPost = !!post.gradient;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      className="bg-card-surface rounded-soft overflow-hidden shadow-sm border border-accent-soft/30 hover:shadow-md transition-shadow group flex flex-col"
    >
      {isImagePost && (
        <div className="relative h-64 w-full overflow-hidden">
          <img src={post.image_url} alt="" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" referrerPolicy="no-referrer" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
          <div className="absolute bottom-6 left-8 right-8 text-white">
            {post.title && <h3 className="text-2xl font-bold mb-1">{post.title}</h3>}
            <p className="text-white/90 line-clamp-2">{post.content}</p>
          </div>
        </div>
      )}

      {isGradientPost && (
        <div className="h-48 w-full flex items-center justify-center p-12 text-center" style={{ background: post.gradient }}>
          <h3 className="text-2xl font-bold text-white drop-shadow-md italic">"{post.content}"</h3>
        </div>
      )}

      {!isGradientPost && (
        <div className="p-8">
          {!isImagePost && (
            <>
              <div className="flex items-center gap-3 mb-4">
                {post.tag && <span className="px-3 py-1 bg-blue-50 text-blue-500 text-xs font-bold rounded-full uppercase tracking-wider">{post.tag}</span>}
                <span className="text-xs text-text-soft/30 font-medium">
                  {new Date(post.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              {post.title && <h3 className="text-xl font-bold mb-3 text-text-soft">{post.title}</h3>}
              <p className="text-lg leading-relaxed text-text-soft/80 whitespace-pre-wrap">{post.content}</p>
            </>
          )}

          <div className={`flex items-center justify-between ${isImagePost ? 'mt-0' : 'mt-8 pt-6 border-t border-accent-soft/20'}`}>
            <div className="flex items-center gap-1 bg-background-soft rounded-full p-1">
              <button 
                onClick={() => onVote(post.id, 'like')} 
                disabled={userVote !== 0}
                className={`p-2 rounded-full transition-all ${userVote === 1 ? 'bg-white text-primary shadow-sm scale-110' : userVote === 0 ? 'text-text-soft/40 hover:text-text-soft hover:bg-white' : 'text-text-soft/20 cursor-not-allowed'}`}
              >
                <ThumbsUp size={20} fill={userVote === 1 ? 'currentColor' : 'none'} />
              </button>
              <span className={`px-2 font-bold min-w-[2ch] text-center transition-colors ${userVote !== 0 ? 'text-text-soft' : 'text-text-soft/60'}`}>{post.votes}</span>
              <button 
                onClick={() => onVote(post.id, 'dislike')} 
                disabled={userVote !== 0}
                className={`p-2 rounded-full transition-all ${userVote === -1 ? 'bg-white text-text-soft shadow-sm scale-110' : userVote === 0 ? 'text-text-soft/40 hover:text-text-soft hover:bg-white' : 'text-text-soft/20 cursor-not-allowed'}`}
              >
                <ThumbsDown size={20} fill={userVote === -1 ? 'currentColor' : 'none'} />
              </button>
            </div>
            {isImagePost && <span className="text-xs text-text-soft/30 font-medium">{new Date(post.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>}
          </div>
        </div>
      )}

      {isGradientPost && (
        <div className="px-8 py-4 flex items-center justify-center bg-white border-t border-accent-soft/20">
          <div className="flex items-center gap-1 bg-background-soft rounded-full p-1">
            <button 
              onClick={() => onVote(post.id, 'like')} 
              disabled={userVote !== 0}
              className={`p-2 rounded-full transition-all ${userVote === 1 ? 'bg-white text-primary shadow-sm scale-110' : userVote === 0 ? 'text-text-soft/40 hover:text-text-soft hover:bg-white' : 'text-text-soft/20 cursor-not-allowed'}`}
            >
              <ThumbsUp size={20} fill={userVote === 1 ? 'currentColor' : 'none'} />
            </button>
            <span className={`px-4 font-bold min-w-[2ch] text-center transition-colors ${userVote !== 0 ? 'text-text-soft' : 'text-text-soft/60'}`}>{post.votes}</span>
            <button 
              onClick={() => onVote(post.id, 'dislike')} 
              disabled={userVote !== 0}
              className={`p-2 rounded-full transition-all ${userVote === -1 ? 'bg-white text-text-soft shadow-sm scale-110' : userVote === 0 ? 'text-text-soft/40 hover:text-text-soft hover:bg-white' : 'text-text-soft/20 cursor-not-allowed'}`}
            >
              <ThumbsDown size={20} fill={userVote === -1 ? 'currentColor' : 'none'} />
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/feed" element={<FeedPage />} />
        <Route path="/create" element={<CreatePostPage />} />
      </Routes>
    </BrowserRouter>
  );
}
