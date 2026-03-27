import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { 
  Plus, FileText, Trash2, ChevronRight, ChevronDown, 
  MoreHorizontal, Type, Heading1, Heading2, CheckSquare, 
  List, Code, Play, Menu, PanelLeftClose, PanelLeftOpen, GripVertical, 
  User, Cloud, RefreshCw, Eraser, Copy, Star, Table as TableIcon,
  Link as LinkIcon, Bold, Italic, Underline, Home, Moon, Sun, X, 
  Eye, Monitor, Code2, Columns, Rows, Check, Unlink, LogIn, Share, Users, Settings, Edit2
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
// 🔑 ВСТАВЬТЕ ВАШИ КЛЮЧИ FIREBASE СЮДА
// =========================================================================
const firebaseConfig = {
  apiKey: "AIzaSyCH7_WKF0XV4AOoh1tv1az2Td3FYoPcyyU",
  authDomain: "my-notion-app-44a0c.firebaseapp.com",
  projectId: "my-notion-app-44a0c",
  storageBucket: "my-notion-app-44a0c.firebasestorage.app",
  messagingSenderId: "805800515470",
  appId: "1:805800515470:web:b626635911916e654776df"
};
// =========================================================================

// Инициализация Firebase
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
  'JavaScript': '// Notion Workspace Logic\nconsole.log("Team Workspace Ready");\n\nconst db = { status: "Active", version: 55 };\nconsole.table(db);',
  'HTML': '<!-- Interactive Widget -->\n<div style="padding: 20px; background: #f7f7f5; border: 1px solid #e1e1e1; border-radius: 8px; text-align: center; font-family: ui-sans-serif, system-ui;">\n  <h2 style="margin-top:0;">Виджет</h2>\n  <button style="padding: 8px 16px; background: #2383e2; color: white; border: none; border-radius: 4px; cursor: pointer;">Нажать</button>\n</div>',
  'Mermaid': 'graph LR\n    A[Начало] --> B[Процесс]\n    B --> C[Результат]\n    C --> D((Конец))',
  'LaTeX': '% Формула\n\\begin{aligned}\n  E &= mc^2 \\\\\n  F &= ma\n\\end{aligned}',
  'Python': 'def hello():\n    return "Python executed successfully"\nprint(hello())',
  'Markdown': '# Заголовок\n\nЭто текст в формате **Markdown**.'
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
  
  // UI States
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [syncStatus, setSyncStatus] = useState('synced');
  const [toolbarPos, setToolbarPos] = useState({ top: 0, left: 0, visible: false, range: null, href: '' });
  const [linkInput, setLinkInput] = useState({ visible: false, url: '' });
  const [draggedIdx, setDraggedIdx] = useState(null);
  
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isWorkspaceMenuOpen, setIsWorkspaceMenuOpen] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  // Инициализация скриптов и слушателя авторизации
  useEffect(() => {
    loadAssets();
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Вход через Google
  const handleLogin = async () => {
    try {
      if (firebaseConfig.apiKey === "YOUR_API_KEY") {
        alert("Сначала укажите ваши ключи Firebase в начале файла!");
        return;
      }
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error("Ошибка авторизации:", error);
      alert(error.message);
    }
  };

  // Выход
  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Ошибка выхода:", error);
    }
  };

  // Fetch Workspaces & Pages
  useEffect(() => {
    if (!user) return;

    // Подписка на пространства (в корневой коллекции users)
    const unsubWorkspaces = onSnapshot(collection(db, 'users', user.uid, 'workspaces'), (snap) => {
      if (snap.empty) {
        // Создаем базовые пространства, если их нет
        addDoc(collection(db, 'users', user.uid, 'workspaces'), { name: 'Персональное', isPersonal: true, createdAt: serverTimestamp() });
        addDoc(collection(db, 'users', user.uid, 'workspaces'), { name: 'Командное', isPersonal: false, createdAt: serverTimestamp() });
      } else {
        const loadedWs = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.isPersonal ? 1 : 0) - (a.isPersonal ? 1 : 0));
        setWorkspaces(loadedWs);
        if (!activeWorkspaceId && loadedWs.length > 0) {
          // Делаем персональное пространство активным по умолчанию
          setActiveWorkspaceId(loadedWs.find(w => w.isPersonal)?.id || loadedWs[0].id);
        }
      }
    });

    // Подписка на страницы
    const unsubPages = onSnapshot(collection(db, 'users', user.uid, 'pages'), (snap) => {
      setPages(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setSyncStatus('synced');
    }, () => setSyncStatus('error'));

    return () => { unsubWorkspaces(); unsubPages(); };
  }, [user, activeWorkspaceId]);

  // Фильтруем страницы для текущего активного пространства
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

  const switchWorkspace = (wsId) => {
    setActiveWorkspaceId(wsId);
    setActivePageId(null);
    setIsWorkspaceMenuOpen(false);
  };

  const renameWorkspace = async (ws) => {
    const newName = prompt("Введите новое название для публичного пространства:", ws.name);
    if (newName && newName.trim() !== "" && newName !== ws.name) {
      setSyncStatus('saving');
      await updateDoc(doc(db, 'users', user.uid, 'workspaces', ws.id), { name: newName.trim() });
    }
  };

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

  const duplicatePage = async (page) => {
    if (!user) return;
    const newPage = { ...page, title: `${page.title || 'Без названия'} (Копия)`, createdAt: serverTimestamp() };
    delete newPage.id;
    const docRef = await addDoc(collection(db, 'users', user.uid, 'pages'), newPage);
    goToPage(docRef.id);
  };

  const deletePage = async (id) => {
    if (!confirm("Переместить в корзину?")) return;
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

  const handleSelection = useCallback(() => {
    const s = window.getSelection();
    if (!s || s.isCollapsed || !s.toString().trim()) {
      if (toolbarPos.visible) {
        setToolbarPos(v => ({ ...v, visible: false }));
        setLinkInput({ visible: false, url: '' });
      }
      return;
    }
    if (document.activeElement && document.activeElement.tagName === 'INPUT' && document.activeElement.id === 'link-input') return;

    const range = s.getRangeAt(0);
    const r = range.getBoundingClientRect();
    
    let node = s.anchorNode;
    let href = '';
    while (node && node.nodeName !== 'DIV' && node.contentEditable !== "true") {
      if (node.nodeName === 'A') { href = node.getAttribute('href') || ''; break; }
      node = node.parentNode;
    }

    setToolbarPos({ top: r.top + window.scrollY - 50, left: r.left + window.scrollX + r.width/2, visible: true, range: range, href: href });
    setLinkInput({ visible: false, url: '' });
  }, [toolbarPos.visible]);

  useEffect(() => {
    document.addEventListener('selectionchange', handleSelection);
    return () => document.removeEventListener('selectionchange', handleSelection);
  }, [handleSelection]);

  const applyLink = () => {
    const s = window.getSelection();
    s.removeAllRanges();
    s.addRange(toolbarPos.range);
    if (linkInput.url) document.execCommand('createLink', false, linkInput.url);
    setLinkInput({ visible: false, url: '' });
  };

  const removeLink = () => {
    const s = window.getSelection();
    s.removeAllRanges();
    s.addRange(toolbarPos.range);
    document.execCommand('unlink');
    setLinkInput({ visible: false, url: '' });
  };

  // --- ЭКРАН ВХОДА ---
  if (authLoading) {
    return <div className="h-screen flex items-center justify-center bg-[#f7f7f5] dark:bg-[#191919] text-stone-400 font-bold animate-pulse">Загрузка...</div>;
  }

  if (!user) {
    return (
      <div className={`h-screen flex items-center justify-center bg-[#f7f7f5] dark:bg-[#191919] font-sans ${darkMode ? 'dark' : ''}`}>
        <div className="bg-white dark:bg-[#202020] p-10 rounded-2xl shadow-xl w-full max-w-sm border border-stone-200 dark:border-stone-800 text-center animate-in fade-in zoom-in-95 duration-500">
          <div className="w-16 h-16 bg-stone-900 dark:bg-stone-100 rounded-2xl flex items-center justify-center text-white dark:text-stone-900 text-3xl font-black mx-auto mb-6 shadow-lg">N</div>
          <h1 className="text-2xl font-bold text-stone-900 dark:text-white mb-2">Добро пожаловать</h1>
          <p className="text-sm text-stone-500 mb-8">Войдите, чтобы открыть свои рабочие пространства и начать работу.</p>
          
          <button 
            onClick={handleLogin}
            className="w-full py-3 px-4 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg shadow-sm hover:shadow text-stone-700 dark:text-stone-200 font-semibold flex items-center justify-center gap-3 transition-all active:scale-95"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" xmlns="http://www.w3.org/2000/svg"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/><path d="M1 1h22v22H1z" fill="none"/></svg>
            Продолжить с Google
          </button>

          {firebaseConfig.apiKey === "YOUR_API_KEY" && (
            <div className="mt-6 text-xs text-red-500 bg-red-50 dark:bg-red-900/20 p-3 rounded-lg text-left">
              <strong>Внимание:</strong> Вы не добавили ключи Firebase в код (строка 21). Авторизация работать не будет.
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex h-screen overflow-hidden font-sans ${darkMode ? 'dark bg-[#191919] text-stone-200' : 'bg-white text-[#37352f]'}`}>
      
      {isSidebarOpen && <div className="fixed inset-0 bg-black/20 z-40 md:hidden" onClick={() => setIsSidebarOpen(false)} />}

      {/* --- SIDEBAR --- */}
      <aside className={`fixed inset-y-0 left-0 z-50 bg-[#f7f7f5] dark:bg-[#202020] border-r border-stone-200 dark:border-stone-800 transition-all duration-300 ${isSidebarOpen ? 'translate-x-0 w-64' : '-translate-x-full md:relative md:translate-x-0'} ${isSidebarCollapsed ? 'md:w-0 md:border-none overflow-hidden' : 'md:w-64'} flex flex-col group/sidebar`}>
        
        {/* Workspace Switcher */}
        <div className="relative mx-2 mt-2">
          <div className="p-2 flex items-center justify-between shrink-0 hover:bg-stone-200/50 dark:hover:bg-stone-800/50 cursor-pointer rounded-md transition-colors" onClick={() => setIsWorkspaceMenuOpen(!isWorkspaceMenuOpen)}>
            <div className="flex items-center gap-2 font-semibold text-sm">
              <div className={`w-5 h-5 rounded flex items-center justify-center text-white text-[10px] font-bold ${activeWorkspace?.isPersonal ? 'bg-blue-500' : 'bg-stone-800 dark:bg-stone-600'}`}>
                {activeWorkspace?.name?.charAt(0).toUpperCase() || 'N'}
              </div>
              <span className="truncate max-w-[130px]">{activeWorkspace?.name || 'Загрузка...'}</span>
              <ChevronDown size={14} className="text-stone-400"/>
            </div>
            <button onClick={(e) => { e.stopPropagation(); setIsSidebarCollapsed(true); }} className="opacity-0 group-hover/sidebar:opacity-100 p-1 rounded hover:bg-stone-300 dark:hover:bg-stone-700 text-stone-500 transition-opacity hidden md:block"><PanelLeftClose size={14}/></button>
          </div>
          
          {isWorkspaceMenuOpen && (
            <div className="absolute top-full left-0 w-full mt-1 bg-white dark:bg-[#2f2f2f] border border-stone-200 dark:border-stone-700 shadow-xl rounded-md z-50 py-1 animate-in fade-in zoom-in-95 duration-100">
              <div className="px-3 py-1 text-xs text-stone-500 font-medium">Ваши пространства</div>
              {workspaces.map(ws => (
                <div key={ws.id} className="w-full flex items-center justify-between px-1 group/wsitem">
                  <button onClick={() => switchWorkspace(ws.id)} className="flex-1 text-left px-2 py-1.5 hover:bg-stone-100 dark:hover:bg-stone-700 flex items-center gap-2 text-sm rounded-md transition-colors">
                    <div className={`w-4 h-4 rounded flex items-center justify-center text-white text-[8px] font-bold ${ws.isPersonal ? 'bg-blue-500' : 'bg-stone-800 dark:bg-stone-600'}`}>
                      {ws.name.charAt(0).toUpperCase()}
                    </div>
                    <span className="truncate font-medium text-[#37352f] dark:text-stone-200">{ws.name}</span>
                    {activeWorkspaceId === ws.id && <Check size={14} className="ml-auto text-blue-500 shrink-0"/>}
                  </button>
                  {/* Кнопка переименования только для публичных пространств */}
                  {!ws.isPersonal && (
                    <button onClick={(e) => { e.stopPropagation(); renameWorkspace(ws); setIsWorkspaceMenuOpen(false); }} className="p-1.5 mr-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 opacity-0 group-hover/wsitem:opacity-100 transition-opacity rounded-md hover:bg-stone-200 dark:hover:bg-stone-600" title="Переименовать">
                      <Edit2 size={12}/>
                    </button>
                  )}
                </div>
              ))}
              <div className="border-t border-stone-200 dark:border-stone-700 my-1"></div>
              <button onClick={handleLogout} className="w-full text-left px-3 py-1.5 hover:bg-stone-100 dark:hover:bg-stone-700 flex items-center gap-2 text-sm text-stone-500 transition-colors"><LogIn size={14}/> Выйти</button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-2 space-y-0.5 custom-scrollbar mt-4 pb-20">
          <SidebarItem icon={<Home size={16}/>} label="Главная" isActive={!activePageId} onClick={() => goToPage(null)} />
          <SidebarItem icon={darkMode ? <Sun size={16}/> : <Moon size={16}/>} label={darkMode ? "Светлая тема" : "Темная тема"} onClick={() => setDarkMode(!darkMode)} />
          {!activeWorkspace?.isPersonal && (
            <SidebarItem icon={<Users size={16}/>} label="Настройки команды" onClick={() => setIsShareModalOpen(true)} />
          )}
          <div className="px-3 py-2 text-[11px] font-semibold text-stone-500 mt-4 mb-1">Документы ({activeWorkspace?.isPersonal ? 'Личные' : 'Общие'})</div>
          {activeWorkspacePages.filter(p => !p.parentId).map(p => (
            <NestedSidebarItem key={p.id} page={p} allPages={activeWorkspacePages} activeId={activePageId} onSelect={goToPage} />
          ))}
          <button onClick={async () => { const id = await createPage(); if(id) goToPage(id); }} className="w-full flex items-center gap-2 px-3 py-1.5 mt-2 rounded-md hover:bg-stone-200/50 dark:hover:bg-stone-800/50 text-stone-500 text-sm font-medium transition-colors">
            <Plus size={16}/> <span>Добавить страницу</span>
          </button>
        </div>
      </aside>

      {/* --- MAIN CONTENT --- */}
      <main className="flex-1 flex flex-col min-w-0 bg-white dark:bg-[#191919] relative">
        <header className="h-12 flex items-center px-4 shrink-0 z-30 sticky top-0 bg-white/90 dark:bg-[#191919]/90 backdrop-blur">
          {isSidebarCollapsed && <button onClick={() => setIsSidebarCollapsed(false)} className="hidden md:block p-1.5 mr-2 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-md"><Menu size={18}/></button>}
          <button onClick={() => setIsSidebarOpen(true)} className="p-1.5 mr-2 md:hidden text-stone-500"><Menu size={18}/></button>
          
          <div className="flex-1 flex items-center gap-1 text-sm font-medium truncate text-stone-500 dark:text-stone-400">
            {breadcrumbs.map((crumb, i) => (
              <React.Fragment key={crumb.id}>
                <button onClick={() => goToPage(crumb.id)} className={`hover:text-stone-900 dark:hover:text-stone-200 transition-colors truncate max-w-[150px] ${i === breadcrumbs.length - 1 ? 'text-stone-900 dark:text-stone-200' : ''}`}>
                  {crumb.icon} {crumb.title || 'Без названия'}
                </button>
                {i < breadcrumbs.length - 1 && <span className="text-stone-300 dark:text-stone-600">/</span>}
              </React.Fragment>
            ))}
          </div>

          <div className="flex items-center gap-2 ml-4">
            <div className="flex items-center text-[11px] text-stone-400 mr-2 font-medium hidden sm:flex">
              {syncStatus === 'saving' ? 'Сохранение...' : 'Синхронизировано'}
            </div>
            
            {!activeWorkspace?.isPersonal && (
              <button onClick={() => setIsShareModalOpen(true)} className="px-3 py-1 text-sm font-medium bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-[#37352f] dark:text-stone-200 rounded-md transition-colors flex items-center gap-1.5">
                <Share size={14}/> Поделиться
              </button>
            )}

            {activePage && (
              <>
                <button onClick={() => updatePage(activePageId, { isPinned: !activePage.isPinned })} className={`p-1.5 rounded-md transition-colors ${activePage.isPinned ? 'text-amber-500' : 'text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'}`} title="В избранное">
                  <Star size={18} fill={activePage.isPinned ? "currentColor" : "none"}/>
                </button>
                <button onClick={() => duplicatePage(activePage)} className="p-1.5 text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-md transition-colors" title="Дублировать"><Copy size={18}/></button>
                <button onClick={() => deletePage(activePageId)} className="p-1.5 text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-red-500 rounded-md transition-colors" title="Удалить"><Trash2 size={18}/></button>
              </>
            )}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto custom-scrollbar relative px-4 sm:px-12 md:px-24">
          {activePageId ? (
            activePage ? (
              <div className="max-w-[900px] mx-auto pt-16 pb-[50vh] animate-in fade-in duration-300">
                <div className="mb-8 group/header">
                  <PageHeaderIcon icon={activePage.icon} onUpdate={(icon) => updatePage(activePageId, { icon })} />
                  <input value={activePage.title} onChange={(e) => updatePage(activePageId, { title: e.target.value })} className="w-full text-4xl font-bold border-none outline-none focus:ring-0 bg-transparent placeholder-stone-200 dark:placeholder-stone-700 text-[#37352f] dark:text-stone-100 mb-2" placeholder="Без названия" />
                  <input value={activePage.subtitle || ""} onChange={(e) => updatePage(activePageId, { subtitle: e.target.value })} className="w-full text-lg font-medium border-none outline-none focus:ring-0 bg-transparent placeholder-stone-300 dark:placeholder-stone-600 text-stone-500 dark:text-stone-400 opacity-0 group-hover/header:opacity-100 transition-opacity focus:opacity-100" placeholder="Добавить описание..." />
                </div>
                
                <div className="space-y-[2px]">
                  {activePage.blocks?.map((block, idx) => (
                    <BlockItem key={block.id} block={block} idx={idx} allPages={activeWorkspacePages} onNavigate={goToPage}
                      onUpdate={(upd) => { const b = [...activePage.blocks]; b[idx] = { ...b[idx], ...upd }; updatePage(activePageId, { blocks: b }); }} 
                      onAdd={async (type) => { 
                        const b = [...activePage.blocks]; 
                        let nb = { id: Date.now().toString(), type: type || 'text', content: '' };
                        if (type === 'page') nb.pageId = await createPage(activePageId);
                        else if (type === 'table') nb.content = JSON.stringify({ headers: ['Столбец 1', 'Столбец 2'], rows: [{ id: '1', cells: ['Значение', 'Значение'] }] });
                        b.splice(idx + 1, 0, nb); updatePage(activePageId, { blocks: b }); 
                      }} 
                      onRemove={() => { if (activePage.blocks.length > 1) updatePage(activePageId, { blocks: activePage.blocks.filter(x => x.id !== block.id) }); }}
                      onDragStart={() => setDraggedIdx(idx)} onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (draggedIdx === null || draggedIdx === idx) return;
                        const b = [...activePage.blocks];
                        const [removed] = b.splice(draggedIdx, 1);
                        b.splice(idx, 0, removed);
                        updatePage(activePageId, { blocks: b });
                        setDraggedIdx(null);
                      }}
                    />
                  ))}
                </div>
                <div onClick={() => updatePage(activePageId, { blocks: [...activePage.blocks, { id: Date.now().toString(), type: 'text', content: '' }] })} className="mt-8 py-2 text-stone-300 dark:text-stone-600 hover:text-stone-500 cursor-pointer font-medium text-sm flex items-center gap-2 transition-colors">
                  <Plus size={16}/> Нажмите, чтобы добавить блок
                </div>
              </div>
            ) : null
          ) : (
            /* --- DASHBOARD --- */
            <div className="max-w-4xl mx-auto pt-20 pb-20 animate-in fade-in duration-500">
              <h1 className="text-4xl font-bold mb-4 text-[#37352f] dark:text-stone-100">Главная</h1>
              <p className="text-lg text-stone-500 mb-12">Ваше рабочее пространство: <span className="font-semibold">{activeWorkspace?.name}</span></p>
              <div className="space-y-12">
                 {activeWorkspacePages.filter(p => p.isPinned).length > 0 && (
                   <section>
                      <h2 className="text-sm font-semibold text-stone-500 mb-4 flex items-center gap-2 uppercase tracking-wider"><Star size={14}/> Избранное</h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                        {activeWorkspacePages.filter(p => p.isPinned).map(p => <DashboardCard key={p.id} page={p} onClick={() => goToPage(p.id)} />)}
                      </div>
                   </section>
                 )}
                 <section>
                    <h2 className="text-sm font-semibold text-stone-500 mb-4 flex items-center gap-2 uppercase tracking-wider"><FileText size={14}/> Документы</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                      <div onClick={async () => { const id = await createPage(); if(id) goToPage(id); }} className="p-4 border border-dashed border-stone-300 dark:border-stone-700 rounded-xl flex items-center gap-3 cursor-pointer hover:bg-stone-50 dark:hover:bg-stone-800/50 transition-colors text-stone-500">
                        <Plus size={20}/> <span className="text-sm font-medium">Новая страница</span>
                      </div>
                      {activeWorkspacePages.filter(p => !p.parentId && !p.isPinned).map(p => <DashboardCard key={p.id} page={p} onClick={() => goToPage(p.id)} />)}
                    </div>
                 </section>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* --- SHARE / INVITE MODAL --- */}
      {isShareModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-[2000] flex items-center justify-center animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#202020] w-full max-w-md rounded-xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden" onMouseDown={e => e.stopPropagation()}>
            <div className="px-4 py-3 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
              <h3 className="font-semibold text-stone-900 dark:text-stone-100">Пригласить в {activeWorkspace?.name}</h3>
              <button onClick={() => setIsShareModalOpen(false)} className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200"><X size={18}/></button>
            </div>
            <div className="p-4">
              <div className="flex gap-2 mb-6">
                <input type="email" placeholder="Email адрес..." className="flex-1 bg-stone-50 dark:bg-[#191919] border border-stone-200 dark:border-stone-700 rounded-md px-3 py-2 text-sm outline-none focus:border-blue-500 transition-colors"/>
                <select className="bg-stone-50 dark:bg-[#191919] border border-stone-200 dark:border-stone-700 rounded-md px-2 py-2 text-sm outline-none text-stone-700 dark:text-stone-300">
                  <option>Редактор</option>
                  <option>Читатель</option>
                </select>
                <button className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-semibold transition-colors">Invite</button>
              </div>
              <div className="space-y-4">
                <div className="text-xs font-semibold text-stone-500 uppercase tracking-wider">Участники</div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-sm">ВЫ</div>
                    <div>
                      <div className="text-sm font-semibold text-stone-900 dark:text-stone-100">Вы (Владелец)</div>
                      <div className="text-xs text-stone-500">{user.email || 'Пользователь Google'}</div>
                    </div>
                  </div>
                  <span className="text-sm text-stone-500">Полный доступ</span>
                </div>
              </div>
            </div>
            <div className="px-4 py-3 bg-stone-50 dark:bg-[#191919] border-t border-stone-200 dark:border-stone-800 flex justify-between items-center">
              <span className="text-xs text-stone-500 flex items-center gap-1"><LinkIcon size={12}/> Публичная ссылка</span>
              <button className="px-3 py-1.5 bg-white dark:bg-[#2f2f2f] border border-stone-200 dark:border-stone-700 rounded-md text-sm font-medium hover:bg-stone-50 transition-colors">Копировать</button>
            </div>
          </div>
        </div>
      )}

      {/* --- SMART TOOLBAR --- */}
      {toolbarPos.visible && (
        <div className="fixed z-[1000] bg-[#2f2f2f] text-white rounded-md shadow-xl p-1 flex items-center gap-1 animate-in zoom-in-95 duration-150 border border-stone-700" style={{ top: toolbarPos.top, left: toolbarPos.left, transform: 'translateX(-50%)' }}>
          {linkInput.visible ? (
            <div className="flex items-center gap-1 px-1">
              <input id="link-input" autoFocus value={linkInput.url} onChange={e => setLinkInput({ ...linkInput, url: e.target.value })} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); applyLink(); } }} className="bg-[#1f1f1f] border border-stone-600 rounded px-2 py-1 text-sm outline-none w-48 focus:border-blue-500 transition-colors placeholder-stone-500" placeholder="https://..."/>
              <button onMouseDown={e => e.preventDefault()} onClick={applyLink} className="p-1.5 hover:bg-stone-700 rounded text-blue-400"><Check size={14}/></button>
              {toolbarPos.href && <button onMouseDown={e => e.preventDefault()} onClick={removeLink} className="p-1.5 hover:bg-stone-700 rounded text-red-400"><Unlink size={14}/></button>}
            </div>
          ) : (
            <>
              <button onMouseDown={e => e.preventDefault()} onClick={() => document.execCommand('bold')} className="p-1.5 hover:bg-stone-700 rounded"><Bold size={14}/></button>
              <button onMouseDown={e => e.preventDefault()} onClick={() => document.execCommand('italic')} className="p-1.5 hover:bg-stone-700 rounded"><Italic size={14}/></button>
              <button onMouseDown={e => e.preventDefault()} onClick={() => document.execCommand('underline')} className="p-1.5 hover:bg-stone-700 rounded"><Underline size={14}/></button>
              <div className="w-px h-4 bg-stone-600 mx-1" />
              <button onMouseDown={e => { e.preventDefault(); setLinkInput({ visible: true, url: toolbarPos.href || '' }); }} className={`p-1.5 hover:bg-stone-700 rounded ${toolbarPos.href ? 'text-blue-400' : ''}`}><LinkIcon size={14}/></button>
            </>
          )}
        </div>
      )}

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { height: 8px; width: 8px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #d4d4d8; border-radius: 4px; }
        .dark .custom-scrollbar::-webkit-scrollbar-thumb { background: #3f3f46; }
        [contenteditable]:empty:before { content: attr(data-placeholder); color: #a8a29e; pointer-events: none; }
        .dark [contenteditable]:empty:before { color: #57534e; }
        .prose p { margin-top: 0.5em; margin-bottom: 0.5em; }
        [contenteditable] a { color: #2383e2; text-decoration: underline; cursor: pointer; }
      `}</style>
    </div>
  );
}

function DashboardCard({ page, onClick }) {
  return (
    <div onClick={onClick} className="p-4 bg-white dark:bg-[#202020] border border-stone-200 dark:border-stone-800 rounded-xl hover:shadow-md transition-all cursor-pointer flex flex-col gap-2 group">
      <div className="text-2xl">{page.icon}</div>
      <div>
        <div className="text-sm font-semibold text-[#37352f] dark:text-stone-200 truncate group-hover:text-blue-500 transition-colors">{page.title || "Без названия"}</div>
        {page.subtitle && <div className="text-[11px] text-stone-500 truncate mt-0.5">{page.subtitle}</div>}
      </div>
    </div>
  );
}

function SidebarItem({ icon, label, isActive, onClick }) {
  return (
    <button onClick={onClick} className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-md transition-colors text-sm font-medium ${isActive ? 'bg-stone-200/50 dark:bg-stone-800/50 text-[#37352f] dark:text-stone-200' : 'hover:bg-stone-200/50 dark:hover:bg-stone-800/50 text-stone-600 dark:text-stone-400'}`}>
      <span className="shrink-0 opacity-70">{icon}</span>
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
      <div className={`group flex items-center w-full rounded-md px-1 py-1 transition-colors text-sm ${isActive ? 'bg-stone-200/50 dark:bg-stone-800/50 font-medium text-[#37352f] dark:text-stone-200' : 'hover:bg-stone-200/50 dark:hover:bg-stone-800/50 text-stone-600 dark:text-stone-400 font-medium'}`} style={{ paddingLeft: `${depth * 12 + 4}px` }}>
        <button onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }} className={`p-0.5 rounded hover:bg-stone-300/50 dark:hover:bg-stone-700/50 transition-transform ${isOpen ? 'rotate-90' : ''} ${children.length === 0 ? 'opacity-0' : 'opacity-50 hover:opacity-100'}`}><ChevronRight size={14}/></button>
        <button onClick={() => onSelect(page.id)} className="flex-1 flex items-center gap-2 truncate px-1 text-left"><span className="text-base leading-none shrink-0">{page.icon}</span><span className="truncate">{page.title || 'Без названия'}</span></button>
      </div>
      {isOpen && children.length > 0 && <div className="space-y-0.5">{children.map(child => <NestedSidebarItem key={child.id} page={child} allPages={allPages} activeId={activeId} onSelect={onSelect} depth={depth + 1} />)}</div>}
    </div>
  );
}

function PageHeaderIcon({ icon, onUpdate }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="relative inline-block group">
      <div className="relative">
        <div className="text-[78px] leading-none mb-6 cursor-pointer hover:opacity-80 transition-opacity" onClick={() => setIsOpen(!isOpen)}>{icon}</div>
        <div className="absolute -bottom-2 -right-2 opacity-0 group-hover:opacity-100 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-full p-1 shadow-sm cursor-pointer transition-opacity" onClick={() => setIsOpen(!isOpen)}><MoreHorizontal size={14}/></div>
      </div>
      {isOpen && <div className="absolute top-full left-0 mt-2 z-50 bg-white dark:bg-[#202020] border border-stone-200 dark:border-stone-700 shadow-xl rounded-lg p-3 w-64 grid grid-cols-4 gap-2 animate-in fade-in zoom-in-95 duration-100">{EMOJIS.map(e => ( <button key={e} onClick={() => { onUpdate(e); setIsOpen(false); }} className="text-2xl p-2 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-md transition-colors">{e}</button> ))}</div>}
    </div>
  );
}

function BlockItem({ block, idx, onUpdate, onAdd, onRemove, allPages, onNavigate, onDragStart, onDragOver, onDrop }) {
  const [showMenu, setShowMenu] = useState(false);
  const ref = useRef(null);

  useEffect(() => { if(ref.current && ref.current.innerHTML !== block.content) ref.current.innerHTML = block.content; }, [block.content]);

  const handleBlur = () => { if(ref.current?.innerHTML !== block.content) onUpdate({ content: ref.current.innerHTML }); };

  const handleKey = (e) => {
    if(e.key === 'Enter' && !e.shiftKey && !['code', 'page', 'table'].includes(block.type)) { e.preventDefault(); onAdd(); }
    if(e.key === 'Backspace' && !ref.current?.innerText) { e.preventDefault(); onRemove(); }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const html = e.clipboardData.getData('text/html');
    const text = e.clipboardData.getData('text/plain');
    if (html) {
      const tempDiv = document.createElement('div'); tempDiv.innerHTML = html;
      const allElements = tempDiv.querySelectorAll('*');
      allElements.forEach(el => { el.removeAttribute('style'); el.removeAttribute('class'); el.removeAttribute('id'); });
      document.execCommand('insertHTML', false, tempDiv.innerHTML);
    } else { document.execCommand('insertText', false, text); }
  };

  const selectType = (id) => { onUpdate({ type: id, content: ref.current?.innerHTML.replace(/^\//, '') || '' }); setShowMenu(false); if(id === 'page' || id === 'table') onAdd(id); };

  const renderContent = () => {
    switch (block.type) {
      case 'page': const sp = allPages.find(p => p.id === block.pageId); return <div onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); if(block.pageId) onNavigate(block.pageId); }} className="flex items-center gap-2 w-fit py-1 px-1 -mx-1 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-md cursor-pointer transition-colors"><span className="text-xl leading-none">{sp?.icon || '📄'}</span><span className="font-semibold text-[#37352f] dark:text-stone-200 border-b border-stone-300 dark:border-stone-600 leading-tight">{sp?.title || 'Без названия'}</span></div>;
      case 'h1': return <h1 className="text-3xl font-bold mt-6 mb-2 outline-none text-[#37352f] dark:text-stone-100" contentEditable ref={ref} onPaste={handlePaste} onInput={(e) => setShowMenu(e.target.innerText.startsWith('/'))} onBlur={handleBlur} onKeyDown={handleKey} data-placeholder="Заголовок 1"/>;
      case 'h2': return <h2 className="text-xl font-semibold mt-5 mb-1 outline-none text-[#37352f] dark:text-stone-100" contentEditable ref={ref} onPaste={handlePaste} onInput={(e) => setShowMenu(e.target.innerText.startsWith('/'))} onBlur={handleBlur} onKeyDown={handleKey} data-placeholder="Заголовок 2"/>;
      case 'todo': return <div className="flex items-start gap-2 py-1"><input type="checkbox" checked={block.checked} onChange={e => onUpdate({checked: e.target.checked})} className="mt-1 w-4 h-4 rounded border-stone-300 text-[#2383e2] focus:ring-[#2383e2] cursor-pointer"/><div className={`flex-1 outline-none ${block.checked ? 'text-stone-400 line-through' : 'text-[#37352f] dark:text-stone-200'}`} contentEditable ref={ref} onPaste={handlePaste} onInput={(e) => setShowMenu(e.target.innerText.startsWith('/'))} onBlur={handleBlur} onKeyDown={handleKey} data-placeholder="Сделать..."/></div>;
      case 'bullet': return <div className="flex items-start gap-3 py-1"><div className="w-1.5 h-1.5 rounded-full bg-[#37352f] dark:bg-stone-400 mt-2 shrink-0"/><div className="flex-1 outline-none text-[#37352f] dark:text-stone-200" contentEditable ref={ref} onPaste={handlePaste} onInput={(e) => setShowMenu(e.target.innerText.startsWith('/'))} onBlur={handleBlur} onKeyDown={handleKey} data-placeholder="Список..."/></div>;
      case 'table': return <NotionTable data={block.content} onUpdate={v => onUpdate({content: v})}/>;
      case 'code': return <SeamlessIDE data={block.content} onUpdate={v => onUpdate({content: v})}/>;
      default: return <div className="py-1 outline-none text-[#37352f] dark:text-stone-200 leading-relaxed" contentEditable ref={ref} onPaste={handlePaste} onInput={(e) => setShowMenu(e.target.innerText.startsWith('/'))} onBlur={handleBlur} onKeyDown={handleKey} data-placeholder="Нажмите '/' для выбора команд..."/>;
    }
  };

  return (
    <div draggable onDragStart={onDragStart} onDragOver={onDragOver} onDrop={onDrop} className="group relative flex items-start gap-1 py-0.5 -ml-14 transition-colors">
      <div className="w-14 flex items-center justify-end opacity-0 group-hover:opacity-100 transition-opacity pt-1.5 pr-1 gap-0.5">
        <button onClick={() => setShowMenu(!showMenu)} className="p-0.5 hover:bg-stone-200 dark:hover:bg-stone-700 rounded text-stone-400 transition-colors" title="Добавить блок"><Plus size={15}/></button>
        <div className="p-0.5 hover:bg-stone-200 dark:hover:bg-stone-700 rounded text-stone-400 cursor-grab active:cursor-grabbing transition-colors" title="Перетащить"><GripVertical size={15}/></div>
        <button onClick={onRemove} className="p-0.5 hover:bg-stone-200 dark:hover:bg-stone-700 rounded text-stone-400 transition-colors" title="Удалить"><Trash2 size={15}/></button>
      </div>
      {showMenu && (
        <div className="absolute top-8 left-14 z-[60] w-64 bg-white dark:bg-[#202020] shadow-xl border border-stone-200 dark:border-stone-800 rounded-lg p-1 animate-in fade-in zoom-in-95 duration-100">
           <div className="px-3 py-1.5 text-xs font-semibold text-stone-500 uppercase">Базовые блоки</div>
           {BLOCK_TYPES.map(t => ( <button key={t.id} onClick={() => selectType(t.id)} className="w-full flex items-center gap-3 px-3 py-2 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-md text-left transition-colors"> <div className="p-1 bg-white dark:bg-stone-700 border border-stone-200 dark:border-stone-600 rounded text-stone-500"><t.icon size={16}/></div> <div className="text-sm font-medium text-[#37352f] dark:text-stone-200">{t.label}</div> </button> ))}
        </div>
      )}
      <div className="flex-1 min-w-0">{renderContent()}</div>
    </div>
  );
}

function NotionTable({ data, onUpdate }) {
  const getInitData = () => { try { return JSON.parse(data); } catch(e) { return { headers: ['Колонка 1', 'Колонка 2'], rows: [{ id: '1', cells: ['Значение', 'Значение'] }] }; } };
  const [table, setTable] = useState(getInitData);
  const save = (newTable) => { setTable(newTable); onUpdate(JSON.stringify(newTable)); };
  return (
    <div className="my-4 overflow-x-auto w-full group/table">
      <div className="flex gap-2 mb-2 opacity-0 group-hover/table:opacity-100 transition-opacity">
        <button onClick={() => save({ headers: [...table.headers, `Новая колонка`], rows: table.rows.map(r => ({ ...r, cells: [...r.cells, ''] })) })} className="text-xs bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 px-2 py-1 rounded text-stone-600 dark:text-stone-300 flex items-center gap-1"><Columns size={12}/> Столбец</button>
        <button onClick={() => save({ ...table, rows: [...table.rows, { id: Date.now().toString(), cells: Array(table.headers.length).fill('') }] })} className="text-xs bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 px-2 py-1 rounded text-stone-600 dark:text-stone-300 flex items-center gap-1"><Rows size={12}/> Строку</button>
      </div>
      <table className="w-full text-left border-collapse text-sm">
        <thead><tr>{table.headers.map((h, i) => <th key={i} className="border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/50 p-0 font-semibold text-stone-600 dark:text-stone-300 min-w-[120px]"><input defaultValue={h} onBlur={e => { const nh = [...table.headers]; nh[i] = e.target.value; save({...table, headers: nh}); }} className="w-full bg-transparent outline-none p-2" /></th>)}</tr></thead>
        <tbody>{table.rows.map(r => <tr key={r.id}>{r.cells.map((c, i) => <td key={i} className="border border-stone-200 dark:border-stone-700 p-0 hover:bg-stone-50 dark:hover:bg-stone-800/30 transition-colors"><input defaultValue={c} onBlur={e => { const nr = table.rows.map(x => x.id === r.id ? {...x, cells: x.cells.map((yc, yi) => yi === i ? e.target.value : yc)} : x); save({...table, rows: nr}); }} className="w-full bg-transparent outline-none p-2 text-[#37352f] dark:text-stone-200" placeholder="..." /></td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function SeamlessIDE({ data, onUpdate }) {
  const safeJson = (raw) => { try { const p = JSON.parse(raw); return (p && typeof p === 'object' && p.code !== undefined) ? p : { code: String(raw), language: 'HTML', viewMode: 'split', showConsole: false }; } catch(e) { return { code: String(raw), language: 'HTML', viewMode: 'split', showConsole: false }; } };
  const [s, setS] = useState(() => safeJson(data));
  const [logs, setLogs] = useState([]);
  const [isHovered, setIsHovered] = useState(false);
  const mermaidRef = useRef(null); const katexRef = useRef(null); const textRef = useRef(null);

  const up = (p) => { const n = { ...s, ...p }; if (p.language && p.language !== s.language) n.code = LANGUAGE_TEMPLATES[p.language] || ""; setS(n); onUpdate(JSON.stringify(n)); };

  useEffect(() => {
    if (textRef.current && (s.viewMode === 'code' || s.viewMode === 'split')) { textRef.current.style.height = 'auto'; textRef.current.style.height = textRef.current.scrollHeight + 'px'; }
    if ((s.viewMode === 'preview' || s.viewMode === 'split')) {
      if (s.language === 'Mermaid' && window.mermaid) { window.mermaid.initialize({ startOnLoad: true, theme: 'neutral' }); if (mermaidRef.current) window.mermaid.render('m-' + Math.random().toString(36).substr(2, 9), s.code).then(({ svg }) => { mermaidRef.current.innerHTML = svg; }).catch(() => {}); }
      else if (s.language === 'LaTeX' && window.katex && katexRef.current) window.katex.render(s.code, katexRef.current, { displayMode: true, throwOnError: false });
    }
  }, [s.code, s.language, s.viewMode]);

  const run = () => { const l = []; const old = console.log; console.log = (...a) => l.push({ c: a.join(' ') }); try { new Function(s.code)(); } catch(e) { l.push({ c: e.message }); } console.log = old; setLogs(l); up({showConsole: true}); };

  const renderPreview = () => {
    switch (s.language) {
      case 'HTML': return <iframe srcDoc={s.code} className={`w-full border-none bg-white ${s.viewMode === 'preview' ? 'min-h-[100px]' : 'min-h-[250px]'}`} />;
      case 'Mermaid': return <div ref={mermaidRef} className="p-8 w-full flex justify-center bg-white dark:bg-stone-900 overflow-auto" />;
      case 'LaTeX': return <div ref={katexRef} className="p-8 w-full text-center text-2xl bg-white dark:bg-stone-900" />;
      case 'Markdown': return <div className="p-8 w-full prose dark:prose-invert max-w-none bg-white dark:bg-stone-900"> {s.code.split('\n').map((l, i) => { if (l.startsWith('# ')) return <h1 key={i}>{l.substring(2)}</h1>; if (l.startsWith('> ')) return <blockquote key={i}>{l.substring(2)}</blockquote>; if (l.startsWith('* ')) return <li key={i}>{l.substring(2)}</li>; return <p key={i}>{l}</p>; })} </div>;
      default: return <div className="p-6 text-xs text-stone-400 text-center bg-white dark:bg-stone-900">Вывод {s.language}</div>;
    }
  };

  return (
    <div className={`group/ide relative w-full ${s.viewMode === 'preview' ? 'my-2' : 'my-6'}`} onMouseEnter={()=>setIsHovered(true)} onMouseLeave={()=>setIsHovered(false)}>
      <div className={`absolute top-2 left-2 right-2 flex justify-between z-50 pointer-events-none transition-opacity duration-200 ${isHovered ? 'opacity-100' : 'opacity-0'}`}>
        <div className="flex gap-1 pointer-events-auto bg-white dark:bg-stone-800 shadow-md border border-stone-200 dark:border-stone-700 rounded-md p-1">
          <button onClick={() => up({viewMode: 'code'})} className={`p-1.5 rounded text-xs flex items-center gap-1 ${s.viewMode === 'code' ? 'bg-stone-100 dark:bg-stone-700 font-semibold' : 'text-stone-500 hover:bg-stone-50'}`}><Code2 size={14}/> Код</button>
          <button onClick={() => up({viewMode: 'split'})} className={`p-1.5 rounded text-xs flex items-center gap-1 ${s.viewMode === 'split' ? 'bg-stone-100 dark:bg-stone-700 font-semibold' : 'text-stone-500 hover:bg-stone-50'}`}><Monitor size={14}/> Сплит</button>
          <button onClick={() => up({viewMode: 'preview'})} className={`p-1.5 rounded text-xs flex items-center gap-1 ${s.viewMode === 'preview' ? 'bg-stone-100 dark:bg-stone-700 font-semibold text-blue-500' : 'text-stone-500 hover:bg-stone-50'}`}><Eye size={14}/> Скрыть код</button>
        </div>
        <div className="flex gap-2 pointer-events-auto">
          <select value={s.language} onChange={e => up({language: e.target.value})} className="px-3 py-1 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-md shadow-md text-xs font-medium outline-none cursor-pointer">{LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}</select>
          {(s.language === 'JavaScript' || s.language === 'Python') && <button onClick={run} className="px-4 py-1 bg-blue-500 hover:bg-blue-600 text-white rounded-md shadow-md text-xs font-semibold flex items-center gap-1"><Play size={12} fill="currentColor"/> Run</button>}
        </div>
      </div>
      <div className={`w-full flex flex-col rounded-xl overflow-hidden ${s.viewMode === 'preview' ? 'border-none' : 'border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900'}`}>
        {(s.viewMode === 'code' || s.viewMode === 'split') && <textarea ref={textRef} className="w-full p-8 pt-14 bg-transparent text-[#eb5757] dark:text-emerald-400 font-mono text-sm outline-none resize-none selection:bg-blue-200 dark:selection:bg-blue-900" value={s.code} onChange={e => up({code: e.target.value})} spellCheck={false} placeholder="// Ваш код..."/>}
        {(s.viewMode === 'preview' || s.viewMode === 'split') && <div className={`w-full ${s.viewMode === 'split' ? 'border-t border-stone-200 dark:border-stone-800' : ''}`}>{renderPreview()}</div>}
        {s.showConsole && logs.length > 0 && <div className="bg-stone-900 text-stone-300 p-6 font-mono text-xs max-h-[300px] overflow-auto border-t border-stone-800"><div className="flex justify-between items-center mb-4 text-[10px] uppercase text-stone-500 font-bold"><span>Консоль</span><div className="flex gap-4"><button onClick={()=>setLogs([])} className="hover:text-white">Очистить</button><button onClick={()=>up({showConsole: false})} className="hover:text-red-400">Скрыть</button></div></div>{logs.map((l, i) => <div key={i} className="mb-1"><span className="text-blue-500 mr-2">&gt;</span>{l.c}</div>)}</div>}
      </div>
    </div>
  );
}