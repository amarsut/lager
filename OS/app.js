// app.js - AutoGrid Edition (Beta/Premium UX)

const { useState, useEffect, useMemo, useRef, useCallback, memo } = React;

// --- 1. FIREBASE ---
const firebaseConfig = {
    apiKey: "AIzaSyDwCQkUl-je3L3kF7EuxRC6Dm6Gw2N0nJw",
    authDomain: "planerare-f6006.firebaseapp.com",
    projectId: "planerare-f6006",
    storageBucket: "planerare-f6006.firebasestorage.app",
    messagingSenderId: "360462069749",
    appId: "1:360462069749:web:c754879f3f75d5ef3cbabc"
};

if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

// AKTIVERA OFFLINE-STÖD
db.settings({ cacheSizeBytes: firebase.firestore.CACHE_SIZE_UNLIMITED, merge: true });
db.enablePersistence({ synchronizeTabs: false }).catch(err => {
    console.warn("Offline persistence failed:", err.code);
});

const auth = firebase.auth();
window.db = db;
window.firebase = firebase;

// --- 2. GLOBALA KOMPONENTER ---
window.Icon = memo(({ name, size = 18, className = "" }) => (
    <span className={`inline-flex items-center justify-center ${className}`} style={{ width: size, height: size }}>
        <i data-lucide={name} style={{ width: '100%', height: '100%' }}></i>
    </span>
));

const HexLogo = memo(({ className = "", iconColor = "fill-zinc-900 dark:fill-white" }) => (
    <svg viewBox="0 0 100 100" className={`drop-shadow-[0_0_15px_rgba(249,115,22,0.4)] ${className}`}>
        <polygon points="50,5 90,27 90,73 50,95 10,73 10,27" fill="none" stroke="#f97316" strokeWidth="3" opacity="0.6"/>
        <polygon points="50,12 83,31 83,69 50,88 17,69 17,31" fill="none" stroke="#f97316" strokeWidth="1" opacity="0.3"/>
        <path d="M50 25 L28 75 L40 75 L50 50 L60 75 L72 75 Z" className={`${iconColor} transition-colors duration-300`} />
        <path d="M35 60 L65 60" stroke="#f97316" strokeWidth="5" strokeLinecap="round" />
    </svg>
));

const SplashScreen = memo(() => (
    <div className="fixed inset-0 bg-zinc-50 dark:bg-zinc-950 flex items-center justify-center z-[9999] animate-out fade-out zoom-out-95 duration-500 fill-mode-forwards pointer-events-none transition-colors">
        <div className="flex flex-col items-center">
            <div className="w-24 h-24 flex items-center justify-center mb-6 animate-[pulse_2s_ease-in-out_infinite]">
                <HexLogo className="w-20 h-20" />
            </div>
            <h1 className="text-zinc-900 dark:text-white font-black uppercase tracking-[0.25em] text-lg flex items-center">
                AUTO<span className="text-orange-500 font-light">GRID</span>
            </h1>
            <div className="mt-8 w-40 h-1 bg-black/10 dark:bg-white/5 rounded-full overflow-hidden relative">
                <div className="absolute inset-y-0 left-0 bg-gradient-to-r from-orange-600 to-orange-400 animate-[loading_1.5s_ease-in-out_infinite] w-1/2 rounded-full"></div>
            </div>
            <p className="mt-4 text-[8px] font-black text-zinc-500 uppercase tracking-widest animate-pulse">Initializing_Core_Systems...</p>
        </div>
    </div>
));

// UNIVERSAL-MENYN FÖR DATAHÄMTNING
window.AutoSearchMenu = React.memo(({ regnr, variant = 'icon', onSearchStart }) => {
    const [isOpen, setIsOpen] = React.useState(false);
    const [isSearching, setIsSearching] = React.useState(false);
    const menuRef = React.useRef(null);

    React.useEffect(() => {
        const handleClickOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) setIsOpen(false);
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    React.useEffect(() => {
        const handleDone = (event) => {
            if (event.data && ['Car.info_Extension', 'Oljemagasinet_Extension', 'Transportstyrelsen_Extension', 'Biluppgifter.se', 'AutoSearch_Extension', 'KOMBINERAD DATA'].includes(event.data.source)) {
                setIsSearching(false);
            }
        };
        window.addEventListener('message', handleDone);
        return () => window.removeEventListener('message', handleDone);
    }, []);

    const handleSearch = (engine) => {
        if (!regnr || String(regnr).replace(/\s+/g, '').length < 4) {
            alert("Ange ett giltigt registreringsnummer först!");
            return;
        }
        setIsOpen(false);
        setIsSearching(true);
        if (onSearchStart) onSearchStart();

        window.postMessage({ action: 'BMG_REMOTE_SEARCH', regnr: regnr.replace(/\s+/g, ''), engine: engine }, '*');
        setTimeout(() => setIsSearching(false), 15000);
    };

    const engines = [
        { id: 'combo-ci-om', label: 'Smart Sökning (CI+OM)', icon: 'zap', color: 'text-orange-500' },
        { id: 'combo', label: 'Smart Sökning (BU+OM)', icon: 'zap', color: 'text-blue-500' },
        { id: 'ci', label: 'Car.info', icon: 'file-text', color: 'text-zinc-600 dark:text-zinc-300' },
        { id: 'bu', label: 'Biluppgifter', icon: 'book', color: 'text-zinc-600 dark:text-zinc-300' },
        { id: 'ts', label: 'Transportstyrelsen', icon: 'shield', color: 'text-zinc-600 dark:text-zinc-300' },
        { id: 'om', label: 'Oljemagasinet', icon: 'droplet', color: 'text-zinc-600 dark:text-zinc-300' }
    ];

    const isFull = variant === 'full';

    return (
        <div className={`relative ${isFull ? 'w-full' : 'h-full flex items-stretch'}`} ref={menuRef}>
            {isFull ? (
                <button 
                    type="button"
                    onClick={(e) => { e.stopPropagation(); !isSearching && setIsOpen(!isOpen); }}
                    disabled={isSearching}
                    className={`w-full h-10 md:h-12 rounded-xl flex items-center justify-center gap-2 transition-all group shadow-sm active:scale-95 min-w-0 border ${isSearching ? 'bg-orange-100 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400 border-orange-300 dark:border-orange-500/50' : 'bg-orange-50 dark:bg-white/5 border-orange-200 dark:border-orange-500/20 hover:border-orange-400 dark:hover:border-orange-500/40 hover:bg-orange-100 dark:hover:bg-orange-500/10 text-orange-600 dark:text-orange-400'}`}
                >
                    {isSearching ? <window.Icon name="loader-2" size={14} className="animate-spin text-orange-500 shrink-0" /> : <window.Icon name="zap" size={14} className="text-orange-500 group-hover:scale-110 transition-transform shrink-0" />}
                    <span className="text-[10px] md:text-[11px] font-black uppercase tracking-widest truncate">
                        {isSearching ? 'Hämtar data...' : 'Hämta Fordonsdata'}
                    </span>
                </button>
            ) : (
                <button 
                    type="button"
                    onClick={(e) => { e.stopPropagation(); !isSearching && setIsOpen(!isOpen); }}
                    disabled={isSearching}
                    title="Hämta fordonsdata"
                    className={`shrink-0 w-12 h-full min-h-[42px] rounded-lg lg:rounded-xl flex items-center justify-center transition-all border shadow-sm ${isSearching ? 'bg-orange-50 dark:bg-orange-500/20 text-orange-500 border-orange-200 dark:border-orange-500/30' : 'bg-zinc-100 dark:bg-white/5 border-zinc-200 dark:border-white/10 hover:bg-orange-50 dark:hover:bg-orange-500/10 hover:text-orange-500 hover:border-orange-200 dark:hover:border-orange-500/30 text-zinc-500'}`}
                >
                    {isSearching ? <window.Icon name="loader-2" size={16} className="animate-spin" /> : <window.Icon name="zap" size={16} />}
                </button>
            )}

            {isOpen && (
                <div className={`absolute top-full mt-2 ${isFull ? 'left-0 right-0 w-full' : 'right-0 w-56'} bg-white/95 dark:bg-[#1e293b]/95 backdrop-blur-xl border border-zinc-200 dark:border-white/10 shadow-2xl rounded-xl overflow-hidden animate-in fade-in slide-in-from-top-2 z-[9999] p-1.5`}>
                    {engines.map(eng => (
                        <button 
                            key={eng.id} type="button" onClick={(e) => { e.stopPropagation(); handleSearch(eng.id); }}
                            className="flex items-center gap-3 w-full text-left px-3 py-2.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-white/5 transition-colors group"
                        >
                            <window.Icon name={eng.icon} size={14} className={`${eng.color} group-hover:scale-110 transition-transform`} />
                            <span className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 tracking-wider uppercase">{eng.label}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
});

// NY STRUKTUR: Grupperad navigering för bättre översikt och kortare namn
const NAV_GROUPS = [
    {
        title: 'Dagligt Arbete',
        items: [
            { id: 'DASHBOARD', icon: 'grid', label: 'Dashboard' },
            { id: 'PROGNOS', icon: 'inbox', label: 'Prognos' },
            { id: 'CALENDAR', icon: 'calendar', label: 'Kalender' }
        ]
    },
    {
        title: 'Register',
        items: [
            { id: 'CUSTOMERS', icon: 'users', label: 'Kunder' },
            { id: 'LAGER', icon: 'package', label: 'Lager' },
            { id: 'SERVICE_PROTOKOLL', icon: 'clipboard', label: 'Serviceprotokoll', url: 'https://amarsut.github.io/lager/serviceprotokoll.html?sidebar=true' }
        ]
    },
    {
        title: 'System & Analys',
        items: [
            { id: 'STATISTICS', icon: 'bar-chart-2', label: 'Statistik' },
            { id: 'REFERENCE', icon: 'folder', label: 'Dokument' },
            { id: 'OIL_SUPPLY', icon: 'droplet', label: 'Oljestatus' },
            { id: 'CHAT', icon: 'message-square', label: 'Chatt', mobileHide: true },
            { id: 'GAMES', icon: 'gamepad-2', label: 'Tidsfördriv' }
        ]
    }
];

// --- 3. HUVUDAPPLIKATION (App) ---
const App = () => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [appReady, setAppReady] = useState(false);
    const [defaultView, setDefaultView] = useState(() => localStorage.getItem('sys_default_view') || 'DASHBOARD');
    const [view, setView] = useState(() => {
        const hashView = window.location.hash.replace('#', '').split('/')[0].toUpperCase();
        const validViews = ['DASHBOARD', 'PROGNOS', 'STATISTICS', 'CALENDAR', 'NEW_JOB', 'CUSTOMERS', 'OIL_SUPPLY', 'CHAT', 'LAGER', 'GARAGE', 'REFERENCE', 'SETTINGS'];
        if (validViews.includes(hashView)) return hashView;
        return sessionStorage.getItem('autogrid_last_view') || localStorage.getItem('sys_default_view') || 'DASHBOARD';
    });

    useEffect(() => {
        localStorage.setItem('sys_default_view', defaultView);
    }, [defaultView]);
    const [viewParams, setViewParams] = useState(null);
    const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth > 1300);
    const [activeFilter, setActiveFilter] = useState('BOKAD');
    const [globalSearch, setGlobalSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState(''); // NY RAD
    const [allJobs, setAllJobs] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem('ag_jobs_cache_v1') || '[]');
        } catch (e) {
            return [];
        }
    });

    // NY EFFECT: Uppdaterar sökningen först när du slutat skriva i 250ms
    useEffect(() => {
        const timer = setTimeout(() => setDebouncedSearch(globalSearch), 250);
        return () => clearTimeout(timer);
    }, [globalSearch]);
    const [editingJob, setEditingJob] = useState(null);
    const [allLagerItems, setAllLagerItems] = useState([]);
    const [allNotes, setAllNotes] = useState([]);
    const [isDark, setIsDark] = useState(() => localStorage.getItem('sys_theme') === 'dark');
    const [isNightLight, setIsNightLight] = useState(() => localStorage.getItem('sys_nightlight') === 'true');
    const [isPrivacyMode, setIsPrivacyMode] = useState(() => localStorage.getItem('sys_privacy_mode') === 'true');
    const [enableJobLimit, setEnableJobLimit] = useState(() => localStorage.getItem('sys_job_limit') !== 'false');

    useEffect(() => {
        localStorage.setItem('sys_job_limit', enableJobLimit);
    }, [enableJobLimit]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [chatUnreadCount, setChatUnreadCount] = useState(0);
    const [systemUnreadCount, setSystemUnreadCount] = useState(0);
    const hasUnread = unreadCount > 0;
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [chatInitialTab, setChatInitialTab] = useState('chat');

    useEffect(() => {
        document.title = unreadCount > 0 ? `(${unreadCount}) AutoGrid` : 'AutoGrid';
    }, [unreadCount]);
    const [isOnline, setIsOnline] = useState(navigator.onLine);
    const [wasteResetDate, setWasteResetDate] = useState(() => localStorage.getItem('sys_waste_oil_reset') || '2025-11-22');
    const [wasteOilOffset, setWasteOilOffset] = useState(() => parseFloat(localStorage.getItem('sys_waste_oil_offset')) || 0);
    const [wasteOilHistory, setWasteOilHistory] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem('sys_waste_oil_history') || '[]');
        } catch (e) {
            return [];
        }
    });
        const [isSpotlightOpen, setIsSpotlightOpen] = useState(false);
    const [globalVehicle, setGlobalVehicle] = useState(null);
    const [deferredInstallPrompt, setDeferredInstallPrompt] = useState(null);

    useEffect(() => {
        const onBeforeInstall = (e) => {
            window.__deferredPwaInstall = e;
            setDeferredInstallPrompt(e);
        };

        const onAppInstalled = () => {
            window.__deferredPwaInstall = null;
            setDeferredInstallPrompt(null);
        };
        window.addEventListener('beforeinstallprompt', onBeforeInstall);
        window.addEventListener('appinstalled', onAppInstalled);
        return () => {
            window.removeEventListener('beforeinstallprompt', onBeforeInstall);
            window.removeEventListener('appinstalled', onAppInstalled);
        };
    }, []);

    useEffect(() => {
        window.triggerPwaInstall = async () => {
            const promptEvent = deferredInstallPrompt || window.__deferredPwaInstall;
            if (!promptEvent || typeof promptEvent.prompt !== 'function') return false;
            promptEvent.prompt();
            await promptEvent.userChoice.catch(() => null);
            window.__deferredPwaInstall = null;
            setDeferredInstallPrompt(null);
            return true;
        };
    }, [deferredInstallPrompt]);

    // Tvingar scroll-containern till toppen varje gång 'view' ändras
    useEffect(() => {
        const scrollArea = document.getElementById('main-scroll-area');
        if (scrollArea) {
            scrollArea.scrollTo({ top: 0, behavior: 'instant' });
        }
    }, [view]);

    useEffect(() => {
        localStorage.setItem('sys_nightlight', isNightLight);
    }, [isNightLight]);

    useEffect(() => {
        localStorage.setItem('sys_privacy_mode', isPrivacyMode);
        document.documentElement.classList.toggle('privacy-mode', isPrivacyMode);
    }, [isPrivacyMode]);

    // AUTOMATISK UTLOGGNING
    useEffect(() => {
        if (!user) return;
        let timeoutId;
        const INACTIVITY_LIMIT = 15 * 60 * 1000; // 15 min

        const resetTimer = () => {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => {
                auth.signOut();
                console.log("Automatiskt utloggad pga inaktivitet.");
            }, INACTIVITY_LIMIT);
        };

        const events = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'];
        events.forEach(event => document.addEventListener(event, resetTimer, { passive: true }));
        resetTimer();

        return () => {
            clearTimeout(timeoutId);
            events.forEach(event => document.removeEventListener(event, resetTimer));
        };
    }, [user]);

    useEffect(() => {
        window.openVehicleProfile = (regnr, highlightId = null) => setGlobalVehicle({ regnr, highlightId });
    }, []);

    useEffect(() => {
        if (!user || !('Notification' in window) || !('serviceWorker' in navigator) || !firebase.messaging) return;

        let unsubscribeOnMessage = null;

        const setupPush = async () => {
            try {
                const permission = await Notification.requestPermission();
                if (permission !== 'granted') return;

                const regs = await navigator.serviceWorker.getRegistrations();
                for (const r of regs) {
                    const scriptURL = r.active?.scriptURL || r.waiting?.scriptURL || r.installing?.scriptURL || '';
                    if (scriptURL.includes('firebase-messaging-sw.js')) {
                        await r.unregister();
                    }
                }

                const reg = await navigator.serviceWorker.register('./sw.js');
                reg.update().catch(() => {});

                if (!reg.active) {
                    const sw = reg.installing || reg.waiting;
                    if (sw) {
                        await new Promise(resolve => {
                            sw.addEventListener('statechange', () => {
                                if (sw.state === 'activated') resolve();
                            });
                        });
                    }
                }

                const messaging = firebase.messaging();
                const token = await messaging.getToken({
                    vapidKey: 'BNEvMS4mD4UQOPh87eCe-6GV8_gkHTmsNEIe2WHscU3kwdFmt9bc-j5ZLNNp4u9-4OEHsW3C_ik28m9P5YKGoKo',
                    serviceWorkerRegistration: reg
                });

                if (token) {
                    const lastToken = localStorage.getItem('autogrid_last_fcm_token');
                    if (lastToken && lastToken !== token) {
                        await db.collection('fcmTokens').doc(lastToken).delete().catch(() => {});
                    }
                    localStorage.setItem('autogrid_last_fcm_token', token);

                    await db.collection('fcmTokens').doc(token).set({
                        token,
                        uid: user.uid || 'operator',
                        email: user.email || '',
                        updatedAt: new Date().toISOString()
                    }, { merge: true });
                }

                unsubscribeOnMessage = messaging.onMessage((payload) => {
                    const d = payload.data || {};
                    const title = d.title || 'Chatt';
                    const body = d.body || 'Nytt meddelande';
                    if (Notification.permission === 'granted') {
                        const n = new Notification(title, {
                            body,
                            tag: d.tag || `autogrid-${Date.now()}`
                        });
                        n.onclick = () => {
                            window.focus();
                            if (d.url) window.location.href = d.url;
                            n.close();
                        };
                    }
                });
            } catch (err) {
                console.warn('Push-registrering misslyckades:', err);
            }
        };

        if (window.__autogridPushInitialized) return;
        window.__autogridPushInitialized = true;
        let isMounted = true;
        setupPush().then(() => {
            if (!isMounted && typeof unsubscribeOnMessage === 'function') {
                unsubscribeOnMessage();
            }
        });

        return () => {
            isMounted = false;
            if (typeof unsubscribeOnMessage === 'function') {
                unsubscribeOnMessage();
            }
        };
    }, [user?.uid]);

    // DEN GLOBALA HJÄRNAN FÖR FORDONSDATA
    useEffect(() => {
        const handleGlobalData = (event) => {
            const fordonData = event.data;
            if (fordonData && ['Car.info_Extension', 'Oljemagasinet_Extension', 'Transportstyrelsen_Extension', 'Biluppgifter.se', 'AutoSearch_Extension', 'KOMBINERAD DATA'].includes(fordonData.source)) {
                
                const rawReg = String(fordonData.regnr || '').toUpperCase().trim();
                const cleanReg = rawReg.replace(/\s+/g, '');
                if (!cleanReg) return;

                const isValid = (val) => val && String(val).trim() !== '' && String(val).toUpperCase() !== 'SAKNAS' && String(val) !== '-';
                
                // 1. Läs in befintlig data för att kunna skydda bra data från att skrivas över av sämre källor
                let existing = {};
                try { existing = JSON.parse(localStorage.getItem('os_vehicle_cache') || '{}')[cleanReg] || {}; } catch(e) {}
                
                // 2. Är källan "stark" gällande motor/olja?
                const isStrongSource = ['AutoSearch_Extension', 'KOMBINERAD DATA', 'Oljemagasinet_Extension'].includes(fordonData.source);

                const specUpdates = {};

                // 3. SMART UPPDATERING: Skriv bara över om källan är stark, eller om fältet tidigare var tomt!
                if (isValid(fordonData.motorkod) && (!existing.engine || isStrongSource)) specUpdates.engine = String(fordonData.motorkod);
                if (isValid(fordonData.effekt)) specUpdates.effekt = String(fordonData.effekt);
                if (isValid(fordonData.oljevolym) && (!existing.oil || isStrongSource)) specUpdates.oil = String(fordonData.oljevolym).includes('l') ? String(fordonData.oljevolym) : `${fordonData.oljevolym} l`;
                
                // NYTT: Fångar upp Oljetyp!
                if (isValid(fordonData.oljetyp) && (!existing.oil_type || isStrongSource)) specUpdates.oil_type = String(fordonData.oljetyp);
                
                if (isValid(fordonData.miltal) && (!existing.mileage || isStrongSource)) specUpdates.mileage = String(fordonData.miltal);
                if (isValid(fordonData.årsmodell) || isValid(fordonData.arsmodell)) specUpdates.year = String(fordonData.årsmodell || fordonData.arsmodell);
                if (isValid(fordonData.vin)) specUpdates.vin = String(fordonData.vin);
                if (isValid(fordonData.bilmodell) && (!existing.model || isStrongSource)) specUpdates.model = String(fordonData.bilmodell);
                
                // Transportstyrelsens tekniska data (Dessa skrivs alltid över då de anses vara "facit")
                if (isValid(fordonData.forsta_reg)) specUpdates.first_reg = String(fordonData.forsta_reg);
                if (isValid(fordonData.fordonsstatus)) specUpdates.ts_status = String(fordonData.fordonsstatus);
                if (isValid(fordonData.besiktning_senast)) specUpdates.ts_inspection = String(fordonData.besiktning_senast);
                if (isValid(fordonData.växellåda)) specUpdates.ts_gearbox = String(fordonData.växellåda);
                if (isValid(fordonData.drivmedel)) specUpdates.ts_fuel = String(fordonData.drivmedel);

                if (Object.keys(specUpdates).length > 0) {
                    specUpdates.updatedAt = new Date().toISOString();
                    
                    // Spara till den lokala cachen blixtsnabbt
                    try {
                        const cache = JSON.parse(localStorage.getItem('os_vehicle_cache') || '{}');
                        cache[cleanReg] = { ...(cache[cleanReg] || {}), ...specUpdates };
                        localStorage.setItem('os_vehicle_cache', JSON.stringify(cache));
                    } catch(e) {}

                    // Spara permanent till databasen
                    if (window.db) {
                        window.db.collection('vehicleSpecs').doc(cleanReg).set(specUpdates, { merge: true }).catch(()=>{});
                    }
                }
            }
        };

        window.addEventListener('message', handleGlobalData);
        return () => window.removeEventListener('message', handleGlobalData);
    }, []);

    const triggerHaptic = useCallback(() => {
        if (window.navigator && window.navigator.vibrate) window.navigator.vibrate(12);
    }, []);

    useEffect(() => {
        const handleOpenSpotlight = () => setIsSpotlightOpen(true);
        const handleCmdK = (e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'f') {
                e.preventDefault();
                setIsSpotlightOpen(true);
            }
        };

        window.addEventListener('open-spotlight', handleOpenSpotlight);
        window.addEventListener('keydown', handleCmdK);
        return () => {
            window.removeEventListener('open-spotlight', handleOpenSpotlight);
            window.removeEventListener('keydown', handleCmdK);
        };
    }, []);

    // CSS INJECTION & THEME
    useEffect(() => {
        const root = document.documentElement;
        root.style.setProperty('--brand-primary', '#f97316');

        // Tvingar både body och html att anta rätt bakgrundsfärg för att undvika färg-läckage (t.ex. orange overscroll i iOS)
        if (isDark) {
            root.classList.add('dark');
            localStorage.setItem('sys_theme', 'dark');
            document.body.style.backgroundColor = '#09090b';
            document.documentElement.style.backgroundColor = '#09090b';
        } else {
            root.classList.remove('dark');
            localStorage.setItem('sys_theme', 'light');
            document.body.style.backgroundColor = '#fafafa'; 
            document.documentElement.style.backgroundColor = '#fafafa';
        }

        // Tvingar iOS Safari och Android Chrome att sätta app-ramen till exakt rätt färg
        let meta = document.querySelector('meta[name="theme-color"]');
        if (!meta) {
            meta = document.createElement('meta');
            meta.name = 'theme-color';
            document.head.appendChild(meta);
        }
        meta.content = isDark ? '#09090b' : '#fafafa';

        let styleTag = document.getElementById('dynamic-theme-style');
        if (!styleTag) {
            styleTag = document.createElement('style');
            styleTag.id = 'dynamic-theme-style';
            document.head.appendChild(styleTag);
        }

        styleTag.innerHTML = `
            /* Bombsäker override för Android & iOS bottenyta */
            html, body, #root { 
                background-color: ${isDark ? '#09090b' : '#fafafa'} !important; 
                min-height: 100vh;
                min-height: 100dvh;
                touch-action: manipulation; /* Eliminerar 300ms klick-fördröjning på mobila enheter */
            }
            
            @keyframes loading { 0% { transform: translateX(-100%); } 100% { transform: translateX(200%); } }
            input::-webkit-outer-spin-button, input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
            input[type=number] { -moz-appearance: textfield; }
            input:focus, select:focus, textarea:focus { outline: none !important; box-shadow: none !important; }
            
            /* Snygga Custom Scrollbars */
            ::-webkit-scrollbar { width: 6px; height: 6px; }
            ::-webkit-scrollbar-track { background: transparent; }
            ::-webkit-scrollbar-thumb { background: rgba(156, 163, 175, 0.3); border-radius: 10px; }
            .dark ::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.1); }
            ::-webkit-scrollbar-thumb:hover { background: rgba(249, 115, 22, 0.5); }
            
            .mobile-nav-btn { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; flex: 1; height: 100%; transition: all 0.2s; border: none; background: transparent; }
            .mobile-nav-label { font-size: 8px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.1em; transition: color 0.3s; }
            .cv-card { content-visibility: auto; contain-intrinsic-size: 0 150px; }
            .privacy-mode .sensitive-data { filter: blur(6px); user-select: none; transition: filter 0.2s ease; }
            .privacy-mode .sensitive-data:hover { filter: blur(0); }
        `;
    }, [isDark]);

    // DATA FETCHING
    useEffect(() => {
        if (!user) return;
        ['chat', 'ai', 'system'].forEach(t => {
            if (!localStorage.getItem(`autogrid_last_read_${t}`)) {
                localStorage.setItem(`autogrid_last_read_${t}`, String(Date.now()));
            }
        });

        const getMsgTab = (msg) => {
            if (msg.sender === 'AutoGrid_AI' || msg.isAiTrigger) return 'ai';
            if (msg.sender === 'AutoGrid_System' || msg.isSystem) return 'system';
            return 'chat';
        };

        const getMsgTime = (msg) => {
            const t = msg.timestamp || msg.createdAt;
            if (!t) return 0;
            if (typeof t.toMillis === 'function') return t.toMillis();
            if (typeof t.seconds === 'number') return t.seconds * 1000;
            if (typeof t === 'number') return t;
            const parsed = Date.parse(t);
            return Number.isNaN(parsed) ? 0 : parsed;
        };

        let latestMsgs = [];

        const recalcUnread = () => {
            const lastRead = {
                chat: parseInt(localStorage.getItem('autogrid_last_read_chat') || '0', 10),
                ai: parseInt(localStorage.getItem('autogrid_last_read_ai') || '0', 10),
                system: parseInt(localStorage.getItem('autogrid_last_read_system') || '0', 10)
            };
            let chatCount = 0;
            let sysCount = 0;
            latestMsgs.forEach(msg => {
                const tab = getMsgTab(msg);
                if (getMsgTime(msg) > lastRead[tab]) {
                    if (tab === 'system') sysCount += 1;
                    else chatCount += 1;
                }
            });
            setChatUnreadCount(chatCount);
            setSystemUnreadCount(sysCount);
            setUnreadCount(chatCount + sysCount);
        };

        const unsubscribe = db.collection("notes")
            .orderBy("timestamp", "desc")
            .limit(40)
            .onSnapshot({ includeMetadataChanges: false }, snap => {
            if (snap.empty) {
                latestMsgs = [];
                setAllNotes([]);
                setUnreadCount(0);
                setChatUnreadCount(0);
                setSystemUnreadCount(0);
                return;
            }
            latestMsgs = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setAllNotes(latestMsgs);
            recalcUnread();
        });

        window.addEventListener('autogrid-chat-read', recalcUnread);
        window.addEventListener('storage', recalcUnread);

        return () => {
            unsubscribe();
            window.removeEventListener('autogrid-chat-read', recalcUnread);
            window.removeEventListener('storage', recalcUnread);
        };
    }, [user]);

    const navigateTo = useCallback((newView, params = null) => {
        triggerHaptic();
        
        // NYTT: Kontrollera om vi navigerar till NEW_JOB med ett specifikt jobb
        let hashPath = `#${newView.toLowerCase()}`;
        if (newView === 'NEW_JOB') {
            if (params && params.job && params.job.id) {
                hashPath = `#job_${params.job.id}`; // Öppnar specifikt jobb
            } else {
                hashPath = '#new_job'; // Standard: går alltid till sökvyn
            }
        }

        if (view === newView) {
             window.history.replaceState({ view: newView, params: params }, "", hashPath);
        } else {
             window.history.pushState({ view: newView, params: params }, "", hashPath);
        }
        setView(newView);
        sessionStorage.setItem('autogrid_last_view', newView);
        
        // Tvinga webbläsaren att berätta för alla komponenter att URL:en har ändrats
        window.dispatchEvent(new Event('hashchange'));
        setViewParams(params);
        if (params && Object.prototype.hasOwnProperty.call(params, 'job')) setEditingJob(params.job);
        if (window.innerWidth < 768) setSidebarOpen(false);
        setGlobalVehicle(null);

        window.scrollTo({ top: 0, behavior: 'smooth' });
    }, [view, triggerHaptic]);

    useEffect(() => {
        const handleStatus = () => setIsOnline(navigator.onLine);
        window.addEventListener('online', handleStatus);
        window.addEventListener('offline', handleStatus);
        return () => { window.removeEventListener('online', handleStatus); window.removeEventListener('offline', handleStatus); };
    }, []);

    useEffect(() => {
        if (!window.history.state) window.history.replaceState({ view: defaultView, params: null }, "");
        const handlePopState = (event) => {
            if (event.state) {
                setView(event.state.view);
                setViewParams(event.state.params);
                if (event.state.params && Object.prototype.hasOwnProperty.call(event.state.params, 'job')) setEditingJob(event.state.params.job);
                else setEditingJob(null);
                setGlobalVehicle(null);
            }
        };
        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, []);

    useEffect(() => {
        const syncWithUrl = () => {
            const hash = window.location.hash;
            const cleanHash = hash.replace('#', '').toUpperCase();
            const validViews = ['DASHBOARD', 'PROGNOS', 'STATISTICS', 'CALENDAR', 'NEW_JOB', 'CUSTOMERS', 'OIL_SUPPLY', 'CHAT', 'LAGER', 'GARAGE', 'REFERENCE', 'SETTINGS'];            
            
            // 1. Fånga länk för tomt formulär
            if (hash === '#new_job' || hash === '#new_job_form') {
                setView('NEW_JOB');
                setEditingJob(null);
                if (window.innerWidth < 768) setSidebarOpen(false);
                setGlobalVehicle(null);
            } 
            // 2. Fånga specifik jobblänk (Deep Link)
            else if (hash.startsWith('#job_')) {
                const jobId = hash.replace('#job_', '');
                const jobToEdit = allJobs.find(j => j.id === jobId);
                
                if (jobToEdit) {
                    setEditingJob(jobToEdit);
                    setView('NEW_JOB');
                } else if (allJobs.length > 0) {
                    // Om jobbet är raderat, backa till vanligt tomt formulär
                    window.location.hash = '#new_job';
                }
                if (window.innerWidth < 768) setSidebarOpen(false);
                setGlobalVehicle(null);
            }
            // 3. Fånga direktlänk till specifikt fordon (QR-kod)
            else if (hash.toLowerCase().startsWith('#garage/')) {
                setView('GARAGE');
                if (window.innerWidth < 768) setSidebarOpen(false);
                setGlobalVehicle(null);
            }
            // 4. Vanlig hantering av övriga menyer
            else if (cleanHash && validViews.includes(cleanHash)) {
                setView(cleanHash);
                if (window.innerWidth < 768) setSidebarOpen(false);
                setGlobalVehicle(null);
            }
        };
        
        syncWithUrl();
        window.addEventListener('hashchange', syncWithUrl);
        return () => window.removeEventListener('hashchange', syncWithUrl);
    }, [allJobs]); // <-- Viktigt att allJobs finns här!

    useEffect(() => { window.openEditModal = (jobId) => { const job = allJobs.find(j => j.id === jobId); if (job) navigateTo('NEW_JOB', { job: job }); }; }, [allJobs, navigateTo]);

    useEffect(() => {
        setAppReady(true);
    }, []);

    useEffect(() => {
        if (!window.lucide) return;
        const rafId = requestAnimationFrame(() => window.lucide.createIcons());
        return () => cancelAnimationFrame(rafId);
    }, [view, sidebarOpen, activeFilter, isDark, isSpotlightOpen, isNightLight, isPrivacyMode, isChatOpen]);

    useEffect(() => {
        // Enklare och mycket mer stabil inloggningshanterare
        const unsubscribe = auth.onAuthStateChanged(u => {
            setUser(u);
            setLoading(false);
        });

        // Säkerhetsventil ENDAST om vi faktiskt saknar nätverk
        let offlineTimer;
        if (!navigator.onLine) {
            offlineTimer = setTimeout(() => {
                // Vi tvingar in dig offline om inloggningen inte laddat efter 300ms
                if (loading) {
                    setUser(auth.currentUser || { email: 'offline@autogrid.local', displayName: 'Offline Operator' });
                    setLoading(false);
                }
            }, 300);
        }

        return () => {
            unsubscribe();
            if (offlineTimer) clearTimeout(offlineTimer);
        };
    }, []); // Ta bort beroendet till 'loading' för att förhindra om-renderingar

    useEffect(() => {
        if (!user) return;

        let recentJobs = [];
        let activeJobs = [];

        const updateJobs = () => {
            const combined = [...recentJobs, ...activeJobs];
            const uniqueJobs = Array.from(new Map(combined.map(job => [job.id, job])).values());
            const cleanJobs = uniqueJobs.filter(j => !j.deleted);
            setAllJobs(cleanJobs);
            try {
                localStorage.setItem('ag_jobs_cache_v1', JSON.stringify(cleanJobs.slice(0, 120)));
            } catch (e) {}
        };

        // Kollar om spärren är aktiv innan vi hämtar
        let recentQuery = db.collection("jobs").orderBy("datum", "desc");
        if (enableJobLimit) {
            recentQuery = recentQuery.limit(100);
        }

        const unsubRecent = recentQuery.onSnapshot(
            { includeMetadataChanges: false },
            snap => {
                recentJobs = snap.docs.map(doc => ({ ...doc.data(), id: doc.id }));
                updateJobs();
            }
        );

        const unsubActive = db.collection("jobs")
            .where("status", "in", ["BOKAD", "bokad", "OFFERERAD", "offererad", "FAKTURERAS", "faktureras"])
            .onSnapshot(
                { includeMetadataChanges: false },
                snap => {
                    activeJobs = snap.docs.map(doc => ({ ...doc.data(), id: doc.id }));
                    updateJobs();
                }
            );

        return () => {
            unsubRecent();
            unsubActive();
        };
    }, [user, enableJobLimit]); // <- VIKTIGT: Lade till enableJobLimit här

    useEffect(() => {
        if (!user) return;
        return db.collection('settings').doc('inventory').onSnapshot(doc => {
            if (doc.exists) {
                const d = doc.data();
                const localReset = localStorage.getItem('sys_waste_oil_reset');
                if (d.wasteOilResetDate && (!localReset || d.wasteOilResetDate >= localReset)) {
                    setWasteResetDate(d.wasteOilResetDate);
                    localStorage.setItem('sys_waste_oil_reset', d.wasteOilResetDate);
                }
                if (d.wasteOilOffset !== undefined) {
                    const parsedOffset = parseFloat(d.wasteOilOffset) || 0;
                    setWasteOilOffset(parsedOffset);
                    localStorage.setItem('sys_waste_oil_offset', String(parsedOffset));
                }
                if (Array.isArray(d.wasteOilHistory)) {
                    setWasteOilHistory(d.wasteOilHistory);
                    localStorage.setItem('sys_waste_oil_history', JSON.stringify(d.wasteOilHistory));
                }
            }
        });
    }, [user]);

    const extractJobOil = useCallback((job) => {
        const jobUtgifter = Array.isArray(job.utgifter) ? job.utgifter : [];
        let jobVol = 0;
        jobUtgifter.forEach(u => {
            const desc = (u.namn || "").toLowerCase();
            if (desc.includes('olja') || desc.includes('oljebyte')) {
                const antalVal = parseFloat(String(u.antal ?? "").replace(',', '.'));
                if (!Number.isNaN(antalVal) && antalVal > 0 && antalVal <= 30) {
                    jobVol += antalVal;
                    return;
                }
                const cleanName = (u.namn || "").replace(/\d+\s*kr\/l/gi, '');
                const match = cleanName.match(/(\d+[.,]\d+|\d+)\s*(?:l|liter)\b/i);
                if (match) {
                    const parsed = parseFloat(match[1].replace(',', '.'));
                    if (!Number.isNaN(parsed) && parsed > 0 && parsed <= 30) {
                        jobVol += parsed;
                    }
                }
            }
        });
        return jobVol;
    }, []);

    const wasteOilVolume = useMemo(() => {
        if (!wasteResetDate) return 0;
        let total = 0;
        allJobs.forEach(job => {
            const isDone = String(job.status || '').toUpperCase() === 'KLAR';
            if (!isDone) return;
            const jobTime = job.updatedAt || job.datum || '';
            if (jobTime && jobTime < wasteResetDate) return;
            total += extractJobOil(job);
        });
        return total + (parseFloat(wasteOilOffset) || 0);
    }, [allJobs, wasteResetDate, wasteOilOffset, extractJobOil]);

    const upcomingBookedOil = useMemo(() => {
        let bookedTotal = 0;
        allJobs.forEach(job => {
            const isBooked = String(job.status || '').toUpperCase() === 'BOKAD';
            if (!isBooked || !String(job.datum || '').trim()) return;
            bookedTotal += extractJobOil(job);
        });
        return bookedTotal;
    }, [allJobs, extractJobOil]);

    const projectedWasteOil = wasteOilVolume + upcomingBookedOil;

    const handleQuickEmptyWasteOil = useCallback(async () => {
        if (!confirm("Markera oljeuppsamlaren som tömd?")) return;
        const now = new Date();
        const localIso = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
        const entry = {
            id: `${Date.now()}`,
            date: localIso,
            volume: Number(wasteOilVolume.toFixed(1))
        };
        const updatedHistory = [entry, ...wasteOilHistory].slice(0, 50);

        localStorage.setItem('sys_waste_oil_reset', localIso);
        localStorage.setItem('sys_waste_oil_offset', '0');
        localStorage.setItem('sys_waste_oil_history', JSON.stringify(updatedHistory));
        setWasteResetDate(localIso);
        setWasteOilOffset(0);
        setWasteOilHistory(updatedHistory);

        try {
            await db.collection('settings').doc('inventory').set({
                wasteOilResetDate: localIso,
                wasteOilOffset: 0,
                wasteOilHistory: updatedHistory
            }, { merge: true });
        } catch (err) {
            console.error("Firebase wasteOil error:", err);
        }
    }, [wasteOilVolume, wasteOilHistory]);

    const handleSetManualWasteOil = useCallback(async (liters) => {
        const val = Math.max(0, parseFloat(String(liters).replace(',', '.')) || 0);
        const now = new Date();
        const localIso = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
        localStorage.setItem('sys_waste_oil_reset', localIso);
        localStorage.setItem('sys_waste_oil_offset', String(val));
        setWasteResetDate(localIso);
        setWasteOilOffset(val);
        try {
            await db.collection('settings').doc('inventory').set({ wasteOilResetDate: localIso, wasteOilOffset: val }, { merge: true });
        } catch (err) {
            console.error("Firebase wasteOil error:", err);
        }
    }, []);

    useEffect(() => {
        if (!user) return;
        return db.collection("lager")
            .limit(200) // <--- Här är det viktiga skyddet
            .onSnapshot(snap => {
                setAllLagerItems(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
            });
    }, [user]);

    // KÖR SYSTEM-BRIEFINGS (vid laddning + varannan minut)
    useEffect(() => {
        if (!user || !window.runSystemBriefings || allJobs.length === 0) return;
        window.allJobs = allJobs;
        window.allLagerItems = allLagerItems;
        window.wasteOilVolume = wasteOilVolume;
        window.projectedWasteOil = projectedWasteOil;
        window.upcomingBookedOil = upcomingBookedOil;

        const run = () => {
            if (document.hidden) return;
            window.runSystemBriefings({
                db,
                allJobs,
                allLagerItems,
                wasteOilVolume,
                projectedWasteOil,
                upcomingBookedOil,
                tasks: window.dashboardTasks || []
            });
        };
        const initTimer = setTimeout(run, 4000);
        const interval = setInterval(run, 5 * 60 * 1000);
        return () => {
            clearTimeout(initTimer);
            clearInterval(interval);
        };
    }, [user?.uid]);

    const statusCounts = useMemo(() => {
        const counts = { 'ALLA': allJobs.length, 'BOKAD': 0, 'OFFERERAD': 0, 'EJ BOKAD': 0, 'KLAR': 0, 'FAKTURERAS': 0 };
        allJobs.forEach(job => {
            const s = (job.status || '').toUpperCase();
            if (!job.datum) counts['EJ BOKAD']++;
            if (counts.hasOwnProperty(s)) counts[s]++;
        });
        return counts;
    }, [allJobs]);

    const filteredJobs = useMemo(() => {
        let result = allJobs.filter(job => {
            const q = debouncedSearch.toLowerCase();
            const matchesGlobal = (job.regnr || '').toLowerCase().includes(q) || (job.kundnamn || '').toLowerCase().includes(q);
            if (activeFilter === 'EJ BOKAD') return matchesGlobal && !job.datum;
            const matchesStatus = activeFilter === 'ALLA' || (job.status || '').toUpperCase() === activeFilter;
            return matchesGlobal && matchesStatus;
        });
        result.sort((a, b) => {
            if (!a.datum) return 1; if (!b.datum) return -1;
            return activeFilter === 'BOKAD' ? a.datum.localeCompare(b.datum) : b.datum.localeCompare(a.datum);
        });
        return result;
    }, [debouncedSearch, activeFilter, allJobs]);

    if (loading && !user) return null;
    if (!user) return <LoginScreen />;

    return (
        <>

            {!isOnline && (
                <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] bg-red-500/95 text-white px-5 py-2.5 rounded-full text-[11px] font-bold tracking-widest uppercase backdrop-blur-md flex items-center gap-2 shadow-[0_10px_30px_rgba(239,68,68,0.4)] animate-in slide-in-from-top-4 fade-in duration-300">
                    <window.Icon name="wifi-off" size={14} /> System Offline
                </div>
            )}

            {window.SpotlightSearch && (
                <window.SpotlightSearch isOpen={isSpotlightOpen} onClose={() => setIsSpotlightOpen(false)} allJobs={allJobs} allNotes={allNotes} allLagerItems={allLagerItems} navigateTo={navigateTo} />
            )}

            {window.GlobalSystemRadar && (
                <window.GlobalSystemRadar isChatOpen={isChatOpen} navigateTo={navigateTo} isHidden={view === 'NEW_JOB'} />
            )}

            {/* NATTLJUS-FILTER */}
            <div 
                className={`fixed inset-0 pointer-events-none z-[9999] transition-opacity duration-1000 mix-blend-multiply ${isNightLight && !isDark ? 'opacity-100' : 'opacity-0'}`}
                style={{ backgroundColor: '#ffb04f', opacity: isNightLight && !isDark ? 0.15 : 0 }} 
            ></div>

            <div className="flex h-[100dvh] overflow-hidden bg-zinc-50 dark:bg-[#0f1522] relative transition-colors duration-300">

                {/* DYNAMISK SIDEBAR */}
                <aside className={`fixed md:relative h-full z-[200] transition-all duration-300 ease-in-out ${sidebarOpen ? 'translate-x-0 w-[285px]' : '-translate-x-full md:translate-x-0 md:w-20'} bg-[#000000] text-white border-r border-white/10 flex flex-col shadow-2xl md:shadow-none select-none group/sidebar`}>

                    <div className={`h-20 flex items-center ${sidebarOpen ? 'justify-between px-6' : 'justify-center'} border-b border-white/5 overflow-hidden shrink-0`}>
                        <div className="flex items-center gap-3.5">
                            <div 
                                onClick={() => { triggerHaptic(); setSidebarOpen(!sidebarOpen); }} 
                                className="cursor-pointer shrink-0 relative flex items-center justify-center group/logo"
                                title={sidebarOpen ? "Fäll in meny" : "Fäll ut meny"}
                            >
                                <HexLogo 
                                    className={`transition-all duration-300 group-hover/logo:scale-110 drop-shadow-[0_0_12px_rgba(249,115,22,0.4)] group-hover/logo:drop-shadow-[0_0_20px_rgba(249,115,22,0.8)] ${sidebarOpen ? 'w-8 h-8' : 'w-10 h-10'}`} 
                                    iconColor="fill-white" 
                                />
                            </div>

                            {sidebarOpen && (
                                <span className="font-black tracking-[0.2em] text-[14px] uppercase whitespace-nowrap flex items-center text-white animate-in fade-in duration-300 mt-[2px] cursor-pointer" onClick={() => navigateTo('DASHBOARD')}>
                                    AUTO<span className="text-orange-500 font-light">GRID</span>
                                </span>
                            )}
                        </div>

                        {sidebarOpen && (
                            <button 
                                onClick={() => { triggerHaptic(); setSidebarOpen(false); }} 
                                className="hidden md:flex w-7 h-7 items-center justify-center rounded-md text-zinc-500 hover:text-white hover:bg-white/10 transition-all"
                            >
                                <window.Icon name="chevron-left" size={18} />
                            </button>
                        )}
                    </div>

                    {/* PRIMÄR CTA: Nytt Jobb (Löst frikopplad från listan) */}
                    <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col pb-20 md:pb-0">

                        {/* PRIMÄR CTA: Nytt Jobb */}
                        <div className={`pt-6 pb-4 ${sidebarOpen ? 'px-4' : 'flex justify-center px-0'} shrink-0`}>
                            <button 
                                onClick={() => navigateTo('NEW_JOB', { job: null })}
                                className={`flex items-center justify-center gap-2 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 text-black font-black rounded-xl transition-all duration-300 shadow-[0_4px_15px_rgba(249,115,22,0.3)] hover:shadow-[0_6px_20px_rgba(249,115,22,0.5)] active:scale-95 ${sidebarOpen ? 'w-full py-3 px-4' : 'w-11 h-11 p-0'}`}
                            >
                                <window.Icon name="plus" size={sidebarOpen ? 18 : 20} className="shrink-0" />
                                {sidebarOpen && <span className="uppercase tracking-widest text-[11px] mt-0.5">Skapa Nytt Jobb</span>}
                            </button>
                        </div>

                        {/* NAVIGERING */}
                        <nav className="flex-1 py-2 space-y-5 shrink-0">
                            {NAV_GROUPS.map((group, gIdx) => (
                                <div key={gIdx} className="space-y-1">
                                    {sidebarOpen && (
                                        <div className="px-6 text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-2 mt-1">
                                            {group.title}
                                        </div>
                                    )}

                                    {group.items.map(item => {
                                    const isActive = view === item.id;
                                    return (
                                        <div key={item.id} 
                                            onClick={() => item.url ? window.location.href = item.url : navigateTo(item.id)} 
                                            className={`flex items-center px-6 py-3 cursor-pointer transition-all duration-300 group relative ${item.mobileHide ? 'lg:hidden' : ''} ${isActive ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'}`}>                     

                                                <div className={`absolute left-0 top-1/2 -translate-y-1/2 w-1 bg-orange-500 rounded-r-full shadow-[0_0_12px_rgba(249,115,22,0.8)] transition-all duration-300 ${isActive ? 'h-7 opacity-100' : 'h-0 opacity-0 group-hover:h-3 group-hover:opacity-50'}`}></div>

                                                <div className={`relative flex items-center justify-center transition-all duration-300 z-10 ${isActive ? 'text-orange-500 scale-110' : 'text-zinc-400 group-hover:text-orange-400 group-hover:translate-x-1'}`}>
                                                    <window.Icon name={item.icon} size={18} />
                                                    {item.id === 'CHAT' && unreadCount > 0 && (
                                                        <span key={unreadCount} className="absolute -top-1.5 -right-2 min-w-[17px] h-[17px] px-1 rounded-full bg-gradient-to-b from-[#ff453a] to-[#e02d22] text-white text-[10px] font-bold tabular-nums leading-none flex items-center justify-center ring-2 ring-black shadow-[0_2px_8px_rgba(255,59,48,0.45)] animate-in zoom-in-75 duration-200 z-[999]">
                                                            {unreadCount > 99 ? '99+' : unreadCount}
                                                        </span>
                                                    )}
                                                </div>

                                                {sidebarOpen && (
                                                    <span className={`ml-4 text-[13px] font-bold tracking-wide transition-all duration-300 z-10 ${isActive ? 'text-white' : 'text-zinc-300 group-hover:text-white group-hover:translate-x-1'}`}>
                                                        {item.label}
                                                    </span>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            ))}
                        </nav>

                        {/* BOTTENSEKTION - Nu en del av scrollen */}
                        <div className="mt-auto border-t border-white/5 bg-black/20 transition-colors duration-300 shrink-0">

                            {/* Verktygsrad: Sekretess, Nattljus, Tema & Inställningar */}
                            <div className={`flex items-center ${sidebarOpen ? 'justify-around px-4' : 'justify-center flex-col'} py-3 border-b border-white/5 gap-2`}>
                                <button onClick={() => { triggerHaptic(); setIsPrivacyMode(!isPrivacyMode); }} className={`p-2 rounded-xl transition-all ${isPrivacyMode ? 'bg-orange-500/10 text-orange-500' : 'text-zinc-500 hover:text-white hover:bg-white/5'}`} title="Sekretessläge">
                                    <window.Icon name={isPrivacyMode ? "eye-off" : "shield"} size={18} />
                                </button>
                                {!isDark && (
                                    <button onClick={() => { triggerHaptic(); setIsNightLight(!isNightLight); }} className={`p-2 rounded-xl transition-all ${isNightLight ? 'bg-orange-500/10 text-orange-500' : 'text-zinc-500 hover:text-white hover:bg-white/5'}`} title="Nattljus">
                                        <window.Icon name="eye" size={18} />
                                    </button>
                                )}
                                <button onClick={() => setIsDark(!isDark)} className="p-2 rounded-xl text-zinc-500 hover:text-white hover:bg-white/5 transition-all" title="Växla Tema">
                                    <window.Icon name={isDark ? "sun" : "moon"} size={18} className={isDark ? "text-orange-500" : ""} />
                                </button>
                                <button onClick={() => navigateTo('SETTINGS')} className={`p-2 rounded-xl transition-all ${view === 'SETTINGS' ? 'bg-orange-500/10 text-orange-500' : 'text-zinc-500 hover:text-white hover:bg-white/5'}`} title="Inställningar">
                                    <window.Icon name="settings" size={18} />
                                </button>
                            </div>

                            {/* Profil & Utloggning */}
                            <div className={`flex items-center ${sidebarOpen ? 'justify-between px-6' : 'justify-center'} py-4 gap-3 group/profile cursor-pointer`}>
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="min-w-[32px] w-8 h-8 bg-zinc-800 flex items-center justify-center font-black rounded-lg text-white shadow-sm uppercase text-[12px] transition-transform duration-300 group-hover/profile:scale-105">
                                        {user?.email ? user.email[0] : 'U'}
                                    </div>
                                    {sidebarOpen && (
                                        <div className="flex flex-col min-w-0">
                                            <span className="text-[10px] font-black uppercase tracking-widest text-white truncate transition-colors">{user?.displayName || 'Operator'}</span>
                                            <span className="text-[7px] text-zinc-500 truncate font-mono uppercase tracking-tighter">{user?.email}</span>
                                        </div>
                                    )}
                                </div>
                                {sidebarOpen && (
                                    <button onClick={() => { triggerHaptic(); auth.signOut(); }} className="p-2 text-red-500 hover:bg-red-500/10 rounded-lg transition-all group/logout shrink-0 z-10" title="Logga ut">
                                        <window.Icon name="log-out" size={16} className="group-hover/logout:translate-x-0.5 transition-transform" />
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </aside>

                {sidebarOpen && window.innerWidth < 768 && (
                    <div onClick={() => { triggerHaptic(); setSidebarOpen(false); }} className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[190] md:hidden animate-in fade-in duration-300"></div>
                )}

                <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">

                    {/* Svävande Notisklocka & Chattbubbla */}
                    {!isChatOpen && (
                        <div className="hidden lg:flex fixed bottom-8 right-8 items-center gap-2.5 z-[300] animate-in zoom-in-50 duration-500">
                            <button
                                type="button"
                                onClick={() => { setChatInitialTab('system'); setIsChatOpen(true); }}
                                title="Systemnotiser & briefings"
                                className="relative w-11 h-11 rounded-full bg-white dark:bg-[#182032] border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-200 hover:text-orange-500 dark:hover:text-orange-400 hover:scale-110 active:scale-95 shadow-lg flex items-center justify-center transition-all duration-300"
                            >
                                <window.Icon name="bell" size={18} />
                                {systemUnreadCount > 0 && (
                                    <span key={systemUnreadCount} className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-b from-[#ff453a] to-[#e02d22] text-white text-[10px] font-bold tabular-nums leading-none flex items-center justify-center ring-2 ring-[#fafafa] dark:ring-[#0f1522] shadow-[0_2px_8px_rgba(255,59,48,0.5)] animate-in zoom-in-75 duration-200">
                                        {systemUnreadCount > 99 ? '99+' : systemUnreadCount}
                                    </span>
                                )}
                            </button>

                            <button 
                                type="button"
                                onClick={() => { setChatInitialTab('chat'); setIsChatOpen(true); }} 
                                title="Chatt & AI"
                                className={`relative w-16 h-16 rounded-full flex items-center justify-center transition-all duration-300 ${chatUnreadCount > 0 ? 'bg-orange-500 text-white hover:scale-110 active:scale-95 shadow-[0_10px_30px_rgba(249,115,22,0.5)]' : 'bg-orange-500 text-black hover:scale-110 active:scale-95 shadow-[0_10px_30px_rgba(249,115,22,0.4)]'}`}
                            >
                                <window.Icon name="message-square" size={24} />
                                {chatUnreadCount > 0 && (
                                    <span key={chatUnreadCount} className="absolute -top-0.5 -right-0.5 min-w-[20px] h-[20px] px-1.5 rounded-full bg-gradient-to-b from-[#ff453a] to-[#e02d22] text-white text-[11px] font-bold tabular-nums leading-none flex items-center justify-center ring-[2.5px] ring-[#fafafa] dark:ring-[#0f1522] shadow-[0_3px_10px_rgba(255,59,48,0.5)] animate-in zoom-in-75 duration-200">
                                        {chatUnreadCount > 99 ? '99+' : chatUnreadCount}
                                    </span>
                                )}
                            </button>
                        </div>
                    )}

                    {isChatOpen && window.innerWidth >= 1024 && window.ChatView && (
                        <>
                            <div className="fixed inset-0 z-[490] bg-black/25 dark:bg-black/45 backdrop-blur-[2px] cursor-default animate-in fade-in duration-200" onClick={() => setIsChatOpen(false)}></div>
                            
                            {/* SVÄVANDE CHATT-PANEL */}
                            <div className="hidden lg:block fixed top-3 right-3 bottom-3 z-[500] w-[460px] xl:w-[500px] rounded-2xl overflow-hidden shadow-[0_24px_60px_-15px_rgba(0,0,0,0.35)] border border-zinc-200/80 dark:border-white/10 bg-[#f0f2f5] dark:bg-[#0f1522] animate-in slide-in-from-right-4 fade-in duration-200">
                                <window.ChatView user={user} setView={navigateTo} viewParams={viewParams} isPopup={true} initialTab={chatInitialTab} onClose={() => setIsChatOpen(false)} />
                            </div>
                        </>
                    )}

                    {(wasteOilVolume >= 22 || projectedWasteOil >= 28) && (
                        <div className={`w-full shrink-0 z-[180] px-3 py-2 sm:px-6 border-b flex items-center justify-between gap-3 transition-colors ${
                            wasteOilVolume >= 27 || projectedWasteOil > 30
                                ? 'bg-red-600 text-white border-red-700'
                                : 'bg-amber-500 text-zinc-950 border-amber-600'
                        }`}>
                            <div className="flex items-center gap-2.5 min-w-0">
                                <window.Icon name="alert-triangle" size={15} className={`shrink-0 ${wasteOilVolume >= 27 || projectedWasteOil > 30 ? 'animate-pulse' : ''}`} />
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0 text-[11px] font-black uppercase tracking-wider leading-none">
                                    <span className="truncate">
                                        {wasteOilVolume >= 27
                                            ? 'Spilloljeuppsamlare full — Töm nu'
                                            : projectedWasteOil > 30
                                            ? `Bokade jobb (${upcomingBookedOil.toFixed(1)} L) passerar 30 L`
                                            : projectedWasteOil >= 28
                                            ? `Bokade jobb tar nivån till ${projectedWasteOil.toFixed(1)} L`
                                            : 'Spilloljeuppsamlare snart full'}
                                    </span>
                                    <span className="font-mono font-black shrink-0">
                                        ({wasteOilVolume.toFixed(1)} / 30 L)
                                    </span>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={handleQuickEmptyWasteOil}
                                className={`px-3 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider shrink-0 transition-all active:scale-95 flex items-center gap-1.5 ${
                                    wasteOilVolume >= 27 || projectedWasteOil > 30
                                        ? 'bg-white text-red-600 hover:bg-red-50'
                                        : 'bg-zinc-950 text-white hover:bg-zinc-800'
                                }`}
                            >
                                <window.Icon name="rotate-ccw" size={12} />
                                <span className="hidden sm:inline">Markera som tömd</span>
                                <span className="sm:hidden">Tömd</span>
                            </button>
                        </div>
                    )}

                    <div id="main-scroll-area" className={`flex-1 overflow-y-auto overscroll-none lg:p-8 space-y-6 pb-20 lg:pb-8 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] ${['DASHBOARD', 'PROGNOS', 'CALENDAR', 'NEW_JOB', 'CUSTOMERS', 'GARAGE', 'OIL_SUPPLY', 'ACTIVE_JOBS', 'VEHICLES', 'INVOICE', 'SETTINGS'].includes(view) ? 'p-0' : 'p-4'}`}>
                        {/* BEFINTLIGA VYER */}
                        {view === 'DASHBOARD' && window.DashboardView && <window.DashboardView allJobs={allJobs} allLagerItems={allLagerItems} filteredJobs={filteredJobs} setEditingJob={setEditingJob} setView={navigateTo} activeFilter={activeFilter} setActiveFilter={setActiveFilter} statusCounts={statusCounts} globalSearch={globalSearch} setGlobalSearch={setGlobalSearch} isPrivacyMode={isPrivacyMode} setIsPrivacyMode={setIsPrivacyMode} />}
                        {view === 'PROGNOS' && window.PrognosView && <window.PrognosView allJobs={allJobs} setView={navigateTo} />}
                        {view === 'NEW_JOB' && window.NewJobView && <window.NewJobView editingJob={editingJob} setView={navigateTo} allJobs={allJobs} />}
                        {view === 'GARAGE' && window.GarageView && <window.GarageView allJobs={allJobs} setView={navigateTo} />}
                        {view === 'LAGER' && window.LagerView && <window.LagerView allJobs={allJobs} />} 
                        {view === 'CUSTOMERS' && window.CustomersView && <window.CustomersView allJobs={allJobs} setView={navigateTo} viewParams={viewParams} setEditingJob={setEditingJob} />}
                        {view === 'CALENDAR' && window.CalendarView && <window.CalendarView allJobs={allJobs} setEditingJob={setEditingJob} setView={navigateTo} />}
                        {view === 'OIL_SUPPLY' && window.SupplyView && <window.SupplyView allJobs={allJobs} setView={navigateTo} wasteOilVolume={wasteOilVolume} onEmptyWasteOil={handleQuickEmptyWasteOil} />}
                        {view === 'CHAT' && window.innerWidth < 1024 && window.ChatView && <window.ChatView user={user} setView={navigateTo} viewParams={viewParams} />}
                        {view === 'STATISTICS' && window.StatisticsView && <window.StatisticsView allJobs={allJobs} />}
                        {view === 'REFERENCE' && window.ReferenceView && <window.ReferenceView setView={navigateTo} />}
                        {view === 'GAMES' && window.GamesView && <window.GamesView />}

                        {/* NYA VYER (Visar platshållare om komponenten inte skapats ännu) */}
                        {view === 'SETTINGS' && (window.SettingsView ? <window.SettingsView user={user} enableJobLimit={enableJobLimit} setEnableJobLimit={setEnableJobLimit} isDark={isDark} setIsDark={setIsDark} isNightLight={isNightLight} setIsNightLight={setIsNightLight} defaultView={defaultView} setDefaultView={setDefaultView} wasteOilVolume={wasteOilVolume} upcomingBookedOil={upcomingBookedOil} wasteOilHistory={wasteOilHistory} onSetManualWasteOil={handleSetManualWasteOil} onEmptyWasteOil={handleQuickEmptyWasteOil} /> : <div className="p-8 text-zinc-500 font-bold uppercase tracking-widest text-center mt-20">Laddar Inställningar...</div>)}
                    </div>

                    {/* Mobila Bottenmenyn (Klassisk men renare, utan text) */}
                    <div className="md:hidden fixed bottom-0 left-0 right-0 h-14 bg-[#000000] border-t border-white/10 flex items-center justify-around z-[210] px-1 pb-safe shadow-[0_-10px_20px_rgba(0,0,0,0.8)] select-none">
                        {[
                            { id: 'DASHBOARD', icon: 'grid', param: null },
                            { id: 'CALENDAR', icon: 'calendar', param: null },
                            { id: 'NEW_JOB', icon: 'plus-square', param: { job: null } },
                            { id: 'CHAT', icon: 'message-square', hasBadge: hasUnread },
                        ].map(item => {
                            const isActive = view === item.id && !sidebarOpen;
                            return (
                                <button key={item.id} onClick={() => { triggerHaptic(); navigateTo(item.id, item.param); }} className={`mobile-nav-btn relative flex items-center justify-center h-full ${isActive ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'}`}>
                                    <div className="relative inline-flex items-center justify-center p-1">
                                        <window.Icon name={item.icon} size={24} strokeWidth={isActive ? 2.5 : 2} className={isActive ? 'scale-110 transition-all duration-300' : 'transition-all duration-300'} />
                                        {item.hasBadge && unreadCount > 0 && (
                                            <span key={unreadCount} className="absolute -top-0.5 -right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-gradient-to-b from-[#ff453a] to-[#e02d22] text-white text-[10px] font-bold tabular-nums leading-none flex items-center justify-center ring-2 ring-black shadow-[0_2px_8px_rgba(255,59,48,0.45)] animate-in zoom-in-75 duration-200 z-[999]">
                                                {unreadCount > 99 ? '99+' : unreadCount}
                                            </span>
                                        )}
                                    </div>
                                </button>
                            );
                        })}

                        <button onClick={() => { triggerHaptic(); setSidebarOpen(!sidebarOpen); }} className={`mobile-nav-btn relative flex items-center justify-center h-full ${sidebarOpen ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'}`}>
                            <div className="relative inline-flex items-center justify-center p-1">
                                <window.Icon name={sidebarOpen ? "x" : "more-horizontal"} size={24} strokeWidth={sidebarOpen ? 2.5 : 2} className={sidebarOpen ? 'scale-110 transition-all duration-300' : 'transition-all duration-300'} />
                            </div>
                        </button>
                    </div>

                    {globalVehicle && window.VehicleProfileLoader && (
                        <window.VehicleProfileLoader regnr={globalVehicle.regnr} highlightId={globalVehicle.highlightId} allJobs={allJobs} onClose={() => setGlobalVehicle(null)} setView={navigateTo} />
                    )}
                </main>
            </div>
        </>
    );
};

// --- 4. DYNAMISK INLOGGNINGSSKÄRM ---
const LoginScreen = memo(() => {
    const [email, setEmail] = useState(() => localStorage.getItem('ag_last_email') || '');
    const [useSavedAccount, setUseSavedAccount] = useState(() => Boolean(localStorage.getItem('ag_last_email')));
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [shake, setShake] = useState(false);
    const [resetSent, setResetSent] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [capsLockOn, setCapsLockOn] = useState(false);
    const emailRef = useRef(null);
    const passwordRef = useRef(null);

    const profileInfo = useMemo(() => {
        const localPart = (email || '').split('@')[0] || '';
        const parts = localPart.split(/[._-]+/).filter(Boolean);
        const name = parts.length > 0
            ? parts.map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' ')
            : 'Operatör';
        const initials = parts.length >= 2
            ? (parts[0][0] + parts[1][0]).toUpperCase()
            : (localPart.slice(0, 2) || 'AG').toUpperCase();
        return { name, initials };
    }, [email]);

    useEffect(() => {
        if (window.innerWidth >= 768) {
            if (email && passwordRef.current) passwordRef.current.focus();
            else if (emailRef.current) emailRef.current.focus();
        }
    }, []);

    useEffect(() => {
        if (window.lucide) window.lucide.createIcons();
    }, [showPassword, error, resetSent, capsLockOn, email, useSavedAccount]);

    const triggerShake = () => {
        setShake(false);
        requestAnimationFrame(() => setShake(true));
        setTimeout(() => setShake(false), 450);
    };

    const handlePasswordKeyEvent = (e) => {
        if (e.getModifierState) {
            setCapsLockOn(e.getModifierState('CapsLock'));
        }
    };

    const handleResetPassword = async () => {
        if (!email.trim()) {
            setError('Ange din e-postadress först.');
            triggerShake();
            if (emailRef.current) emailRef.current.focus();
            return;
        }
        setError('');
        try {
            await auth.sendPasswordResetEmail(email.trim());
            setResetSent(true);
        } catch (err) {
            setError('Kunde inte skicka återställningslänk.');
            triggerShake();
        }
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        setError('');
        setResetSent(false);
        try {
            await auth.signInWithEmailAndPassword(email.trim(), password);
            localStorage.setItem('ag_last_email', email.trim());
        } catch (err) {
            setError('Fel e-postadress eller lösenord.');
            setIsLoading(false);
            triggerShake();
            if (passwordRef.current) passwordRef.current.focus();
        }
    };

    return (
        <div className="fixed inset-0 bg-[#07090d] text-white flex flex-col lg:flex-row z-[300] overflow-y-auto selection:bg-orange-500 selection:text-black font-sans animate-in fade-in duration-500">
            <style dangerouslySetInnerHTML={{__html: `
                input:-webkit-autofill,
                input:-webkit-autofill:hover, 
                input:-webkit-autofill:focus, 
                input:-webkit-autofill:active {
                    -webkit-box-shadow: 0 0 0 40px #141821 inset !important;
                    -webkit-text-fill-color: #ffffff !important;
                    caret-color: #f97316 !important;
                    transition: background-color 5000s ease-in-out 0s;
                }
                .ag-dot-grid {
                    background-image: radial-gradient(rgba(255,255,255,0.065) 1px, transparent 1px);
                    background-size: 24px 24px;
                }
                @keyframes agShake {
                    0%, 100% { transform: translateX(0); }
                    20% { transform: translateX(-6px); }
                    40% { transform: translateX(6px); }
                    60% { transform: translateX(-4px); }
                    80% { transform: translateX(4px); }
                }
                .ag-shake {
                    animation: agShake 0.4s cubic-bezier(.36,.07,.19,.97) both;
                }
            `}} />

            {/* VÄNSTER SHOWCASE-YTA (DESKTOP) */}
            <section className="hidden lg:flex lg:w-[58%] xl:w-[60%] relative flex-col justify-between p-12 xl:p-14 bg-[#07090d] border-r border-white/[0.06] overflow-hidden">
                <div className="absolute inset-0 ag-dot-grid opacity-55 [mask-image:radial-gradient(ellipse_68%_65%_at_50%_50%,#000_25%,transparent_100%)] pointer-events-none"></div>
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[580px] h-[580px] bg-orange-500/[0.08] rounded-full blur-[145px] pointer-events-none"></div>

                {/* Topp-logotyp */}
                <div className="relative z-10 flex items-center gap-4">
                    <div className="w-13 h-13 p-2.5 rounded-2xl bg-gradient-to-b from-white/[0.07] to-white/[0.02] border border-white/10 flex items-center justify-center shadow-[0_10px_30px_rgba(0,0,0,0.5)]">
                        <HexLogo className="w-8 h-8" iconColor="fill-white" />
                    </div>
                    <div className="flex flex-col">
                        <span className="text-lg font-black tracking-[0.24em] uppercase text-white leading-none">
                            Auto<span className="text-orange-500 font-light">Grid</span>
                        </span>
                        <span className="text-[10px] tracking-[0.22em] uppercase text-zinc-500 mt-1.5 font-medium">
                            Workshop OS
                        </span>
                    </div>
                </div>

                {/* Centrerad rubrik + kortkollage */}
                <div className="relative z-10 my-auto flex flex-col items-center text-center max-w-[580px] mx-auto w-full">
                    <h2 className="text-4xl xl:text-[46px] font-semibold tracking-[-0.035em] leading-[1.12] text-white mb-14">
                        Allt i verkstaden på{' '}
                        <span className="bg-gradient-to-r from-orange-400 via-amber-300 to-orange-500 bg-clip-text text-transparent">
                            en enda yta.
                        </span>
                    </h2>

                    {/* Lager-på-lager kortkollage med subtil hover-respons */}
                    <div className="group/cards relative w-full max-w-[540px] h-[285px] flex items-center justify-center select-none">
                        {/* Bakre vänsterkort: Oljestatus & Lager */}
                        <div className="absolute left-0 top-6 w-[215px] rounded-2xl bg-[#10141d]/95 border border-white/[0.08] p-4 shadow-[0_24px_55px_rgba(0,0,0,0.7)] -rotate-6 group-hover/cards:-rotate-3 group-hover/cards:-translate-x-2 transition-all duration-500 backdrop-blur-xl text-left overflow-hidden">
                            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"></div>
                            <div className="flex items-center justify-between mb-3">
                                <span className="w-8 h-8 rounded-xl bg-orange-500/15 border border-orange-500/20 text-orange-400 flex items-center justify-center">
                                    <window.Icon name="droplet" size={15} />
                                </span>
                                <span className="text-[10px] font-mono text-zinc-500 uppercase">Uppsamlare</span>
                            </div>
                            <div className="text-xs font-semibold text-zinc-100">Oljestatus &amp; Lager</div>
                            <div className="mt-3 h-1.5 w-full bg-white/[0.06] rounded-full overflow-hidden">
                                <div className="h-full w-[64%] bg-gradient-to-r from-orange-500 to-amber-400 rounded-full"></div>
                            </div>
                            <div className="mt-2 flex items-center justify-between text-[10px]">
                                <span className="text-zinc-500">Spillolja</span>
                                <span className="font-mono text-zinc-300">19.2 / 30 L</span>
                            </div>
                        </div>

                        {/* Bakre högerkort: Kalender & Planering */}
                        <div className="absolute right-0 bottom-4 w-[215px] rounded-2xl bg-[#10141d]/95 border border-white/[0.08] p-4 shadow-[0_24px_55px_rgba(0,0,0,0.7)] rotate-6 group-hover/cards:rotate-3 group-hover/cards:translate-x-2 transition-all duration-500 backdrop-blur-xl text-left overflow-hidden">
                            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"></div>
                            <div className="flex items-center justify-between mb-3">
                                <span className="w-8 h-8 rounded-xl bg-white/[0.06] border border-white/10 text-zinc-200 flex items-center justify-center">
                                    <window.Icon name="calendar" size={15} />
                                </span>
                                <span className="text-[10px] font-mono text-zinc-500 uppercase">Kalender</span>
                            </div>
                            <div className="text-xs font-semibold text-zinc-100">Planering &amp; Prognos</div>
                            <div className="mt-2.5 space-y-1.5">
                                <div className="flex items-center justify-between text-[10px] px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.04] text-zinc-200">
                                    <span>08:00 Service</span>
                                    <span className="text-orange-400 font-mono">BOKAD</span>
                                </div>
                                <div className="flex items-center justify-between text-[10px] px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.04] text-zinc-400">
                                    <span>13:00 Felsökning</span>
                                    <span className="font-mono">OFFERT</span>
                                </div>
                            </div>
                        </div>

                        {/* Huvudkort i mitten: Arbetsorder & Fordonsdata */}
                        <div className="relative z-10 w-[265px] rounded-3xl bg-gradient-to-b from-[#181e2c] to-[#0e121a] border border-white/[0.13] p-5 shadow-[0_34px_85px_rgba(0,0,0,0.92)] group-hover/cards:-translate-y-1 transition-all duration-500 text-left overflow-hidden">
                            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-orange-400/50 to-transparent"></div>
                            <div className="flex items-center justify-between mb-4">
                                <span className="px-2.5 py-1 rounded-full bg-orange-500/15 border border-orange-500/30 text-orange-400 text-[10px] font-bold tracking-wider uppercase">
                                    Arbetsorder
                                </span>
                                <span className="w-7 h-7 rounded-lg bg-white/[0.04] border border-white/[0.07] flex items-center justify-center text-orange-400">
                                    <window.Icon name="zap" size={14} />
                                </span>
                            </div>
                            <div className="flex items-baseline justify-between gap-2">
                                <div className="text-xl font-black tracking-[0.14em] text-white font-mono">
                                    JKL 482
                                </div>
                                <span className="text-[10px] font-mono text-zinc-500">2021</span>
                            </div>
                            <div className="text-xs text-zinc-400 mt-1">
                                Oljeservice &amp; serviceprotokoll
                            </div>
                            <div className="mt-4 pt-3.5 border-t border-white/[0.07] grid grid-cols-2 gap-2 text-[11px]">
                                <div>
                                    <div className="text-[10px] text-zinc-500">Oljespec</div>
                                    <div className="text-zinc-200 font-medium mt-0.5">5W-30 • 5.2 L</div>
                                </div>
                                <div className="text-right">
                                    <div className="text-[10px] text-zinc-500">Status</div>
                                    <div className="text-orange-400 font-medium mt-0.5">Bokad</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Nedre rad */}
                <div className="relative z-10 flex items-center justify-between text-[11px] text-zinc-500">
                    <span>AutoGrid Workshop OS</span>
                    <span className="font-mono text-zinc-600">2025</span>
                </div>
            </section>

            {/* HÖGER INLOGGNINGSPANEL (OCH FULL MOBILVY) */}
            <main className="flex-1 flex flex-col justify-between px-6 py-8 sm:px-10 lg:px-14 bg-[#0d1017] relative overflow-hidden">
                <div className="lg:hidden absolute -top-24 left-1/2 -translate-x-1/2 w-[360px] h-[230px] bg-orange-500/14 rounded-full blur-[100px] pointer-events-none"></div>

                {/* Tom spacer på mobil för balanserad vertikal centrering */}
                <div className="lg:hidden h-2"></div>

                {/* Formulärblock */}
                <div className={`relative z-10 w-full max-w-[365px] lg:max-w-[460px] xl:max-w-[520px] mx-auto my-auto py-8 lg:py-0 ${shake ? 'ag-shake' : ''}`}>
                    {/* Större centrerad logga på mobil */}
                    <div className="flex lg:hidden flex-col items-center text-center mb-8">
                        <div className="w-18 h-18 p-3.5 rounded-2xl bg-gradient-to-b from-white/[0.08] to-white/[0.02] border border-white/10 flex items-center justify-center shadow-[0_14px_40px_rgba(0,0,0,0.65)] mb-5">
                            <HexLogo className="w-11 h-11" iconColor="fill-white" />
                        </div>
                        <h1 className="text-2xl font-semibold tracking-[-0.025em] text-white">
                            Logga in på Auto<span className="text-orange-500">Grid</span>
                        </h1>
                        <p className="text-xs text-zinc-400 mt-1.5">
                            Ange dina operatörsuppgifter för att fortsätta.
                        </p>
                    </div>

                    {/* Enhetlig desktop-rubrik */}
                    <div className="hidden lg:block mb-7">
                        <h1 className="text-2xl font-semibold tracking-[-0.025em] text-white">
                            Logga in på Auto<span className="text-orange-500">Grid</span>
                        </h1>
                        <p className="text-xs text-zinc-400 mt-1.5">
                            Ange dina operatörsuppgifter för att fortsätta.
                        </p>
                    </div>

                    <form onSubmit={handleLogin} className="space-y-3.5">
                        {error && (
                            <div className="px-4 py-3 bg-red-500/10 border border-red-500/25 rounded-2xl text-red-300 text-xs flex items-center gap-2.5 animate-in fade-in">
                                <window.Icon name="alert-circle" size={15} className="shrink-0 text-red-400" />
                                <span>{error}</span>
                            </div>
                        )}

                        {resetSent && (
                            <div className="px-4 py-3 bg-emerald-500/10 border border-emerald-500/25 rounded-2xl text-emerald-300 text-xs flex items-center gap-2.5 animate-in fade-in">
                                <window.Icon name="check-circle-2" size={15} className="shrink-0 text-emerald-400" />
                                <span>Återställningslänk skickad till din e-post.</span>
                            </div>
                        )}

                        {useSavedAccount && email ? (
                            <div className="flex items-center justify-between gap-3 p-3 lg:p-4 rounded-2xl bg-[#141821] border border-white/[0.1]">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-full bg-[#1e2536] border border-white/10 flex items-center justify-center text-zinc-100 font-semibold text-xs tracking-wider shrink-0">
                                        {profileInfo.initials}
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-sm font-semibold text-white truncate leading-tight">
                                            {profileInfo.name}
                                        </div>
                                        <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                                            {email}
                                        </div>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setUseSavedAccount(false);
                                        setEmail('');
                                        setPassword('');
                                        setError('');
                                        setTimeout(() => emailRef.current?.focus(), 0);
                                    }}
                                    disabled={isLoading}
                                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-[11px] font-medium text-zinc-300 hover:text-white transition-colors shrink-0 disabled:opacity-50"
                                >
                                    Byt konto
                                </button>
                            </div>
                        ) : (
                            <div className="relative group/field">
                                <div className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none text-zinc-500 group-focus-within/field:text-orange-400 transition-colors">
                                    <window.Icon name="mail" size={16} />
                                </div>
                                <input 
                                    id="emailInput"
                                    ref={emailRef}
                                    type="email" 
                                    autoComplete="email"
                                    placeholder="E-postadress" 
                                    required
                                    className="w-full h-[52px] lg:h-[60px] bg-[#141821] border border-white/[0.1] rounded-2xl pl-11 pr-10 text-white text-[15px] lg:text-base outline-none focus:border-orange-500 focus:bg-[#171c27] focus:ring-2 focus:ring-orange-500/20 transition-all placeholder:text-zinc-500 disabled:opacity-50"
                                    value={email} 
                                    onChange={e => setEmail(e.target.value)} 
                                    disabled={isLoading}
                                />
                                {email && !isLoading && (
                                    <button
                                        type="button"
                                        onClick={() => { setEmail(''); emailRef.current?.focus(); }}
                                        className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-zinc-600 hover:text-zinc-300 transition-colors"
                                        tabIndex="-1"
                                        title="Rensa e-post"
                                    >
                                        <window.Icon name="x" size={15} />
                                    </button>
                                )}
                            </div>
                        )}

                        <div className="relative group/field">
                            <div className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none text-zinc-500 group-focus-within/field:text-orange-400 transition-colors">
                                <window.Icon name="lock" size={16} />
                            </div>
                            <input 
                                id="passwordInput"
                                ref={passwordRef}
                                type={showPassword ? "text" : "password"} 
                                autoComplete="current-password"
                                placeholder="Lösenord" 
                                required
                                onKeyUp={handlePasswordKeyEvent}
                                onKeyDown={handlePasswordKeyEvent}
                                className="w-full h-[52px] lg:h-[60px] bg-[#141821] border border-white/[0.1] rounded-2xl pl-11 pr-12 text-white text-[15px] lg:text-base outline-none focus:border-orange-500 focus:bg-[#171c27] focus:ring-2 focus:ring-orange-500/20 transition-all placeholder:text-zinc-500 disabled:opacity-50"
                                value={password} 
                                onChange={e => setPassword(e.target.value)} 
                                disabled={isLoading}
                            />
                            <button 
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute inset-y-0 right-0 flex items-center pr-4 text-zinc-500 hover:text-zinc-200 transition-colors focus:outline-none disabled:opacity-50"
                                tabIndex="-1"
                                disabled={isLoading}
                            >
                                <window.Icon name={showPassword ? "eye-off" : "eye"} size={17} />
                            </button>
                        </div>

                        {capsLockOn && (
                            <p className="text-[11px] text-amber-400 flex items-center gap-1.5 px-1">
                                <window.Icon name="alert-triangle" size={12} />
                                Caps Lock är aktiverat
                            </p>
                        )}

                        <div className="pt-2">
                            <button 
                                type="submit" 
                                disabled={isLoading}
                                className="w-full h-12 lg:h-[54px] bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 disabled:opacity-60 disabled:cursor-not-allowed text-zinc-950 font-bold rounded-full text-sm lg:text-[15px] tracking-wide transition-all shadow-[0_10px_30px_rgba(249,115,22,0.28)] hover:shadow-[0_14px_38px_rgba(249,115,22,0.42)] active:scale-[0.99] flex items-center justify-center gap-2 group/btn"
                            >
                                {isLoading ? (
                                    <>
                                        <window.Icon name="loader-2" size={16} className="animate-spin" />
                                        <span>Loggar in...</span>
                                    </>
                                ) : (
                                    <>
                                        <span>Logga in</span>
                                        <window.Icon name="arrow-right" size={16} className="group-hover/btn:translate-x-0.5 transition-transform" />
                                    </>
                                )}
                            </button>
                        </div>

                        <div className="pt-2 text-center">
                            <button
                                type="button"
                                onClick={handleResetPassword}
                                className="text-xs font-medium text-zinc-400 hover:text-white transition-colors"
                                tabIndex="-1"
                            >
                                Glömt lösenord?
                            </button>
                        </div>
                    </form>
                </div>

                {/* Sidfot */}
                <footer className="relative z-10 w-full max-w-[365px] lg:max-w-[460px] xl:max-w-[520px] mx-auto pt-4 flex items-center justify-center gap-3 text-[11px] text-zinc-500">
                    <span className="flex items-center gap-1.5">
                        <window.Icon name="shield-check" size={13} className="text-orange-500/80" />
                        Krypterad session
                    </span>
                    <span className="text-zinc-700">•</span>
                    <span>AutoGrid 2025</span>
                </footer>
            </main>
        </div>
    );
});

const OfflineIndicator = memo(() => {
    const [isOnline, setIsOnline] = useState(navigator.onLine);
    useEffect(() => {
        const handleStatus = () => setIsOnline(navigator.onLine);
        window.addEventListener('online', handleStatus);
        window.addEventListener('offline', handleStatus);
        return () => { window.removeEventListener('online', handleStatus); window.removeEventListener('offline', handleStatus); };
    }, []);

    if (isOnline) return null;

    return (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[99999] bg-red-500/95 text-white px-5 py-2.5 rounded-full text-[11px] font-bold tracking-widest uppercase backdrop-blur-md flex items-center gap-2 shadow-[0_10px_30px_rgba(239,68,68,0.4)] animate-in slide-in-from-top-4 fade-in duration-300">
            <window.Icon name="wifi-off" size={14} /> System Offline
        </div>
    );
});

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }
    static getDerivedStateFromError() {
        return { hasError: true };
    }
    componentDidCatch(error, info) {
        console.error("AutoGrid ErrorBoundary:", error, info);
    }
    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-screen flex flex-col items-center justify-center bg-[#09090b] text-white p-6 text-center font-sans">
                    <div className="text-lg font-bold mb-2">Något gick fel</div>
                    <p className="text-xs text-zinc-400 mb-5 max-w-xs">Ett oväntat fel uppstod i gränssnittet. Ladda om för att fortsätta.</p>
                    <button
                        type="button"
                        onClick={() => window.location.reload()}
                        className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold uppercase tracking-wider transition-colors"
                    >
                        Ladda om AutoGrid
                    </button>
                </div>
            );
        }
        return this.props.children;
    }
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
    <ErrorBoundary>
        <OfflineIndicator />
        <App />
    </ErrorBoundary>
);
