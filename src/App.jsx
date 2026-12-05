import { useEffect, useMemo, useRef, useState } from "react";
import {
  BrowserRouter,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate
} from "react-router-dom";
import "./App.css";
import { AuthProvider, useAuth } from './context/AuthContext';

const STORE_FAVS = "softchord:favorites";
const STORE_PLAYLISTS = "softchord:playlists";
const demoQueries = ["indie pop", "chill electronic", "alternative rock"];

function readStore(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

function formatTime(value) {
  if (!Number.isFinite(value)) return "0:00";
  const mins = Math.floor(value / 60);
  const secs = Math.floor(value % 60).toString().padStart(2, "0");
  return `${mins}:${secs}`;
}

function normalizeTrack(item) {
  return {
    id: String(item.trackId ?? item.id),
    title: item.trackName ?? item.title ?? "Untitled track",
    artist: item.artistName ?? item.artist ?? "Unknown artist",
    album: item.collectionName ?? item.album ?? "Single",
    artwork: (item.artworkUrl100 ?? item.artwork ?? "").replace("100x100bb", "600x600bb"),
    previewUrl: item.previewUrl ?? item.url ?? "",
    duration: item.trackTimeMillis ? Math.round(item.trackTimeMillis / 1000) : 30,
    source: item.source ?? "online"
  };
}

function AppShell() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();

  const [tracks, setTracks] = useState([]);
  const [query, setQuery] = useState("");
  const [activeTrack, setActiveTrack] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [favorites, setFavorites] = useState(() => readStore(STORE_FAVS, []));
  const [playlists, setPlaylists] = useState(() => readStore(STORE_PLAYLISTS, [{ id: "liked", name: "Liked Songs", trackIds: [] }]));
  const [currentPlaylist, setCurrentPlaylist] = useState("liked");
  const [notice, setNotice] = useState("");

  const handleLogout = async () => {
    const { error } = await logout();

    if (error) {
      setNotice(error.message);
      return;
    }

    navigate("/login");
  };

  const audioRef = useRef(null);
  const fileInputRef = useRef(null);
  const location = useLocation();

  useEffect(() => { localStorage.setItem(STORE_FAVS, JSON.stringify(favorites)); }, [favorites]);
  useEffect(() => { localStorage.setItem(STORE_PLAYLISTS, JSON.stringify(playlists)); }, [playlists]);

  useEffect(() => {
    let cancelled = false;
    async function loadStarter() {
      try {
        const responses = await Promise.all(demoQueries.map(q =>
          fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=song&limit=8`)
            .then(r => r.ok ? r.json() : Promise.reject(new Error("Music search unavailable")))
        ));
        if (!cancelled) {
          const found = responses.flatMap(r => r.results || []).filter(x => x.previewUrl).map(normalizeTrack);
          setTracks(found.filter((t, i, arr) => arr.findIndex(x => x.id === t.id) === i));
        }
      } catch {
        if (!cancelled) setNotice("Online catalog could not load. You can still add and play local audio files.");
      }
    }
    loadStarter();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!activeTrack || !audioRef.current) return;
    audioRef.current.src = activeTrack.previewUrl;
    audioRef.current.load();
    if (isPlaying) audioRef.current.play().catch(() => setIsPlaying(false));
  }, [activeTrack]);

  useEffect(() => {
    if (!audioRef.current || !activeTrack) return;
    if (isPlaying) audioRef.current.play().catch(() => setIsPlaying(false));
    else audioRef.current.pause();
  }, [isPlaying]);

  useEffect(() => {
    setNotice("");
  }, [location.pathname]);

  const allTracks = useMemo(() => [...tracks], [tracks]);
  const playTrack = (track) => {
    if (!track?.previewUrl) {
      setNotice("This track has no playable preview. Try another song or add a local audio file.");
      return;
    }
    if (activeTrack?.id === track.id) setIsPlaying(v => !v);
    else { setActiveTrack(track); setIsPlaying(true); }
  };

  const searchMusic = async (event) => {
    event?.preventDefault();
    if (!query.trim()) return;
    setNotice("Searching the music catalog…");
    try {
      const response = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=30`);
      if (!response.ok) throw new Error("Search failed");
      const data = await response.json();
      const results = (data.results || []).filter(x => x.previewUrl).map(normalizeTrack);
      setTracks(prev => [...results, ...prev.filter(p => !results.some(r => r.id === p.id))]);
      setNotice(results.length ? `Found ${results.length} playable previews.` : "No preview tracks found. Try another search.");
    } catch {
      setNotice("Could not reach the online catalog. Check your internet connection and try again.");
    }
  };

  const addLocalFiles = (event) => {
    const files = Array.from(event.target.files || []).filter(f => f.type.startsWith("audio/"));
    const localTracks = files.map(file => ({
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      title: file.name.replace(/\.[^/.]+$/, ""),
      artist: "Your device",
      album: "Local uploads",
      artwork: "",
      previewUrl: URL.createObjectURL(file),
      duration: 0,
      source: "local"
    }));
    setTracks(prev => [...localTracks, ...prev]);
    if (localTracks.length) setNotice(`${localTracks.length} local track(s) added to your library.`);
    event.target.value = "";
  };

  const toggleFavorite = (track) => {
    setFavorites(prev => prev.some(t => t.id === track.id) ? prev.filter(t => t.id !== track.id) : [...prev, track]);
  };

  const createPlaylist = () => {
    const name = window.prompt("Name your playlist:");
    if (!name?.trim()) return;
    const playlist = { id: `playlist-${Date.now()}`, name: name.trim(), trackIds: [] };
    setPlaylists(prev => [...prev, playlist]);
    setCurrentPlaylist(playlist.id);
    setNotice(`Playlist “${playlist.name}” created.`);
  };

  const addToPlaylist = (track, playlistId = currentPlaylist) => {
    setPlaylists(prev => prev.map(p => p.id === playlistId
      ? { ...p, trackIds: p.trackIds.includes(track.id) ? p.trackIds : [...p.trackIds, track.id] }
      : p));
    setNotice("Added to playlist.");
  };

  const navItems = [
    { to: "/", label: "Home", icon: "⌂", end: true },
    { to: "/discover", label: "Discover", icon: "⌕" },
    { to: "/library", label: "Your Library", icon: "▤" },
    { to: "/playlists", label: "Playlists", icon: "♫" }
  ];

  const TrackCard = ({ track, index = 0 }) => (
    <article className="track-card">
      <div className="cover-wrap">
        {track.artwork ? <img src={track.artwork} alt="" loading="lazy" /> : <div className="local-cover">♫</div>}
        <button className="cover-play" onClick={() => playTrack(track)} aria-label={`Play ${track.title}`}>▶</button>
      </div>
      <div className="track-info">
        <button className="track-title" onClick={() => playTrack(track)}>{track.title}</button>
        <span>{track.artist}</span>
      </div>
      <div className="track-actions">
        <button className={`icon-button ${favorites.some(t => t.id === track.id) ? "is-liked" : ""}`} onClick={() => toggleFavorite(track)} title="Toggle favorite">♥</button>
        <select aria-label="Add to playlist" value="" onChange={e => e.target.value && addToPlaylist(track, e.target.value)}>
          <option value="">＋</option>
          {playlists.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
    </article>
  );

  const TrackGrid = ({ items, empty = "Nothing here yet." }) => (
    items.length ? <div className="track-grid">{items.map((track, i) => <TrackCard key={track.id} track={track} index={i} />)}</div> : <div className="empty-state"><span>♫</span><h3>{empty}</h3><p>Search for music or add audio files from your device.</p></div>
  );

  function HomePage() {
    const featured = tracks.filter(t => t.source !== "local").slice(0, 8);
    return <main className="page-content">
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow"><i /> YOUR SOUND, YOUR SPACE</span>
          <h1>Find your<br /><em>frequency.</em></h1>
          <p>Discover your next favourite track, bring your own music, and make every moment sound like you.</p>
          <div className="hero-actions">
            <NavLink to="/discover" className="button button-primary">Explore music <span>↗</span></NavLink>
            <button className="button button-ghost" onClick={() => fileInputRef.current?.click()}>＋ Add your music</button>
          </div>
        </div>
        <div className="hero-art">
          <div className="orb orb-one" /><div className="orb orb-two" />
          <div className="vinyl"><div className="vinyl-label">SC</div></div>
          <div className="floating-note note-one">♫</div><div className="floating-note note-two">♪</div>
          <div className="hero-caption"><span>NOW FEELING</span><strong>Something new</strong></div>
        </div>
      </section>
      <section className="section-block">
        <div className="section-heading"><div><span className="eyebrow">A LITTLE DISCOVERY</span><h2>Made for your mood</h2></div><NavLink to="/discover" className="text-link">Explore all ↗</NavLink></div>
        <div className="mood-row">
          {["Dream pop", "Late night", "Indie energy", "Soft focus"].map((m, i) => <button key={m} className={`mood-tile mood-${i}`} onClick={() => { setQuery(m); searchMusic(); }}><span>{["☾", "✦", "↗", "◌"][i]}</span>{m}</button>)}
        </div>
      </section>
      <section className="section-block">
        <div className="section-heading"><div><span className="eyebrow">PICKED FOR THE MOMENT</span><h2>Fresh finds</h2></div><span className="muted">{featured.length} tracks</span></div>
        <TrackGrid items={featured} empty="Your first discoveries are loading…" />
      </section>
    </main>;
  }

  function DiscoverPage() {
    return <main className="page-content">
      <div className="page-intro"><span className="eyebrow">FOLLOW THE SOUND</span><h1>Discover <em>music.</em></h1><p>Search the online preview catalog or explore the tracks you have added.</p></div>
      <form className="search-bar" onSubmit={searchMusic}><span>⌕</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search songs, artists, albums…" /><button className="button button-primary">Search</button></form>
      <div className="section-heading"><div><span className="eyebrow">THE CATALOG</span><h2>Tracks for you</h2></div><span className="muted">{allTracks.length} tracks</span></div>
      <TrackGrid items={allTracks} empty="Search for an artist or a song to get started." />
    </main>;
  }

  function LibraryPage() {
    const localTracks = tracks.filter(t => t.source === "local");
    return <main className="page-content">
      <div className="page-intro"><span className="eyebrow">YOUR PERSONAL COLLECTION</span><h1>Your <em>library.</em></h1><p>Everything you love, all in one place.</p></div>
      <div className="library-tools"><button className="button button-primary" onClick={() => fileInputRef.current?.click()}>＋ Upload audio files</button><span className="muted">{localTracks.length} local tracks · {favorites.length} favourites</span></div>
      <section className="section-block"><div className="section-heading"><h2>Liked songs</h2><span className="muted">{favorites.length} saved</span></div><TrackGrid items={favorites} empty="Your favourites will appear here." /></section>
      <section className="section-block"><div className="section-heading"><h2>From your device</h2></div><TrackGrid items={localTracks} empty="No local audio added yet." /></section>
    </main>;
  }

  function PlaylistsPage() {
    const selected = playlists.find(p => p.id === currentPlaylist) || playlists[0];
    const selectedTracks = selected?.trackIds.map(id => tracks.find(t => t.id === id) || favorites.find(t => t.id === id)).filter(Boolean) || [];
    return <main className="page-content">
      <div className="page-intro"><span className="eyebrow">CURATE YOUR WORLD</span><h1>Your <em>playlists.</em></h1><p>Collect the sounds that belong together.</p></div>
      <div className="playlist-layout">
        <aside className="playlist-list"><button className="button button-primary full-width" onClick={createPlaylist}>＋ New playlist</button>{playlists.map(p => <button key={p.id} className={`playlist-choice ${selected?.id === p.id ? "active" : ""}`} onClick={() => setCurrentPlaylist(p.id)}><span>♫</span><span>{p.name}<small>{p.trackIds.length} tracks</small></span></button>)}</aside>
        <section className="playlist-detail"><div className="playlist-banner"><span>YOUR COLLECTION</span><h2>{selected?.name || "Playlist"}</h2><p>{selectedTracks.length} tracks</p></div><TrackGrid items={selectedTracks} empty="This playlist is waiting for its first track. Add songs using the ＋ menu on any track." /></section>
      </div>
    </main>;
  }


function AuthPage({ signup = false }) {
  const { login, signup: register } = useAuth();
  const navigate = useNavigate();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    const formData = new FormData(e.currentTarget);
    const email = formData.get("email").trim();
    const password = formData.get("password");

    setBusy(true);

    try {
      const { data, error } = signup
        ? await register(email, password)
        : await login(email, password);

      if (error) throw error;

      if (signup && !data.session) {
        setMessage("Account created! Please check your email to confirm your account.");
      } else {
        navigate("/");
      }
    } catch (error) {
      setMessage(error.message || "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-card">
        <span className="eyebrow">
          WELCOME TO YOUR SOUND SPACE
        </span>

        <h1>
          {signup ? "Create your" : "Come on"} <em>in.</em>
        </h1>

        <p>
          {signup
            ? "Create your SoftChord account and enjoy your music space."
            : "Welcome back to your personal music space."}
        </p>

        <form onSubmit={handleSubmit}>
          <label>
            Email
            <input
              name="email"
              type="email"
              placeholder="you@example.com"
              required
            />
          </label>

          <label>
            Password
            <input
              name="password"
              type="password"
              placeholder="At least 8 characters"
              minLength="8"
              required
            />
          </label>

          <button
            className="button button-primary full-width"
            type="submit"
            disabled={busy}
          >
            {busy
              ? "Please wait..."
              : signup
                ? "Create account"
                : "Login"}
          </button>
        </form>

        {message && (
          <p role="status" className="auth-message">
            {message}
          </p>
        )}

        <span className="muted small">
          Secure authentication powered by Supabase.
        </span>
      </div>
    </main>
  );
}


  const currentTitle = location.pathname === "/" ? "Home" : location.pathname.slice(1);
  return <div className="app-shell">
    <aside className="sidebar">
      <NavLink to="/" className="brand"><span className="brand-mark">S</span><span>soft<span>chord</span><small>FIND YOUR FREQUENCY</small></span></NavLink>
      <div className="side-label">MENU</div>
      <nav className="side-nav">{navItems.map(item => <NavLink key={item.to} to={item.to} end={item.end} className={({isActive}) => `side-link ${isActive ? "active" : ""}`}><span className="side-icon">{item.icon}</span>{item.label}</NavLink>)}</nav>
      <div className="side-label collection-label">YOUR SPACE</div>
      <button className="side-link upload-link" onClick={() => fileInputRef.current?.click()}><span className="side-icon">＋</span>Add local music</button>
      <div className="sidebar-bottom"><div className="pulse-dot" /> ONLINE + YOUR FILES <span>✦</span></div>
    </aside>
    <div className="main-column">
      <header className="topbar"><div className="mobile-brand">softchord<span>.</span></div><div className="topbar-note"><span className="pulse-dot" /> A new rhythm starts here</div><div className="topbar-actions">
          {!loading && (
            user ? (
              <>
                <span className="navbar-user">{user.email}</span>
                <button
                  type="button"
                  className="top-signup"
                  onClick={handleLogout}
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login">Log in</NavLink>
                <NavLink to="/signup" className="top-signup">Sign up</NavLink>
              </>
            )
          )}
        </div></header>
      {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice("")}>×</button></div>}
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/discover" element={<DiscoverPage />} />
        <Route path="/library" element={<LibraryPage />} />
        <Route path="/playlists" element={<PlaylistsPage />} />
        <Route path="/login" element={<AuthPage />} />
        <Route path="/signup" element={<AuthPage signup />} />
        <Route path="*" element={<HomePage />} />
      </Routes>
    </div>
    <audio ref={audioRef} onEnded={() => setIsPlaying(false)} onError={() => { if (isPlaying) setNotice("This preview could not be played. Try another track."); setIsPlaying(false); }} />
    <footer className="player-bar">
      <div className="now-playing">{activeTrack?.artwork ? <img src={activeTrack.artwork} alt="" /> : <div className="mini-cover">♫</div>}<div><strong>{activeTrack?.title || "Choose your soundtrack"}</strong><span>{activeTrack?.artist || "Your next favourite is waiting"}</span></div><button className={`icon-button ${activeTrack && favorites.some(t => t.id === activeTrack.id) ? "is-liked" : ""}`} onClick={() => activeTrack && toggleFavorite(activeTrack)}>♥</button></div>
      <div className="player-controls"><div className="control-buttons"><button title="Previous" onClick={() => { const i = tracks.findIndex(t => t.id === activeTrack?.id); if (i > 0) { setActiveTrack(tracks[i - 1]); setIsPlaying(true); } }}>|◀</button><button className="main-play" title={isPlaying ? "Pause" : "Play"} onClick={() => activeTrack ? setIsPlaying(v => !v) : tracks[0] && playTrack(tracks[0])}>{isPlaying ? "Ⅱ" : "▶"}</button><button title="Next" onClick={() => { const i = tracks.findIndex(t => t.id === activeTrack?.id); if (i >= 0 && i < tracks.length - 1) { setActiveTrack(tracks[i + 1]); setIsPlaying(true); } }}>▶|</button></div><div className="progress-row"><span>{formatTime(0)}</span><div className="progress-track"><div className="progress-fill" /></div><span>{activeTrack ? formatTime(activeTrack.duration) : "0:00"}</span></div></div>
      <div className="player-volume"><span>◖</span><input aria-label="Volume" type="range" min="0" max="1" step="0.01" defaultValue="0.75" onChange={e => { if (audioRef.current) audioRef.current.volume = Number(e.target.value); }} /></div>
    </footer>
    <input ref={fileInputRef} className="hidden-input" type="file" accept="audio/*" multiple onChange={addLocalFiles} />
  </div>;
}


export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </AuthProvider>
  );
}

