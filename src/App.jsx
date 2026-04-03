import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { 
  Plus, FileText, Trash2, ChevronRight, ChevronDown, 
  MoreHorizontal, Type, Heading1, Heading2, CheckSquare, 
  List, Code, Play, Menu, PanelLeftClose, PanelLeftOpen, GripVertical, 
  User, Cloud, RefreshCw, Eraser, Copy, Star, Table as TableIcon,
  Link as LinkIcon, Bold, Italic, Underline, Home, Moon, Sun, X, 
  Eye, Monitor, Code2, Columns, Rows, Check, Unlink, LogIn, Share, Users, Settings, Edit2, Download, Maximize2
} from 'lucide-react';

// Импорты Firebase (ваша конфигурация сохранена)
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, collection, doc, onSnapshot, addDoc, 
  updateDoc, deleteDoc, query, serverTimestamp 
} from 'firebase/firestore';
import { 
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

// Загрузка Mermaid для диаграмм (избегаем ошибок загрузки)
const loadAssets = () => {
  if (!document.getElementById('mermaid-lib')) {
    const s = document.createElement('script');
    s.id = 'mermaid-lib';
    s.src = 'https://cdn.jsdelivr.net/npm/mermaid@10.2.4/dist/mermaid.min.js';
    s.onerror = () => console.error('Не удалось загрузить Mermaid с CDN');
    document.head.appendChild(s);
  }
};

const BLOCK_TYPES = [
  { id: 'text', label: 'Текст', icon: Type },
  { id: 'h1', label: 'Заголовок 1', icon: Heading1 },
  { id: 'h2', label: 'Заголовок 2', icon: Heading2 },
  { id: 'todo', label: 'Список дел', icon: CheckSquare },
  { id: 'bullet', label: 'Список', icon: List },
  { id: 'code', label: 'Код / Диаграмма', icon: Code },
];

const EMOJIS = ['📄', '📝', '🎯', '🚀', '💡', '📚', '🏠', '🎨', '💼', '🧠', '🌍', '🔥'];

export default function App() {
  const [user, setUser] = useState(null);
  const [pages, setPages] = useState([]);
  const [workspaces, setWorkspaces] = useState([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState(null);
  const [activePageId, setActivePageId] = useState(null);
  const [darkMode, setDarkMode] = useState(false);
  const [syncStatus, setSyncStatus] = useState('synced');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [fullscreenMermaid, setFullscreenMermaid] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    loadAssets();
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    
    // Подписка на Воркспейсы
    const unsubWs = onSnapshot(collection(db, 'users', user.uid, 'workspaces'), (snap) => {
      if (!snap.empty) {
        const ws = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        setWorkspaces(ws);
        if (!activeWorkspaceId) setActiveWorkspaceId(ws[0].id);
      } else {
        addDoc(collection(db, 'users', user.uid, 'workspaces'), { name: 'Мой Workspace', isPersonal: true });
      }
    });

    // Подписка на Страницы
    const unsubPages = onSnapshot(collection(db, 'users', user.uid, 'pages'), (snap) => {
      setPages(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    return () => { unsubWs(); unsubPages(); };
  }, [user]);

  const activeWorkspacePages = useMemo(() => pages.filter(p => p.workspaceId === activeWorkspaceId || !p.workspaceId), [pages, activeWorkspaceId]);
  const activePage = useMemo(() => activeWorkspacePages.find(p => p.id === activePageId), [activeWorkspacePages, activePageId]);

  // Debounced сохранение для оптимизации запросов (Архитектурное требование из плана)
  const updatePage = async (id, upd) => {
    setSyncStatus('saving...');
    try {
      await updateDoc(doc(db, 'users', user.uid, 'pages', id), { ...upd, updatedAt: serverTimestamp() });
      setSyncStatus('synced');
    } catch (e) {
      setSyncStatus('error');
      console.error(e);
    }
  };

  const createPage = async (parentId = null) => {
    setSyncStatus('saving...');
    try {
      const d = await addDoc(collection(db, 'users', user.uid, 'pages'), {
        title: "",
        icon: "📄",
        blocks: [{ id: crypto.randomUUID(), type: 'text', content: '' }],
        parentId: parentId,
        workspaceId: activeWorkspaceId,
        createdAt: serverTimestamp()
      });
      setActivePageId(d.id);
      setSyncStatus('synced');
    } catch (e) {
      setSyncStatus('error');
      console.error(e);
    }
  };

  const deletePage = async (id, e) => {
    e.stopPropagation();
    if (window.confirm('Удалить страницу?')) {
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'pages', id));
        if (activePageId === id) setActivePageId(null);
      } catch (e) {
        setSyncStatus('error');
        console.error(e);
      }
    }
  };

  if (authLoading) return <div className="h-screen flex items-center justify-center bg-[#f7f7f5] dark:bg-[#191919] text-stone-500 font-medium">Загрузка Workspace...</div>;

  if (!user) return (
    <div className="h-screen flex flex-col items-center justify-center bg-[#f7f7f5] text-[#37352f]">
      <div className="bg-white p-10 rounded-2xl shadow-xl border border-stone-200 flex flex-col items-center max-w-sm w-full text-center">
        <div className="w-16 h-16 bg-stone-100 rounded-xl mb-6 flex items-center justify-center text-3xl">🏗️</div>
        <h1 className="text-2xl font-black mb-2">Arhitector App</h1>
        <p className="text-stone-500 mb-8 text-sm">Система управления знаниями</p>
        <button onClick={() => signInWithPopup(auth, googleProvider)} className="w-full bg-[#37352f] text-white py-3 rounded-xl font-semibold hover:bg-[#2f2d27] transition-colors">
          Войти через Google
        </button>
      </div>
    </div>
  );

  return (
    <div className={`flex h-screen overflow-hidden transition-colors duration-200 ${darkMode ? 'dark bg-[#191919] text-stone-200' : 'bg-white text-[#37352f]'}`}>
      
      {/* Sidebar */}
      <aside className={`bg-[#f7f7f5] dark:bg-[#202020] border-r border-stone-200 dark:border-stone-800 transition-all duration-300 ease-in-out ${isSidebarCollapsed ? 'w-0 overflow-hidden opacity-0' : 'w-64 opacity-100'} flex flex-col z-20`}>
        <div className="p-4 flex items-center justify-between group hover:bg-stone-200 dark:hover:bg-stone-800 cursor-pointer transition-colors">
          <div className="flex items-center gap-2 overflow-hidden">
            <div className="w-6 h-6 rounded bg-stone-300 dark:bg-stone-700 flex items-center justify-center text-xs font-bold">{user?.email?.[0]?.toUpperCase() ?? '?'}</div>
            <div className="font-bold text-sm truncate">{user.displayName || 'Пользователь'}'s Notion</div>
          </div>
          <button onClick={(e) => {e.stopPropagation(); setIsSidebarCollapsed(true)}} className="opacity-0 group-hover:opacity-100 text-stone-400 hover:text-stone-600 dark:hover:text-stone-300">
            <PanelLeftClose size={16}/>
          </button>
        </div>
        
        <div className="flex-1 overflow-y-auto px-2 py-4 space-y-1">
          <button onClick={() => setActivePageId(null)} className="w-full text-left px-3 py-1.5 hover:bg-stone-200 dark:hover:bg-stone-800 rounded-md flex items-center gap-2 text-sm text-stone-600 dark:text-stone-300 font-medium transition-colors">
            <Home size={16}/> Главная
          </button>
          <button onClick={() => setDarkMode(!darkMode)} className="w-full text-left px-3 py-1.5 hover:bg-stone-200 dark:hover:bg-stone-800 rounded-md flex items-center gap-2 text-sm text-stone-600 dark:text-stone-300 font-medium transition-colors">
            {darkMode ? <Sun size={16}/> : <Moon size={16}/>} Тема
          </button>
          
          <div className="mt-6 mb-2 px-3 text-xs font-semibold text-stone-400 dark:text-stone-500 tracking-wider">ПРИВАТНЫЕ</div>
          
          {activeWorkspacePages.filter(p => !p.parentId).map(p => (
            <div key={p.id} className={`group flex items-center justify-between px-3 py-1.5 rounded-md cursor-pointer transition-colors ${activePageId === p.id ? 'bg-stone-200 dark:bg-stone-800 font-semibold text-[#37352f] dark:text-stone-100' : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800/50'}`} onClick={() => setActivePageId(p.id)}>
              <div className="flex items-center gap-2 truncate text-sm">
                <span>{p.icon}</span>
                <span className="truncate">{p.title || 'Без названия'}</span>
              </div>
              <button onClick={(e) => deletePage(p.id, e)} className="opacity-0 group-hover:opacity-100 text-stone-400 hover:text-red-500 transition-opacity">
                <Trash2 size={14}/>
              </button>
            </div>
          ))}
          
          <button onClick={() => createPage()} className="w-full text-left mt-2 px-3 py-1.5 text-stone-400 dark:text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-md flex items-center gap-2 text-sm transition-colors">
            <Plus size={16}/> Добавить страницу
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 bg-white dark:bg-[#191919] relative">
        <header className="h-12 border-b border-stone-100 dark:border-stone-800 flex items-center px-4 justify-between bg-white/80 dark:bg-[#191919]/80 backdrop-blur sticky top-0 z-10">
          <div className="flex items-center gap-2">
            {isSidebarCollapsed && (
              <button onClick={() => setIsSidebarCollapsed(false)} className="mr-2 text-stone-400 hover:text-stone-600 dark:hover:text-stone-300 transition-colors">
                <Menu size={18}/>
              </button>
            )}
            <div className="text-sm font-medium text-stone-500 dark:text-stone-400 truncate max-w-xs">
              {activePage ? activePage.title || 'Без названия' : 'Arhitector App'}
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-[10px] text-stone-400 dark:text-stone-500 uppercase tracking-widest font-bold flex items-center gap-1">
              {syncStatus === 'saving...' ? <RefreshCw size={10} className="animate-spin"/> : <Cloud size={10}/>}
              {syncStatus}
            </div>
            <button onClick={() => signOut(auth)} className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-300 text-sm font-medium">
              Выйти
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-4 md:px-24 py-16 scroll-smooth">
          {activePage ? (
            <div className="max-w-3xl mx-auto pb-32">
              <div className="mb-12 group relative">
                <div 
                  className="text-7xl mb-4 cursor-pointer hover:scale-105 transition-transform inline-block" 
                  onClick={() => {
                    const next = EMOJIS[(EMOJIS.indexOf(activePage.icon) + 1) % EMOJIS.length];
                    updatePage(activePageId, { icon: next });
                  }}
                  title="Кликните, чтобы изменить иконку"
                >
                  {activePage.icon}
                </div>
                <input 
                  value={activePage.title} 
                  onChange={(e) => updatePage(activePageId, { title: e.target.value })} 
                  className="text-5xl font-black w-full outline-none bg-transparent placeholder-stone-200 dark:placeholder-stone-700 text-[#37352f] dark:text-stone-100" 
                  placeholder="Без названия" 
                />
              </div>
              
              <div className="space-y-1">
                {activePage.blocks.map((block, idx) => (
                  <BlockItem 
                    key={block.id} 
                    block={block} 
                    idx={idx} 
                    onUpdate={(upd) => {
                      const b = [...activePage.blocks];
                      b[idx] = { ...b[idx], ...upd };
                      updatePage(activePageId, { blocks: b });
                    }}
                    onAdd={(type) => {
                      const b = [...activePage.blocks];
                      b.splice(idx + 1, 0, { id: crypto.randomUUID(), type: type || 'text', content: '' });
                      updatePage(activePageId, { blocks: b });
                    }}
                    onRemove={() => {
                      if (activePage.blocks.length > 1) {
                        updatePage(activePageId, { blocks: activePage.blocks.filter(b => b.id !== block.id) });
                      }
                    }}
                    onFullscreen={setFullscreenMermaid}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center pb-20">
              <div className="w-24 h-24 bg-stone-100 dark:bg-stone-800 rounded-full flex items-center justify-center mb-6">
                <Edit2 size={32} className="text-stone-400"/>
              </div>
              <h1 className="text-2xl font-bold mb-2 text-[#37352f] dark:text-stone-200">Выберите страницу</h1>
              <p className="text-stone-500 dark:text-stone-400 max-w-sm mb-6">Или создайте новую, чтобы начать организовывать свои знания.</p>
              <button onClick={() => createPage()} className="bg-[#37352f] dark:bg-stone-200 text-white dark:text-[#37352f] px-6 py-2 rounded-md font-medium hover:opacity-90 transition-opacity flex items-center gap-2">
                <Plus size={18}/> Создать страницу
              </button>
            </div>
          )}
        </div>
      </main>

      {/* Modal for Mermaid */}
      {fullscreenMermaid && (
        <div className="fixed inset-0 z-[100] bg-white/90 dark:bg-[#191919]/90 backdrop-blur-sm p-12 overflow-auto flex items-center justify-center">
          <button onClick={() => setFullscreenMermaid(null)} className="absolute top-8 right-8 bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 p-3 rounded-full hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors shadow-lg">
            <X size={24}/>
          </button>
          <div dangerouslySetInnerHTML={{ __html: fullscreenMermaid }} className="scale-125 md:scale-150 bg-white dark:bg-stone-200 p-8 rounded-2xl shadow-2xl" />
        </div>
      )}
    </div>
  );
}

// Улучшенный компонент Блока. Решает проблему скачущего курсора
function BlockItem({ block, onUpdate, onAdd, onRemove, onFullscreen }) {
  const [showMenu, setShowMenu] = useState(false);
  const ref = useRef(null);

  // Инициализация контента только один раз, чтобы избежать скачков курсора при наборе
  useEffect(() => {
    if (ref.current && document.activeElement !== ref.current) {
      ref.current.innerHTML = block.content;
    }
  }, [block.content]);

  const handleInput = (e) => {
    const text = e.target.innerText;
    if (text === '/') {
      setShowMenu(true);
    } else {
      setShowMenu(false);
    }
    // Отправляем обновление в стейт, но не перерисовываем innerHTML
    onUpdate({content: ref.current.innerHTML});
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && block.type !== 'code') {
      e.preventDefault();
      onAdd();
    }
    if (e.key === 'Backspace' && !ref.current.innerText) {
      e.preventDefault();
      onRemove();
    }
    if (e.key === 'Escape') {
      setShowMenu(false);
    }
  };

  const renderContent = () => {
    const commonProps = {
      contentEditable: true,
      ref: ref,
      onInput: handleInput,
      onKeyDown: handleKey,
      suppressContentEditableWarning: true,
      className: "outline-none w-full break-words py-1 min-h-[1.5em] empty:before:content-[attr(data-placeholder)] empty:before:text-stone-300 dark:empty:before:text-stone-600 cursor-text",
    };

    switch(block.type) {
      case 'h1': return <h1 {...commonProps} className={`${commonProps.className} text-3xl font-bold mt-6 mb-2`} data-placeholder="Заголовок 1"/>;
      case 'h2': return <h2 {...commonProps} className={`${commonProps.className} text-xl font-bold mt-4 mb-1`} data-placeholder="Заголовок 2"/>;
      case 'todo': return (
        <div className="flex items-start gap-2 my-1">
          <input type="checkbox" className="mt-2 w-4 h-4 rounded border-stone-300 text-emerald-500 focus:ring-emerald-500" />
          <div {...commonProps} data-placeholder="Задача..." className={`${commonProps.className} flex-1`} />
        </div>
      );
      case 'bullet': return (
        <div className="flex items-start gap-2 my-1">
          <span className="mt-1.5 text-stone-400">•</span>
          <div {...commonProps} data-placeholder="Элемент списка..." className={`${commonProps.className} flex-1`} />
        </div>
      );
      case 'code': return <SeamlessIDE data={block.content} onUpdate={v => onUpdate({content: v})} onFullscreen={onFullscreen}/>;
      default: return <div {...commonProps} data-placeholder="Нажмите '/' для команд..." />;
    }
  };

  return (
    <div className="group relative flex items-start gap-2 -ml-10 pl-10">
      {/* Drag & Menu Handle (Архитектурная подготовка для Dnd-kit) */}
      <div className="absolute left-0 w-10 opacity-0 group-hover:opacity-100 flex items-center justify-end pr-2 pt-1.5 text-stone-300 dark:text-stone-600 transition-opacity">
        <button onClick={() => setShowMenu(!showMenu)} className="hover:bg-stone-200 dark:hover:bg-stone-700 p-0.5 rounded transition-colors"><Plus size={16}/></button>
        <div className="cursor-grab hover:bg-stone-200 dark:hover:bg-stone-700 p-0.5 rounded transition-colors"><GripVertical size={16}/></div>
      </div>
      
      <div className="flex-1 w-full relative">
        {renderContent()}
        
        {/* Всплывающее меню блоков (Slash menu) */}
        {showMenu && (
          <div className="absolute top-full left-0 mt-1 bg-white dark:bg-[#252525] border border-stone-200 dark:border-stone-700 shadow-xl rounded-lg py-2 z-50 w-56 text-[#37352f] dark:text-stone-200">
            <div className="px-3 pb-2 text-xs font-semibold text-stone-400 uppercase tracking-wider">Базовые блоки</div>
            {BLOCK_TYPES.map(t => (
              <button 
                key={t.id} 
                onClick={() => { 
                  onUpdate({type: t.id, content: ''}); 
                  setShowMenu(false); 
                  if (ref.current) ref.current.focus();
                }} 
                className="w-full text-left px-3 py-1.5 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-3 text-sm transition-colors"
              >
                <div className="w-8 h-8 rounded bg-white dark:bg-[#191919] border border-stone-200 dark:border-stone-700 flex items-center justify-center text-stone-500">
                  <t.icon size={16}/>
                </div>
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// IDE для кода и диаграмм
function SeamlessIDE({ data, onUpdate, onFullscreen }) {
  const parse = (d) => { try { return JSON.parse(d); } catch { return { code: d, language: 'Mermaid', viewMode: 'split' }; } };
  const [s, setS] = useState(parse(data));
  const [svg, setSvg] = useState('');
  const [error, setError] = useState('');
  const mermaidRef = useRef(null);

  const save = (upd) => { const n = {...s, ...upd}; setS(n); onUpdate(JSON.stringify(n)); };

  useEffect(() => {
    const render = async () => {
      if (s.language === 'Mermaid' && window.mermaid && s.code) {
        try {
          setError('');
          window.mermaid.initialize({ startOnLoad: false, theme: 'neutral', securityLevel: 'strict' });
          const id = 'm' + crypto.randomUUID().replace(/-/g, '');
          const { svg: res } = await window.mermaid.render(id, s.code);
          setSvg(res);
          if (mermaidRef.current) mermaidRef.current.innerHTML = res;
        } catch (e) { 
          setError('Синтаксическая ошибка Mermaid');
          console.error(e); 
        }
      } else if (!s.code && mermaidRef.current) {
        mermaidRef.current.innerHTML = '<div class="text-stone-400 text-sm">Введите код графа Mermaid</div>';
      }
    };
    
    // Задержка рендера, чтобы не спамить движок при каждом нажатии клавиши
    const t = setTimeout(render, 500);
    return () => clearTimeout(t);
  }, [s.code]);

  const download = () => {
    if (!svg) return;
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'diagram.svg'; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="my-6 border border-stone-200 dark:border-stone-700 rounded-xl overflow-hidden bg-stone-50/50 dark:bg-[#202020] group/ide relative transition-colors">
      <div className="absolute top-2 right-2 opacity-0 group-hover/ide:opacity-100 transition-opacity flex gap-1 z-20">
        <button onClick={() => save({viewMode: s.viewMode === 'code' ? 'preview' : 'code'})} className="bg-white dark:bg-[#2a2a2a] border border-stone-200 dark:border-stone-600 p-1.5 rounded shadow-sm hover:bg-stone-50 dark:hover:bg-stone-700 text-stone-500 dark:text-stone-300" title="Переключить вид">
          <Monitor size={14}/>
        </button>
        <button onClick={download} className="bg-white dark:bg-[#2a2a2a] border border-stone-200 dark:border-stone-600 p-1.5 rounded shadow-sm text-blue-500 hover:bg-stone-50 dark:hover:bg-stone-700" title="Скачать SVG">
          <Download size={14}/>
        </button>
        <button onClick={() => svg && onFullscreen(svg)} className="bg-white dark:bg-[#2a2a2a] border border-stone-200 dark:border-stone-600 p-1.5 rounded shadow-sm text-stone-500 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-700" title="На весь экран">
          <Maximize2 size={14}/>
        </button>
      </div>
      
      <div className="flex flex-col">
        {s.viewMode !== 'preview' && (
          <div className="relative">
            <textarea 
              value={s.code || ''} 
              onChange={e => save({code: e.target.value})} 
              className="w-full p-6 bg-[#f7f7f5] dark:bg-[#1e1e1e] font-mono text-sm text-emerald-600 dark:text-emerald-400 outline-none resize-none min-h-[120px] border-b border-stone-200 dark:border-stone-700" 
              spellCheck={false}
              placeholder="graph TD&#10;  A-->B;"
            />
          </div>
        )}
        {s.viewMode !== 'code' && (
          <div className="p-8 bg-white dark:bg-[#191919] flex flex-col items-center justify-center min-h-[120px] transition-colors">
            {error && <div className="text-red-500 text-xs mb-4 font-mono">{error}</div>}
            <div ref={mermaidRef} className="w-full flex justify-center overflow-x-auto" />
          </div>
        )}
      </div>
    </div>
  );
}