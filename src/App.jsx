import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { 
  Plus, FileText, Trash2, ChevronRight, ChevronDown, 
  MoreHorizontal, Type, Heading1, Heading2, CheckSquare, 
  List, Code, Play, Menu, PanelLeftClose, PanelLeftOpen, GripVertical, 
  User, Cloud, RefreshCw, Eraser, Copy, Star, Table as TableIcon,
  Link as LinkIcon, Bold, Italic, Underline, Home, Moon, Sun, X, 
  Eye, Monitor, Code2, Columns, Rows, Check, Unlink, LogIn, Share, Users, Settings, Edit2, Download, Maximize2
} from 'lucide-react';

// Импорты Firebase
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, collection, doc, onSnapshot, addDoc, 
  updateDoc, deleteDoc, query, serverTimestamp 
} from 'firebase/firestore';
import { 
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut
} from 'firebase/auth';

// =========================================================================
// 🔑 FIREBASE CONFIG (СОХРАНЕНО ИЗ ВАШЕГО КОДА)
// =========================================================================
const firebaseConfig = {
  apiKey: "AIzaSyCH7_WKF0XV4AOoh1tv1az2Td3FYoPcyyU",
  authDomain: "my-notion-app-44a0c.firebaseapp.com",
  projectId: "my-notion-app-44a0c",
  storageBucket: "my-notion-app-44a0c.firebasestorage.app",
  messagingSenderId: "805800515470",
  appId: "1:805800515470:web:b626635911916e654776df"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

// --- Global Assets ---
const loadAssets = () => {
  if (!document.getElementById('katex-css')) {
    const l = document.createElement('link'); l.id='katex-css'; l.rel='stylesheet';
    l.href='https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css';
    document.head.appendChild(l);
  }
  const libs = [
    { id: 'mermaid-lib', src: 'https://cdn.jsdelivr.net/npm/mermaid@10.2.4/dist/mermaid.min.js' },
    { id: 'katex-lib', src: 'https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.js' }
  ];
  libs.forEach(lib => {
    if (!document.getElementById(lib.id)) {
      const s = document.createElement('script'); s.id=lib.id; s.src=lib.src;
      document.head.appendChild(s);
    }
  });
};

const LANGUAGES = ['JavaScript', 'HTML', 'Mermaid', 'LaTeX', 'Python', 'Markdown'];
const LANGUAGE_TEMPLATES = {
  'JavaScript': '// Notion Workspace Logic\nconsole.log("Team Workspace Ready");',
  'HTML': '<!-- Interactive Widget -->\n<div style="padding: 20px; background: #f7f7f5; border: 1px solid #e1e1e1; border-radius: 8px; text-align: center;">\n  <h2>Виджет</h2>\n</div>',
  'Mermaid': 'graph TD\n    A[Начало] --> B{Условие}\n    B -- Да --> C[Результат]\n    B -- Нет --> D[Конец]',
  'LaTeX': '\\begin{aligned}\n  E &= mc^2\n\\end{aligned}',
  'Python': 'print("Hello world")',
  'Markdown': '# Заголовок\nТекст.'
};

const BLOCK_TYPES = [
  { id: 'text', label: 'Текст', icon: Type },
  { id: 'page', label: 'Страница', icon: FileText },
  { id: 'h1', label: 'Заголовок 1', icon: Heading1 },
  { id: 'h2', label: 'Заголовок 2', icon: Heading2 },
  { id: 'todo', label: 'Список дел', icon: CheckSquare },
  { id: 'bullet', label: 'Список', icon: List },
  { id: 'table', label: 'Таблица', icon: TableIcon },
  { id: 'code', label: 'Код / Превью', icon: Code },
];

const EMOJIS = ['📄', '📝', '🎯', '🚀', '💡', '📚', '🏠', '🎨', '💼', '🧠', '🌍', '🔥', '✨', '💻', '📊'];

export default function App() {
  const [user, setUser] = useState(null);
  const [pages, setPages] = useState([]);
  const [workspaces, setWorkspaces] = useState([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState(null);
  const [activePageId, setActivePageId] = useState(null);
  
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [syncStatus, setSyncStatus] = useState('synced');
  const [toolbarPos, setToolbarPos] = useState({ top: 0, left: 0, visible: false, range: null, href: '' });
  const [linkInput, setLinkInput] = useState({ visible: false, url: '' });
  const [draggedIdx, setDraggedIdx] = useState(null);
  const [fullscreenMermaid, setFullscreenMermaid] = useState(null);
  
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isWorkspaceMenuOpen, setIsWorkspaceMenuOpen] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    loadAssets();
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    try { await signInWithPopup(auth, googleProvider); } 
    catch (error) { console.error(error); }
  };

  const handleLogout = async () => { try { await signOut(auth); } catch (error) { console.error(error); } };

  useEffect(() => {
    if (!user) return;
    const unsubWorkspaces = onSnapshot(collection(db, 'users', user.uid, 'workspaces'), (snap) => {
      if (snap.empty) {
        addDoc(collection(db, 'users', user.uid, 'workspaces'), { name: 'Персональное', isPersonal: true, createdAt: serverTimestamp() });
        addDoc(collection(db, 'users', user.uid, 'workspaces'), { name: 'Командное', isPersonal: false, createdAt: serverTimestamp() });
      } else {
        const loadedWs = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.isPersonal ? 1 : 0) - (a.isPersonal ? 1 : 0));
        setWorkspaces(loadedWs);
        if (!activeWorkspaceId && loadedWs.length > 0) setActiveWorkspaceId(loadedWs.find(w => w.isPersonal)?.id || loadedWs[0].id);
      }
    });

    const unsubPages = onSnapshot(collection(db, 'users', user.uid, 'pages'), (snap) => {
      setPages(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setSyncStatus('synced');
    }, () => setSyncStatus('error'));

    return () => { unsubWorkspaces(); unsubPages(); };
  }, [user, activeWorkspaceId]);

  const activeWorkspacePages = useMemo(() => {
    return pages.filter(p => {
      const activeWs = workspaces.find(w => w.id === activeWorkspaceId);
      if (!p.workspaceId && activeWs?.isPersonal) return true;
      return p.workspaceId === activeWorkspaceId;
    });
  }, [pages, activeWorkspaceId, workspaces]);

  const activePage = useMemo(() => activeWorkspacePages.find(p => p.id === activePageId), [activeWorkspacePages, activePageId]);
  const activeWorkspace = workspaces.find(w => w.id === activeWorkspaceId);

  const goToPage = useCallback((id) => {
    setActivePageId(id);
    setIsSidebarOpen(false);
    window.scrollTo(0, 0);
  }, []);

  const updatePage = async (id, upd) => {
    if (!user || !id) return;
    setSyncStatus('saving');
    await updateDoc(doc(db, 'users', user.uid, 'pages', id), { ...upd, updatedAt: serverTimestamp() });
  };

  const createPage = async (parentId = null, pinned = false) => {
    if (!user || !activeWorkspaceId) return null;
    const d = await addDoc(collection(db, 'users', user.uid, 'pages'), {
      title: "", subtitle: "", icon: "📄", blocks: [{ id: Date.now().toString(), type: 'text', content: '' }],
      parentId: parentId || null, isPinned: pinned, workspaceId: activeWorkspaceId, createdAt: serverTimestamp()
    });
    return d.id;
  };

  const deletePage = async (id) => {
    if (!confirm("Удалить страницу?")) return;
    await deleteDoc(doc(db, 'users', user.uid, 'pages', id));
    if (activePageId === id) setActivePageId(null);
  };

  const breadcrumbs = useMemo(() => {
    const path = [];
    let cur = activePage;
    const seen = new Set();
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      path.unshift(cur);
      cur = activeWorkspacePages.find(p => p.id === cur.parentId);
    }
    return path;
  }, [activePage, activeWorkspacePages]);

  if (authLoading) return <div className="h-screen flex items-center justify-center bg-[#f7f7f5] dark:bg-[#191919] text-stone-400 font-bold animate-pulse">Загрузка...</div>;

  if (!user) return (
    <div className={`h-screen flex items-center justify-center bg-[#f7f7f5] dark:bg-[#191919] ${darkMode ? 'dark' : ''}`}>
      <div className="bg-white dark:bg-[#202020] p-10 rounded-2xl shadow-xl w-full max-w-sm border border-stone-200 dark:border-stone-800 text-center">
        <div className="w-16 h-16 bg-stone-900 dark:bg-stone-100 rounded-2xl flex items-center justify-center text-white dark:text-stone-900 text-3xl font-black mx-auto mb-6 shadow-lg">N</div>
        <h1 className="text-2xl font-bold text-stone-900 dark:text-white mb-2">Workspace</h1>
        <button onClick={handleLogin} className="w-full mt-8 py-3 px-4 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg shadow-sm hover:shadow text-stone-700 dark:text-stone-200 font-semibold flex items-center justify-center gap-3 transition-all active:scale-95">
          Войти через Google
        </button>
      </div>
    </div>
  );

  return (
    <div className={`flex h-screen overflow-hidden font-sans ${darkMode ? 'dark bg-[#191919] text-stone-200' : 'bg-white text-[#37352f]'}`}>
      
      {isSidebarOpen && <div className="fixed inset-0 bg-black/20 z-40 md:hidden" onClick={() => setIsSidebarOpen(false)} />}

      <aside className={`fixed inset-y-0 left-0 z-50 bg-[#f7f7f5] dark:bg-[#202020] border-r border-stone-200 dark:border-stone-800 transition-all duration-300 ${isSidebarOpen ? 'translate-x-0 w-64' : '-translate-x-full md:relative md:translate-x-0'} ${isSidebarCollapsed ? 'md:w-0' : 'md:w-64'} flex flex-col group/sidebar`}>
        <div className="p-2 flex items-center justify-between mx-2 mt-2 hover:bg-stone-200/50 dark:hover:bg-stone-800/50 cursor-pointer rounded-md transition-colors" onClick={() => setIsWorkspaceMenuOpen(!isWorkspaceMenuOpen)}>
          <div className="flex items-center gap-2 font-semibold text-sm">
            <div className="w-5 h-5 rounded flex items-center justify-center bg-blue-500 text-white text-[10px] font-bold">W</div>
            <span className="truncate">{activeWorkspace?.name || 'Workspace'}</span>
            <ChevronDown size={14} className="text-stone-400"/>
          </div>
          <button onClick={(e) => { e.stopPropagation(); setIsSidebarCollapsed(true); }} className="opacity-0 group-hover/sidebar:opacity-100 p-1 rounded hover:bg-stone-300 text-stone-500 hidden md:block"><PanelLeftClose size={14}/></button>
        </div>

        <div className="flex-1 overflow-y-auto px-2 space-y-0.5 mt-4 pb-20 custom-scrollbar">
          <SidebarItem icon={<Home size={16}/>} label="Главная" isActive={!activePageId} onClick={() => goToPage(null)} />
          <SidebarItem icon={darkMode ? <Sun size={16}/> : <Moon size={16}/>} label={darkMode ? "Светлая тема" : "Темная тема"} onClick={() => setDarkMode(!darkMode)} />
          <div className="px-3 py-2 text-[11px] font-semibold text-stone-500 mt-4 mb-1 uppercase tracking-wider">Страницы</div>
          {activeWorkspacePages.filter(p => !p.parentId).map(p => (
            <NestedSidebarItem key={p.id} page={p} allPages={activeWorkspacePages} activeId={activePageId} onSelect={goToPage} />
          ))}
          <button onClick={async () => { const id = await createPage(); if(id) goToPage(id); }} className="w-full flex items-center gap-2 px-3 py-1.5 mt-2 rounded-md hover:bg-stone-200/50 dark:hover:bg-stone-800/50 text-stone-500 text-sm font-medium transition-colors">
            <Plus size={16}/> <span>Добавить страницу</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 bg-white dark:bg-[#191919] relative">
        <header className="h-12 flex items-center px-4 shrink-0 z-30 sticky top-0 bg-white/90 dark:bg-[#191919]/90 backdrop-blur">
          {isSidebarCollapsed && <button onClick={() => setIsSidebarCollapsed(false)} className="hidden md:block p-1.5 mr-2 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-md"><Menu size={18}/></button>}
          <button onClick={() => setIsSidebarOpen(true)} className="p-1.5 mr-2 md:hidden text-stone-500"><Menu size={18}/></button>
          
          <div className="flex-1 flex items-center gap-1 text-sm font-medium truncate text-stone-500">
            {breadcrumbs.map((crumb, i) => (
              <React.Fragment key={crumb.id}>
                <button onClick={() => goToPage(crumb.id)} className={`hover:text-stone-900 truncate max-w-[150px] ${i === breadcrumbs.length - 1 ? 'text-stone-900 dark:text-stone-200' : ''}`}>
                  {crumb.icon} {crumb.title || 'Без названия'}
                </button>
                {i < breadcrumbs.length - 1 && <span className="text-stone-300">/</span>}
              </React.Fragment>
            ))}
          </div>

          <div className="flex items-center gap-2 ml-4">
            <div className="text-[11px] text-stone-400 mr-2 font-medium hidden sm:flex">
              {syncStatus === 'saving' ? 'Сохранение...' : 'Синхронизировано'}
            </div>
            {activePage && (
              <>
                <button onClick={() => updatePage(activePageId, { isPinned: !activePage.isPinned })} className={`p-1.5 rounded-md transition-colors ${activePage.isPinned ? 'text-amber-500' : 'text-stone-400 hover:bg-stone-100'}`}>
                  <Star size={18} fill={activePage.isPinned ? "currentColor" : "none"}/>
                </button>
                <button onClick={() => deletePage(activePageId)} className="p-1.5 text-stone-400 hover:bg-stone-100 hover:text-red-500 rounded-md transition-colors"><Trash2 size={18}/></button>
              </>
            )}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto custom-scrollbar px-4 sm:px-12 md:px-24">
          {activePageId ? (
            activePage ? (
              <div className="max-w-[900px] mx-auto pt-16 pb-[50vh] animate-in fade-in duration-300">
                <div className="mb-8 group/header">
                  <div className="text-[78px] leading-none mb-6 cursor-pointer hover:opacity-80" onClick={() => {
                    const next = EMOJIS[(EMOJIS.indexOf(activePage.icon) + 1) % EMOJIS.length];
                    updatePage(activePageId, { icon: next });
                  }}>{activePage.icon}</div>
                  <input value={activePage.title} onChange={(e) => updatePage(activePageId, { title: e.target.value })} className="w-full text-4xl font-bold border-none outline-none focus:ring-0 bg-transparent placeholder-stone-200 text-[#37352f] dark:text-stone-100 mb-2" placeholder="Без названия" />
                </div>
                
                <div className="space-y-[2px]">
                  {activePage.blocks?.map((block, idx) => (
                    <BlockItem 
                      key={block.id} 
                      block={block} 
                      idx={idx} 
                      allPages={activeWorkspacePages} 
                      onNavigate={goToPage}
                      onUpdate={(upd) => { 
                        const b = [...activePage.blocks]; 
                        b[idx] = { ...b[idx], ...upd }; 
                        updatePage(activePageId, { blocks: b }); 
                      }} 
                      onAdd={async (type) => { 
                        const b = [...activePage.blocks]; 
                        let nb = { id: Date.now().toString(), type: type || 'text', content: '' };
                        if (type === 'page') nb.pageId = await createPage(activePageId);
                        b.splice(idx + 1, 0, nb); 
                        updatePage(activePageId, { blocks: b }); 
                      }} 
                      onRemove={() => { if (activePage.blocks.length > 1) updatePage(activePageId, { blocks: activePage.blocks.filter(x => x.id !== block.id) }); }}
                      onShowFullscreen={setFullscreenMermaid}
                    />
                  ))}
                </div>
              </div>
            ) : null
          ) : (
            <div className="max-w-4xl mx-auto pt-20 pb-20">
              <h1 className="text-4xl font-bold mb-4 text-[#37352f] dark:text-stone-100">Главная</h1>
              <p className="text-lg text-stone-500 mb-12">Выберите документ или создайте новый.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                 <div onClick={async () => { const id = await createPage(); if(id) goToPage(id); }} className="p-4 border border-dashed border-stone-300 dark:border-stone-700 rounded-xl flex items-center gap-3 cursor-pointer hover:bg-stone-50 dark:hover:bg-stone-800/50 transition-colors text-stone-500 text-sm font-medium">
                   <Plus size={20}/> <span>Новая страница</span>
                 </div>
                 {activeWorkspacePages.filter(p => !p.parentId).map(p => (
                   <div key={p.id} onClick={() => goToPage(p.id)} className="p-4 bg-white dark:bg-[#202020] border border-stone-200 dark:border-stone-800 rounded-xl hover:shadow-md transition-all cursor-pointer flex flex-col gap-2 group">
                      <div className="text-2xl">{p.icon}</div>
                      <div className="text-sm font-semibold truncate group-hover:text-blue-500">{p.title || "Без названия"}</div>
                   </div>
                 ))}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Модальное окно Fullscreen для Mermaid */}
      {fullscreenMermaid && (
        <div className="fixed inset-0 z-[100] bg-white dark:bg-[#191919] flex flex-col p-8 overflow-auto animate-in fade-in zoom-in-95 duration-200">
           <button onClick={() => setFullscreenMermaid(null)} className="absolute top-6 right-6 p-2 bg-stone-100 dark:bg-stone-800 rounded-full hover:bg-stone-200"><X size={24}/></button>
           <div className="flex-1 flex items-center justify-center p-12" dangerouslySetInnerHTML={{ __html: fullscreenMermaid }} />
        </div>
      )}

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { height: 8px; width: 8px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #d4d4d8; border-radius: 4px; }
        .dark .custom-scrollbar::-webkit-scrollbar-thumb { background: #3f3f46; }
        [contenteditable]:empty:before { content: attr(data-placeholder); color: #d4d4d4; pointer-events: none; }
        [contenteditable] { outline: none; }
      `}</style>
    </div>
  );
}

function SidebarItem({ icon, label, isActive, onClick }) {
  return (
    <button onClick={onClick} className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-md transition-colors text-sm font-medium ${isActive ? 'bg-stone-200/50 dark:bg-stone-800/50 text-stone-900' : 'hover:bg-stone-200/50 dark:hover:bg-stone-800/50 text-stone-500'}`}>
      <span className="opacity-70">{icon}</span>
      <span className="truncate">{label}</span>
    </button>
  );
}

function NestedSidebarItem({ page, allPages, activeId, onSelect, depth = 0 }) {
  const [isOpen, setIsOpen] = useState(false);
  const children = allPages.filter(p => p.parentId === page.id);
  const isActive = activeId === page.id;
  return (
    <div className="space-y-0.5">
      <div className={`group flex items-center w-full rounded-md px-1 py-1 transition-colors text-sm ${isActive ? 'bg-stone-200/50 dark:bg-stone-800/50 font-medium' : 'hover:bg-stone-200/50 text-stone-600'}`} style={{ paddingLeft: `${depth * 12 + 4}px` }}>
        <button onClick={() => setIsOpen(!isOpen)} className={`p-0.5 rounded hover:bg-stone-300 transition-transform ${isOpen ? 'rotate-90' : ''} ${children.length === 0 ? 'opacity-0' : 'opacity-50'}`}><ChevronRight size={14}/></button>
        <button onClick={() => onSelect(page.id)} className="flex-1 flex items-center gap-2 truncate px-1 text-left"><span>{page.icon}</span><span className="truncate">{page.title || 'Без названия'}</span></button>
      </div>
      {isOpen && children.map(child => <NestedSidebarItem key={child.id} page={child} allPages={allPages} activeId={activeId} onSelect={onSelect} depth={depth + 1} />)}
    </div>
  );
}

function BlockItem({ block, idx, onUpdate, onAdd, onRemove, allPages, onNavigate, onShowFullscreen }) {
  const [showMenu, setShowMenu] = useState(false);
  const ref = useRef(null);

  useEffect(() => { 
    if(ref.current && ref.current.innerHTML !== block.content) {
      ref.current.innerHTML = block.content; 
    }
  }, [block.content]);

  const handleBlur = () => { if(ref.current?.innerHTML !== block.content) onUpdate({ content: ref.current.innerHTML }); };
  const handleKey = (e) => {
    if(e.key === 'Enter' && !e.shiftKey && !['code', 'page', 'table'].includes(block.type)) { e.preventDefault(); onAdd(); }
    if(e.key === 'Backspace' && !ref.current?.innerText) { e.preventDefault(); onRemove(); }
  };

  const selectType = (id) => { 
    onUpdate({ type: id, content: ref.current?.innerHTML.replace(/^\//, '') || '' }); 
    setShowMenu(false); 
    if(id === 'page' || id === 'table') onAdd(id); 
  };

  const renderContent = () => {
    switch (block.type) {
      case 'page': 
        const sp = allPages.find(p => p.id === block.pageId); 
        return <div onClick={() => block.pageId && onNavigate(block.pageId)} className="flex items-center gap-2 w-fit py-1 px-2 -mx-1 hover:bg-stone-100 rounded-md cursor-pointer font-medium border-b border-stone-200"><span>{sp?.icon || '📄'}</span>{sp?.title || 'Без названия'}</div>;
      case 'h1': return <h1 className="text-3xl font-bold mt-6 mb-2 outline-none" contentEditable ref={ref} onInput={(e) => setShowMenu(e.target.innerText.startsWith('/'))} onBlur={handleBlur} onKeyDown={handleKey} data-placeholder="Заголовок 1"/>;
      case 'h2': return <h2 className="text-xl font-semibold mt-5 mb-1 outline-none" contentEditable ref={ref} onInput={(e) => setShowMenu(e.target.innerText.startsWith('/'))} onBlur={handleBlur} onKeyDown={handleKey} data-placeholder="Заголовок 2"/>;
      case 'todo': return <div className="flex items-start gap-2 py-1"><input type="checkbox" checked={block.checked} onChange={e => onUpdate({checked: e.target.checked})} className="mt-1 w-4 h-4 rounded border-stone-300 text-blue-500"/><div className={`flex-1 outline-none ${block.checked ? 'text-stone-400 line-through' : ''}`} contentEditable ref={ref} onInput={(e) => setShowMenu(e.target.innerText.startsWith('/'))} onBlur={handleBlur} onKeyDown={handleKey} data-placeholder="Список дел..."/></div>;
      case 'bullet': return <div className="flex items-start gap-3 py-1"><div className="w-1.5 h-1.5 rounded-full bg-stone-900 mt-2 shrink-0"/><div className="flex-1 outline-none" contentEditable ref={ref} onInput={(e) => setShowMenu(e.target.innerText.startsWith('/'))} onBlur={handleBlur} onKeyDown={handleKey} data-placeholder="Список..."/></div>;
      case 'code': return <SeamlessIDE data={block.content} onUpdate={v => onUpdate({content: v})} onShowFullscreen={onShowFullscreen}/>;
      default: return <div className="py-1 outline-none leading-relaxed" contentEditable ref={ref} onInput={(e) => setShowMenu(e.target.innerText.startsWith('/'))} onBlur={handleBlur} onKeyDown={handleKey} data-placeholder="Нажмите '/' для команд..."/>;
    }
  };

  return (
    <div className="group relative flex items-start gap-1 py-0.5 -ml-12 transition-all">
      <div className="w-12 flex items-center justify-end opacity-0 group-hover:opacity-100 transition-opacity pt-1.5 pr-1 text-stone-400">
        <button onClick={() => setShowMenu(!showMenu)} className="p-0.5 hover:bg-stone-200 rounded"><Plus size={15}/></button>
        <div className="p-0.5 hover:bg-stone-200 rounded cursor-grab"><GripVertical size={15}/></div>
      </div>
      {showMenu && (
        <div className="absolute top-8 left-12 z-[60] w-64 bg-white dark:bg-[#202020] shadow-xl border border-stone-200 dark:border-stone-800 rounded-lg p-1">
           <div className="px-3 py-1.5 text-xs font-semibold text-stone-500 uppercase">Базовые блоки</div>
           {BLOCK_TYPES.map(t => ( 
             <button key={t.id} onClick={() => selectType(t.id)} className="w-full flex items-center gap-3 px-3 py-2 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-md text-left transition-colors">
               <div className="p-1 bg-white dark:bg-stone-700 border border-stone-200 dark:border-stone-600 rounded text-stone-500"><t.icon size={16}/></div>
               <div className="text-sm font-medium">{t.label}</div>
             </button> 
           ))}
        </div>
      )}
      <div className="flex-1 min-w-0">{renderContent()}</div>
    </div>
  );
}

function SeamlessIDE({ data, onUpdate, onShowFullscreen }) {
  const safeJson = (raw) => { 
    try { 
      const p = JSON.parse(raw); 
      return (p && typeof p === 'object' && p.code !== undefined) ? p : { code: String(raw), language: 'Mermaid', viewMode: 'split', showConsole: false }; 
    } catch(e) { return { code: String(raw), language: 'Mermaid', viewMode: 'split', showConsole: false }; } 
  };

  const [s, setS] = useState(() => safeJson(data));
  const [currentSvg, setCurrentSvg] = useState('');
  const mermaidRef = useRef(null);
  const textRef = useRef(null);
  const [isHovered, setIsHovered] = useState(false);

  const up = (p) => { 
    const n = { ...s, ...p }; 
    if (p.language && p.language !== s.language) n.code = LANGUAGE_TEMPLATES[p.language] || ""; 
    setS(n); 
    onUpdate(JSON.stringify(n)); 
  };

  // Авто-высота для редактора
  useEffect(() => {
    if (textRef.current) {
      textRef.current.style.height = 'auto';
      textRef.current.style.height = textRef.current.scrollHeight + 'px';
    }
  }, [s.code, s.viewMode]);

  // Рендеринг превью
  useEffect(() => {
    const render = async () => {
      if ((s.viewMode === 'preview' || s.viewMode === 'split')) {
        if (s.language === 'Mermaid' && window.mermaid) {
          try {
            window.mermaid.initialize({ startOnLoad: false, theme: 'neutral', securityLevel: 'loose' });
            const id = 'm-' + Math.random().toString(36).substr(2, 9);
            const { svg } = await window.mermaid.render(id, s.code);
            setCurrentSvg(svg);
            if (mermaidRef.current) mermaidRef.current.innerHTML = svg;
          } catch (e) { console.error("Mermaid error", e); }
        }
      }
    };
    const timer = setTimeout(render, 300);
    return () => clearTimeout(timer);
  }, [s.code, s.language, s.viewMode]);

  const downloadSvg = () => {
    if (!currentSvg) return;
    const blob = new Blob([currentSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `diagram.svg`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="relative w-full my-4 border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden bg-stone-50/50 dark:bg-stone-900/50" onMouseEnter={()=>setIsHovered(true)} onMouseLeave={()=>setIsHovered(false)}>
      {/* Тулбар IDE */}
      <div className={`absolute top-2 right-2 flex gap-2 z-50 transition-opacity ${isHovered ? 'opacity-100' : 'opacity-0'}`}>
        <div className="bg-white dark:bg-stone-800 shadow-md border border-stone-200 dark:border-stone-700 rounded-md p-1 flex gap-1">
          <button onClick={() => up({viewMode: s.viewMode === 'code' ? 'preview' : 'code'})} className="p-1.5 hover:bg-stone-100 rounded text-stone-500" title="Переключить вид"><Monitor size={14}/></button>
          <button onClick={() => up({viewMode: 'split'})} className="p-1.5 hover:bg-stone-100 rounded text-stone-500" title="Сплит-режим"><Columns size={14}/></button>
          <select value={s.language} onChange={e => up({language: e.target.value})} className="bg-transparent text-xs font-bold outline-none border-l pl-2 ml-1 cursor-pointer">
            {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
        
        {s.language === 'Mermaid' && (
          <div className="bg-white dark:bg-stone-800 shadow-md border border-stone-200 dark:border-stone-700 rounded-md p-1 flex gap-1">
            <button onClick={downloadSvg} className="p-1.5 hover:bg-stone-100 rounded text-blue-500" title="Скачать SVG"><Download size={14}/></button>
            <button onClick={() => onShowFullscreen(currentSvg)} className="p-1.5 hover:bg-stone-100 rounded text-stone-500" title="На весь экран"><Maximize2 size={14}/></button>
          </div>
        )}
      </div>

      <div className="flex flex-col">
        {(s.viewMode === 'code' || s.viewMode === 'split') && (
          <textarea 
            ref={textRef}
            value={s.code} 
            onChange={e => up({code: e.target.value})} 
            className="w-full p-8 pt-12 bg-transparent font-mono text-sm text-red-500 dark:text-emerald-400 outline-none resize-none overflow-hidden" 
            placeholder="Ваш код здесь..."
            spellCheck={false}
          />
        )}
        {(s.viewMode === 'preview' || s.viewMode === 'split') && (
          <div className={`w-full p-8 bg-white dark:bg-[#191919] flex justify-center overflow-auto ${s.viewMode === 'split' ? 'border-t' : ''}`}>
             {s.language === 'Mermaid' ? <div ref={mermaidRef} className="w-full flex justify-center" /> : (
               s.language === 'HTML' ? <iframe srcDoc={s.code} className="w-full min-h-[150px] border-none" /> : <div className="text-stone-300 text-xs">Превью {s.language}</div>
             )}
          </div>
        )}
      </div>
    </div>
  );
}