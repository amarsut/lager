// settings.js

const SafeIcon = React.memo(({ name, size = 16, className = "" }) => (
    <span className={`inline-flex items-center justify-center shrink-0 ${className}`}>
        <window.Icon name={name} size={size} />
    </span>
));

const Switch = ({ active, danger = false }) => (
    <div className={`w-10 h-6 rounded-full flex items-center p-0.5 shrink-0 transition-colors duration-200 ${active ? (danger ? 'bg-red-500' : 'bg-orange-500') : 'bg-zinc-200 dark:bg-white/15'}`}>
        <div className={`w-5 h-5 rounded-full bg-white shadow-sm transform transition-transform duration-200 ${active ? 'translate-x-4' : 'translate-x-0'}`} />
    </div>
);

const SettingRow = ({ label, description, icon, active, onChange, danger = false, right = null }) => (
    <div
        onClick={onChange ? () => onChange(!active) : undefined}
        className={`flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5 sm:py-4 transition-colors ${onChange ? 'cursor-pointer hover:bg-zinc-50 dark:hover:bg-white/[0.03]' : ''}`}
    >
        <div className="flex items-center gap-3.5 min-w-0">
            {icon && (
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${active ? (danger ? 'bg-red-50 text-red-500 dark:bg-red-500/15 dark:text-red-400' : 'bg-orange-50 text-orange-500 dark:bg-orange-500/15 dark:text-orange-400') : 'bg-zinc-100 dark:bg-white/5 text-zinc-500 dark:text-zinc-400'}`}>
                    <SafeIcon name={icon} size={17} />
                </div>
            )}
            <div className="min-w-0">
                <div className="text-[13px] font-semibold text-zinc-900 dark:text-white leading-snug">{label}</div>
                {description && <div className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug mt-0.5">{description}</div>}
            </div>
        </div>
        {right !== null ? right : <Switch active={active} danger={danger} />}
    </div>
);

const SubDropdown = ({ label, subtitle, icon, badge, isOpen, onToggle, children }) => (
    <div>
        <button
            type="button"
            onClick={onToggle}
            className="w-full flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4 text-left hover:bg-zinc-50 dark:hover:bg-white/[0.03] transition-colors"
        >
            <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-white/5 text-zinc-500 dark:text-zinc-400 flex items-center justify-center shrink-0">
                    <SafeIcon name={icon} size={17} />
                </div>
                <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-zinc-900 dark:text-white leading-snug">{label}</div>
                    {subtitle && <div className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug mt-0.5">{subtitle}</div>}
                </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
                {badge && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-100 dark:bg-white/10 text-zinc-600 dark:text-zinc-300">
                        {badge}
                    </span>
                )}
                <SafeIcon
                    name="chevron-down"
                    size={16}
                    className={`text-zinc-400 transition-transform duration-200 ${isOpen ? 'rotate-180 text-orange-500' : ''}`}
                />
            </div>
        </button>
        {isOpen && (
            <div className="px-4 pb-4 sm:px-5 bg-zinc-50/60 dark:bg-black/20 border-t border-zinc-100 dark:border-white/5 animate-in fade-in duration-150">
                {children}
            </div>
        )}
    </div>
);

window.SettingsView = React.memo(({
    user,
    enableJobLimit,
    setEnableJobLimit,
    isDark,
    setIsDark,
    isNightLight,
    setIsNightLight,
    defaultView = 'DASHBOARD',
    setDefaultView,
    wasteOilVolume = 0,
    upcomingBookedOil = 0,
    wasteOilHistory = [],
    onSetManualWasteOil,
    onEmptyWasteOil
}) => {
    const [activeSection, setActiveSection] = React.useState('notifications');
    const [mobileOpen, setMobileOpen] = React.useState(null);
    const [openSub, setOpenSub] = React.useState({ notifTypes: false, scheduleTimes: false, oilHistory: false });

    const [isCompact, setIsCompact] = React.useState(() => localStorage.getItem('autogrid_table_density') === 'compact');
    const [cacheCleared, setCacheCleared] = React.useState(false);
    const [testSent, setTestSent] = React.useState(false);
    const [testType, setTestType] = React.useState('morning');
    const [manualWasteOil, setManualWasteOil] = React.useState('');
    const [wasteSaved, setWasteSaved] = React.useState(false);

    const [notifCfg, setNotifCfg] = React.useState(() =>
        window.getNotificationSettings
            ? window.getNotificationSettings()
            : {
                enabled: true,
                pausedUntil: null,
                quietHours: false,
                quietMode: 'all',
                quietStart: 21,
                quietEnd: 7,
                weekdayQuietStart: 21,
                weekdayQuietEnd: 7,
                weekendQuietStart: 22,
                weekendQuietEnd: 8,
                schedule: { morningHour: 6, tomorrowHour: 17, forgottenHour: 20 },
                types: {}
            }
    );

    const saveNotifCfg = (next) => {
        setNotifCfg(next);
        localStorage.setItem('autogrid_notif_settings', JSON.stringify(next));
    };

    React.useEffect(() => {
        const syncCfg = () => {
            if (window.getNotificationSettings) {
                setNotifCfg(window.getNotificationSettings());
            }
        };
        window.addEventListener('storage', syncCfg);
        return () => window.removeEventListener('storage', syncCfg);
    }, []);

    const setScheduleHour = (key, val) => {
        saveNotifCfg({
            ...notifCfg,
            schedule: { ...(notifCfg.schedule || {}), [key]: Number(val) }
        });
    };

    const toggleNotifType = (key) => {
        saveNotifCfg({ ...notifCfg, types: { ...notifCfg.types, [key]: notifCfg.types[key] === false } });
    };

    const setPause = (hours) => {
        saveNotifCfg({ ...notifCfg, pausedUntil: hours ? Date.now() + hours * 3600000 : null });
    };

    const notifList = [
        { key: 'morning', label: 'Morgonbriefing (06:00)' },
        { key: 'upcoming', label: '90 min före nästa bil' },
        { key: 'tomorrow', label: 'Morgondagens förberedelse (17:00)' },
        { key: 'forgotten', label: 'Glömda jobb (20:00)' },
        { key: 'invoice', label: 'Fredagspåminnelse fakturering' },
        { key: 'oil', label: 'Spillolja (22/27 L & prognos)' },
        { key: 'oilShortage', label: 'Oljebrist i lager' },
        { key: 'return', label: 'Kundåterkomst (1 år)' },
        { key: 'missingData', label: 'Saknar prisuppgift / utgift' },
        { key: 'monthly', label: 'Månadssummering (den 1:a)' },
        { key: 'tasks', label: 'Kvarvarande anteckningar (16:00)' }
    ];

    const activeNotifCount = notifList.filter(i => notifCfg.types[i.key] !== false).length;
    const isPaused = notifCfg.pausedUntil && Date.now() < notifCfg.pausedUntil;
    const pauseLabel = isPaused
        ? new Date(notifCfg.pausedUntil).toLocaleString('sv-SE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
        : null;

    const wastePercentage = Math.min(100, Math.max(0, (wasteOilVolume / 30) * 100));
    const isWasteCritical = wasteOilVolume >= 27;
    const isWasteWarning = wasteOilVolume >= 22;

    const handleSaveWasteOil = () => {
        if (manualWasteOil === '' || !onSetManualWasteOil) return;
        onSetManualWasteOil(manualWasteOil);
        setManualWasteOil('');
        setWasteSaved(true);
        setTimeout(() => setWasteSaved(false), 2500);
    };

    const handleCompactToggle = (val) => {
        setIsCompact(val);
        localStorage.setItem('autogrid_table_density', val ? 'compact' : 'spacious');
        setTimeout(() => window.location.reload(), 300);
    };

    const clearLocalVehicleCache = () => {
        if (confirm("Vill du rensa den lokala cachen för fordonsdata? Appen kommer att hämta ny data från databasen nästa gång bilarna visas.")) {
            localStorage.removeItem('os_vehicle_cache');
            setCacheCleared(true);
            setTimeout(() => setCacheCleared(false), 3000);
        }
    };

    React.useEffect(() => {
        if (window.lucide) window.lucide.createIcons();
    }, [activeSection, mobileOpen, openSub, notifCfg, isDark, testSent, cacheCleared, wasteSaved]);

    const viewLabels = { DASHBOARD: 'Dashboard', CALENDAR: 'Kalender', PROGNOS: 'Prognos', CUSTOMERS: 'Kunder', LAGER: 'Lager' };

    const sections = [
        {
            id: 'notifications',
            label: 'Notiser & Briefings',
            icon: 'bell',
            summary: !notifCfg.enabled ? 'Avstängd' : isPaused ? `Pausad till ${pauseLabel}` : `På • ${activeNotifCount}/${notifList.length} aktiva`,
            dot: isPaused || !notifCfg.enabled ? 'bg-zinc-400' : 'bg-emerald-500'
        },
        {
            id: 'appearance',
            label: 'Utseende & Vy',
            icon: 'monitor',
            summary: `${isDark ? 'Mörkt' : 'Ljust'} • ${viewLabels[defaultView] || 'Dashboard'}`
        },
        {
            id: 'oil',
            label: 'Spillolja',
            icon: 'droplet',
            summary: `${wasteOilVolume.toFixed(1)} / 30 L`,
            badge: `${wasteOilVolume.toFixed(0)} L`,
            badgeTone: isWasteCritical ? 'bg-red-500/15 text-red-500' : isWasteWarning ? 'bg-amber-500/15 text-amber-500' : 'bg-zinc-100 dark:bg-white/10 text-zinc-600 dark:text-zinc-300'
        },
        {
            id: 'system',
            label: 'System & Prestanda',
            icon: 'database',
            summary: enableJobLimit ? 'Prestandaspärr aktiv (150)' : 'Fullt arkiv'
        },
        {
            id: 'account',
            label: 'Konto',
            icon: 'user',
            summary: user?.email || 'Inloggad'
        }
    ];

    const hoursOptions = Array.from({ length: 24 }, (_, i) => i);

    const renderSectionContent = (id) => {
        if (id === 'notifications') {
            return (
                <div className="bg-white dark:bg-[#182032] border border-zinc-200 dark:border-white/10 rounded-2xl overflow-hidden divide-y divide-zinc-100 dark:divide-white/5 shadow-sm">
                    <SettingRow
                        label="Systemnotiser"
                        description="Automatiska briefings och varningar i System-fliken."
                        icon="bell"
                        active={notifCfg.enabled}
                        onChange={(val) => saveNotifCfg({ ...notifCfg, enabled: val })}
                    />

                    {notifCfg.enabled && (
                        <>
                            {/* Tillfällig paus */}
                            <div className="px-4 py-3.5 sm:px-5 sm:py-4 space-y-3">
                                <div className="flex items-center gap-3.5">
                                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isPaused ? 'bg-orange-50 text-orange-500 dark:bg-orange-500/15' : 'bg-zinc-100 dark:bg-white/5 text-zinc-500 dark:text-zinc-400'}`}>
                                        <SafeIcon name="pause-circle" size={17} />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-[13px] font-semibold text-zinc-900 dark:text-white leading-snug">Pausa tillfälligt</div>
                                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                                            {isPaused ? `Pausad till ${pauseLabel}` : 'Stäng av systemnotiser under en vald period.'}
                                        </div>
                                    </div>
                                </div>
                                <div className="flex flex-wrap gap-2 pl-12">
                                    {[
                                        { label: '2 tim', h: 2 },
                                        { label: '24 tim', h: 24 },
                                        { label: '7 dagar', h: 168 }
                                    ].map(btn => (
                                        <button
                                            key={btn.h}
                                            type="button"
                                            onClick={() => setPause(btn.h)}
                                            className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-zinc-100 dark:bg-white/5 hover:bg-orange-50 hover:text-orange-600 dark:hover:bg-orange-500/15 dark:hover:text-orange-400 text-zinc-700 dark:text-zinc-300 transition-colors active:scale-95"
                                        >
                                            {btn.label}
                                        </button>
                                    ))}
                                    {isPaused && (
                                        <button
                                            type="button"
                                            onClick={() => setPause(null)}
                                            className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-orange-500 hover:bg-orange-600 text-white transition-colors active:scale-95"
                                        >
                                            Återuppta nu
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Tysta timmar: enhetlig eller vardag/helg */}
                            <div>
                                <SettingRow
                                    label="Tysta timmar"
                                    description={
                                        notifCfg.quietMode === 'split'
                                            ? `Vardag ${String(notifCfg.weekdayQuietStart ?? 21).padStart(2, '0')}:00–${String(notifCfg.weekdayQuietEnd ?? 7).padStart(2, '0')}:00 • Helg ${String(notifCfg.weekendQuietStart ?? 22).padStart(2, '0')}:00–${String(notifCfg.weekendQuietEnd ?? 8).padStart(2, '0')}:00`
                                            : `Inga systemnotiser kl. ${String(notifCfg.quietStart ?? 21).padStart(2, '0')}:00–${String(notifCfg.quietEnd ?? 7).padStart(2, '0')}:00`
                                    }
                                    icon="moon"
                                    active={notifCfg.quietHours}
                                    onChange={(val) => saveNotifCfg({ ...notifCfg, quietHours: val })}
                                />
                                {notifCfg.quietHours && (
                                    <div className="px-4 pb-4 sm:px-5 pl-12 sm:pl-16 space-y-3 text-[12px]">
                                        <div className="inline-flex rounded-lg bg-zinc-100 dark:bg-white/5 p-0.5 border border-zinc-200/70 dark:border-white/10">
                                            {[
                                                { id: 'all', label: 'Alla dagar' },
                                                { id: 'split', label: 'Vardag & Helg' }
                                            ].map(m => (
                                                <button
                                                    key={m.id}
                                                    type="button"
                                                    onClick={() => saveNotifCfg({ ...notifCfg, quietMode: m.id })}
                                                    className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                                                        (notifCfg.quietMode || 'all') === m.id
                                                            ? 'bg-white dark:bg-[#182032] text-orange-600 dark:text-orange-400 shadow-2xs'
                                                            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-white'
                                                    }`}
                                                >
                                                    {m.label}
                                                </button>
                                            ))}
                                        </div>

                                        {(notifCfg.quietMode || 'all') === 'all' ? (
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="text-zinc-500 dark:text-zinc-400 w-16">Alla dagar</span>
                                                <select
                                                    value={notifCfg.quietStart ?? 21}
                                                    onChange={(e) => saveNotifCfg({ ...notifCfg, quietStart: Number(e.target.value) })}
                                                    className="px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-[#0f1522] border border-zinc-200 dark:border-white/10 font-semibold text-zinc-800 dark:text-white outline-none focus:border-orange-500"
                                                >
                                                    {hoursOptions.map(h => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
                                                </select>
                                                <span className="text-zinc-500 dark:text-zinc-400">–</span>
                                                <select
                                                    value={notifCfg.quietEnd ?? 7}
                                                    onChange={(e) => saveNotifCfg({ ...notifCfg, quietEnd: Number(e.target.value) })}
                                                    className="px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-[#0f1522] border border-zinc-200 dark:border-white/10 font-semibold text-zinc-800 dark:text-white outline-none focus:border-orange-500"
                                                >
                                                    {hoursOptions.map(h => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
                                                </select>
                                            </div>
                                        ) : (
                                            <div className="space-y-2">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="text-zinc-500 dark:text-zinc-400 w-16">Vardagar</span>
                                                    <select
                                                        value={notifCfg.weekdayQuietStart ?? 21}
                                                        onChange={(e) => saveNotifCfg({ ...notifCfg, weekdayQuietStart: Number(e.target.value) })}
                                                        className="px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-[#0f1522] border border-zinc-200 dark:border-white/10 font-semibold text-zinc-800 dark:text-white outline-none focus:border-orange-500"
                                                    >
                                                        {hoursOptions.map(h => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
                                                    </select>
                                                    <span className="text-zinc-500 dark:text-zinc-400">–</span>
                                                    <select
                                                        value={notifCfg.weekdayQuietEnd ?? 7}
                                                        onChange={(e) => saveNotifCfg({ ...notifCfg, weekdayQuietEnd: Number(e.target.value) })}
                                                        className="px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-[#0f1522] border border-zinc-200 dark:border-white/10 font-semibold text-zinc-800 dark:text-white outline-none focus:border-orange-500"
                                                    >
                                                        {hoursOptions.map(h => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
                                                    </select>
                                                </div>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="text-zinc-500 dark:text-zinc-400 w-16">Helg</span>
                                                    <select
                                                        value={notifCfg.weekendQuietStart ?? 22}
                                                        onChange={(e) => saveNotifCfg({ ...notifCfg, weekendQuietStart: Number(e.target.value) })}
                                                        className="px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-[#0f1522] border border-zinc-200 dark:border-white/10 font-semibold text-zinc-800 dark:text-white outline-none focus:border-orange-500"
                                                    >
                                                        {hoursOptions.map(h => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
                                                    </select>
                                                    <span className="text-zinc-500 dark:text-zinc-400">–</span>
                                                    <select
                                                        value={notifCfg.weekendQuietEnd ?? 8}
                                                        onChange={(e) => saveNotifCfg({ ...notifCfg, weekendQuietEnd: Number(e.target.value) })}
                                                        className="px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-[#0f1522] border border-zinc-200 dark:border-white/10 font-semibold text-zinc-800 dark:text-white outline-none focus:border-orange-500"
                                                    >
                                                        {hoursOptions.map(h => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
                                                    </select>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Fällbar dropdown för anpassningsbara briefingtider */}
                            <SubDropdown
                                label="Briefingtider"
                                subtitle="Ställ in klockslag för morgon, förberedelse och kvällskoll."
                                icon="clock"
                                badge={`${String(notifCfg.schedule?.morningHour ?? 6).padStart(2, '0')}:00 • ${String(notifCfg.schedule?.tomorrowHour ?? 17).padStart(2, '0')}:00 • ${String(notifCfg.schedule?.forgottenHour ?? 20).padStart(2, '0')}:00`}
                                isOpen={openSub.scheduleTimes}
                                onToggle={() => setOpenSub(p => ({ ...p, scheduleTimes: !p.scheduleTimes }))}
                            >
                                <div className="divide-y divide-zinc-200/70 dark:divide-white/5 pt-1 text-[12.5px]">
                                    {[
                                        { key: 'morningHour', label: 'Morgonbriefing', def: 6 },
                                        { key: 'tomorrowHour', label: 'Morgondagens förberedelse', def: 17 },
                                        { key: 'forgottenHour', label: 'Glömda jobb (kvällskoll)', def: 20 }
                                    ].map(row => (
                                        <div key={row.key} className="py-2.5 flex items-center justify-between gap-3">
                                            <span className="font-medium text-zinc-700 dark:text-zinc-200">{row.label}</span>
                                            <select
                                                value={notifCfg.schedule?.[row.key] ?? row.def}
                                                onChange={(e) => setScheduleHour(row.key, e.target.value)}
                                                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0f1522] border border-zinc-200 dark:border-white/10 font-semibold text-zinc-900 dark:text-white outline-none focus:border-orange-500"
                                            >
                                                {hoursOptions.map(h => <option key={h} value={h}>Från {String(h).padStart(2, '0')}:00</option>)}
                                            </select>
                                        </div>
                                    ))}
                                </div>
                            </SubDropdown>

                            {/* Dropdown för individuella notiser */}
                            <SubDropdown
                                label="Aktiva notistyper"
                                subtitle="Välj exakt vilka automatiska påminnelser som ska skickas."
                                icon="sliders"
                                badge={`${activeNotifCount}/${notifList.length}`}
                                isOpen={openSub.notifTypes}
                                onToggle={() => setOpenSub(p => ({ ...p, notifTypes: !p.notifTypes }))}
                            >
                                <div className="divide-y divide-zinc-200/70 dark:divide-white/5 pt-1">
                                    {notifList.map(item => {
                                        const active = notifCfg.types[item.key] !== false;
                                        return (
                                            <div
                                                key={item.key}
                                                onClick={() => toggleNotifType(item.key)}
                                                className="py-2.5 flex items-center justify-between cursor-pointer group"
                                            >
                                                <span className="text-[12.5px] font-medium text-zinc-700 dark:text-zinc-200 group-hover:text-orange-500 transition-colors">
                                                    {item.label}
                                                </span>
                                                <Switch active={active} />
                                            </div>
                                        );
                                    })}
                                </div>
                            </SubDropdown>
                        </>
                    )}

                    {/* Testknapp + väljare för specifik notistyp */}
                    <div className="px-4 py-3.5 sm:px-5 sm:py-4 space-y-3">
                        <div className="flex items-center gap-3.5">
                            <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-white/5 text-zinc-500 dark:text-zinc-400 flex items-center justify-center shrink-0">
                                <SafeIcon name="send" size={17} />
                            </div>
                            <div className="min-w-0">
                                <div className="text-[13px] font-semibold text-zinc-900 dark:text-white leading-snug">Testa specifik notis</div>
                                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug mt-0.5">Skickar vald notis med aktuell data till System-fliken.</div>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 pl-12">
                            <select
                                value={testType}
                                onChange={(e) => setTestType(e.target.value)}
                                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-zinc-50 dark:bg-[#0f1522] border border-zinc-200 dark:border-white/10 text-[12px] font-semibold text-zinc-900 dark:text-white outline-none focus:border-orange-500 cursor-pointer"
                            >
                                {notifList.map(item => (
                                    <option key={item.key} value={item.key}>{item.label}</option>
                                ))}
                            </select>
                            <button
                                type="button"
                                onClick={async () => {
                                    if (!window.sendSpecificTestBriefing) return;
                                    await window.sendSpecificTestBriefing(testType, { wasteOilVolume, upcomingBookedOil });
                                    setTestSent(true);
                                    setTimeout(() => setTestSent(false), 2500);
                                }}
                                className={`px-3.5 py-2 rounded-xl text-[11px] font-bold transition-all flex items-center gap-1.5 active:scale-95 shrink-0 ${testSent ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400' : 'bg-orange-500 hover:bg-orange-600 text-white'}`}
                            >
                                <SafeIcon name={testSent ? "check" : "send"} size={13} />
                                {testSent ? "Skickad" : "Testa"}
                            </button>
                        </div>
                    </div>
                </div>
            );
        }

        if (id === 'appearance') {
            return (
                <div className="bg-white dark:bg-[#182032] border border-zinc-200 dark:border-white/10 rounded-2xl overflow-hidden divide-y divide-zinc-100 dark:divide-white/5 shadow-sm">
                    <SettingRow
                        label="Mörkt läge (Dark Mode)"
                        description="Växla mellan ljust och mörkt gränssnitt."
                        icon="moon"
                        active={isDark}
                        onChange={setIsDark}
                    />
                    {!isDark && (
                        <SettingRow
                            label="Nattljus"
                            description="Varmare färgtoner för att skona ögonen."
                            icon="sun"
                            active={isNightLight}
                            onChange={setIsNightLight}
                        />
                    )}
                    <SettingRow
                        label="Kompakt tabellvy"
                        description="Fäller ihop rader på Dashboarden som standard."
                        icon="align-justify"
                        active={isCompact}
                        onChange={handleCompactToggle}
                    />
                    {setDefaultView && (
                        <SettingRow
                            label="Standardvy vid start"
                            description="Välj vilken vy som öppnas först på den här enheten."
                            icon="layout"
                            right={
                                <select
                                    value={defaultView}
                                    onChange={(e) => setDefaultView(e.target.value)}
                                    className="px-3 py-2 rounded-xl bg-zinc-50 dark:bg-[#0f1522] border border-zinc-200 dark:border-white/10 text-[12px] font-semibold text-zinc-900 dark:text-white outline-none focus:border-orange-500 cursor-pointer shrink-0"
                                >
                                    <option value="DASHBOARD">Dashboard</option>
                                    <option value="CALENDAR">Kalender</option>
                                    <option value="PROGNOS">Prognos</option>
                                    <option value="CUSTOMERS">Kunder</option>
                                    <option value="LAGER">Lager</option>
                                </select>
                            }
                        />
                    )}
                </div>
            );
        }

        if (id === 'oil') {
            return (
                <div className="bg-white dark:bg-[#182032] border border-zinc-200 dark:border-white/10 rounded-2xl overflow-hidden divide-y divide-zinc-100 dark:divide-white/5 shadow-sm">
                    <div className="p-4 sm:p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3.5">
                                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isWasteCritical ? 'bg-red-50 dark:bg-red-500/15 text-red-500' : isWasteWarning ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-500' : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-500'}`}>
                                    <SafeIcon name="droplet" size={17} />
                                </div>
                                <div>
                                    <div className="text-[13px] font-semibold text-zinc-900 dark:text-white">Spilloljeuppsamlare</div>
                                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                        {upcomingBookedOil > 0 ? `+${upcomingBookedOil.toFixed(1)} L i bokade jobb • ` : ''}Varning vid 22 L / 27 L
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-2.5">
                                <span className="text-[14px] font-mono font-bold text-zinc-900 dark:text-white">
                                    {wasteOilVolume.toFixed(1)} <span className="text-zinc-400 font-normal text-[12px]">/ 30 L</span>
                                </span>
                                {onEmptyWasteOil && (
                                    <button
                                        type="button"
                                        onClick={onEmptyWasteOil}
                                        className="px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-white/5 hover:bg-orange-50 hover:text-orange-600 dark:hover:bg-orange-500/15 text-zinc-700 dark:text-zinc-200 text-[11px] font-semibold transition-colors flex items-center gap-1.5 active:scale-95"
                                    >
                                        <SafeIcon name="rotate-ccw" size={12} />
                                        Töm
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="h-2 w-full bg-zinc-100 dark:bg-black/40 rounded-full overflow-hidden">
                            <div
                                className={`h-full transition-all duration-500 rounded-full ${isWasteCritical ? 'bg-red-500' : isWasteWarning ? 'bg-amber-500' : 'bg-emerald-500'}`}
                                style={{ width: `${wastePercentage}%` }}
                            />
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-zinc-100 dark:border-white/5">
                            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">Sätt manuell nivå i liter:</span>
                            <div className="flex items-center gap-2">
                                <input
                                    type="number"
                                    step="0.5"
                                    min="0"
                                    placeholder={wasteOilVolume.toFixed(1)}
                                    value={manualWasteOil}
                                    onChange={(e) => setManualWasteOil(e.target.value)}
                                    className="w-20 px-3 py-1.5 rounded-xl bg-zinc-50 dark:bg-[#0f1522] border border-zinc-200 dark:border-white/10 text-[12px] font-mono font-bold text-zinc-900 dark:text-white text-right outline-none focus:border-orange-500"
                                />
                                <button
                                    type="button"
                                    onClick={handleSaveWasteOil}
                                    className={`px-3.5 py-1.5 rounded-xl text-[11px] font-bold transition-all flex items-center gap-1.5 active:scale-95 ${wasteSaved ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400' : 'bg-orange-500 hover:bg-orange-600 text-white'}`}
                                >
                                    <SafeIcon name={wasteSaved ? "check" : "save"} size={13} />
                                    {wasteSaved ? "Sparad" : "Spara"}
                                </button>
                            </div>
                        </div>
                    </div>

                    {wasteOilHistory.length > 0 && (
                        <SubDropdown
                            label="Tömningshistorik"
                            subtitle={`Totalt tömt: ${wasteOilHistory.reduce((sum, item) => sum + (parseFloat(item.volume) || 0), 0).toFixed(1)} L`}
                            icon="history"
                            badge={`${wasteOilHistory.length} st`}
                            isOpen={openSub.oilHistory}
                            onToggle={() => setOpenSub(p => ({ ...p, oilHistory: !p.oilHistory }))}
                        >
                            <div className="divide-y divide-zinc-200/70 dark:divide-white/5 pt-1">
                                {wasteOilHistory.slice(0, 8).map((item, idx) => (
                                    <div key={item.id || idx} className="py-2 flex items-center justify-between text-[12px]">
                                        <span className="font-mono text-zinc-600 dark:text-zinc-400">
                                            {String(item.date || '').replace('T', ' ')}
                                        </span>
                                        <span className="font-mono font-bold text-zinc-900 dark:text-white">
                                            {Number(item.volume || 0).toFixed(1)} L
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </SubDropdown>
                    )}
                </div>
            );
        }

        if (id === 'system') {
            return (
                <div className="bg-white dark:bg-[#182032] border border-zinc-200 dark:border-white/10 rounded-2xl overflow-hidden divide-y divide-zinc-100 dark:divide-white/5 shadow-sm">
                    <SettingRow
                        label="Prestandaspärr (150 senaste)"
                        description="Hämtar endast de 150 senast skapade uppdragen för snabbare laddning."
                        icon="zap"
                        active={enableJobLimit}
                        onChange={setEnableJobLimit}
                    />
                    <SettingRow
                        label="Rensa lokal fordons-cache"
                        description="Rensar sparade specifikationer på den här enheten."
                        icon="hard-drive"
                        right={
                            <button
                                type="button"
                                onClick={clearLocalVehicleCache}
                                className={`px-3.5 py-2 rounded-xl text-[11px] font-bold transition-all flex items-center gap-1.5 active:scale-95 shrink-0 ${cacheCleared ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400' : 'bg-zinc-100 dark:bg-white/5 text-zinc-700 dark:text-zinc-200 hover:bg-orange-50 hover:text-orange-600 dark:hover:bg-orange-500/15'}`}
                            >
                                <SafeIcon name={cacheCleared ? "check" : "trash-2"} size={13} />
                                {cacheCleared ? "Rensad" : "Rensa"}
                            </button>
                        }
                    />
                </div>
            );
        }

        if (id === 'account') {
            return (
                <div className="bg-white dark:bg-[#182032] border border-zinc-200 dark:border-white/10 rounded-2xl p-4 sm:p-5 shadow-sm flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-10 h-10 bg-zinc-900 dark:bg-white/10 flex items-center justify-center font-black rounded-xl text-white uppercase text-[14px] shrink-0">
                            {user?.email ? user.email[0] : 'U'}
                        </div>
                        <div className="min-w-0">
                            <div className="text-[13px] font-bold text-zinc-900 dark:text-white truncate">{user?.displayName || 'Operator'}</div>
                            <div className="text-[11px] text-zinc-500 font-mono truncate">{user?.email}</div>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => window.firebase.auth().signOut()}
                        className="px-3.5 py-2 bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-500/20 rounded-xl text-[11px] font-bold transition-all flex items-center gap-1.5 active:scale-95 shrink-0"
                    >
                        <SafeIcon name="log-out" size={14} /> Logga ut
                    </button>
                </div>
            );
        }

        return null;
    };

    const currentSectionMeta = sections.find(s => s.id === activeSection) || sections[0];

    return (
        <div className="relative w-full max-w-[1100px] ml-0 animate-in fade-in slide-in-from-left-4 duration-500 pb-20 lg:pb-12">
            {/* Header */}
            <div className="flex items-center gap-3 md:gap-4 mb-6 px-4 pt-4 lg:px-0 lg:pt-0">
                <div className="relative shrink-0">
                    <div className="absolute inset-0 bg-orange-500/30 blur-lg rounded-full" />
                    <div className="relative w-10 h-10 md:w-11 md:h-11 rounded-xl flex items-center justify-center text-white shadow-md bg-gradient-to-br from-orange-400 to-orange-600">
                        <SafeIcon name="settings" size={20} />
                    </div>
                </div>
                <div>
                    <h1 className="text-xl md:text-2xl font-black text-zinc-900 dark:text-white uppercase tracking-tight leading-none">
                        SYSTEM<span className="text-zinc-400 dark:text-zinc-500 font-light">INSTÄLLNINGAR</span>
                    </h1>
                    <p className="text-[10px] font-bold text-orange-500 dark:text-orange-400 uppercase tracking-widest mt-1">
                        Konfiguration & Notiser
                    </p>
                </div>
            </div>

            {/* MOBIL (< md): Moderna expanderbara dropdown-sektioner */}
            <div className="md:hidden px-4 space-y-2.5">
                {sections.map(sec => {
                    const isOpen = mobileOpen === sec.id;
                    return (
                        <div key={sec.id} className="rounded-2xl overflow-hidden border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#182032] shadow-sm">
                            <button
                                type="button"
                                onClick={() => setMobileOpen(isOpen ? null : sec.id)}
                                className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left active:bg-zinc-50 dark:active:bg-white/5 transition-colors"
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${isOpen ? 'bg-orange-500 text-white' : 'bg-zinc-100 dark:bg-white/5 text-zinc-500 dark:text-zinc-400'}`}>
                                        <SafeIcon name={sec.icon} size={17} />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-[13px] font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                                            <span>{sec.label}</span>
                                            {sec.dot && <span className={`w-1.5 h-1.5 rounded-full ${sec.dot}`} />}
                                        </div>
                                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">{sec.summary}</div>
                                    </div>
                                </div>
                                <SafeIcon
                                    name="chevron-down"
                                    size={17}
                                    className={`text-zinc-400 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180 text-orange-500' : ''}`}
                                />
                            </button>
                            {isOpen && (
                                <div className="p-2.5 pt-0 bg-zinc-50/70 dark:bg-black/20 border-t border-zinc-100 dark:border-white/5">
                                    <div className="pt-2.5">{renderSectionContent(sec.id)}</div>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* TABLET & DATOR (md+): Google/Facebook-stil med sidomeny + detaljvy */}
            <div className="hidden md:grid md:grid-cols-[240px_1fr] lg:grid-cols-[260px_1fr] gap-6 px-4 lg:px-0 items-start">
                <nav className="sticky top-4 bg-white dark:bg-[#182032] border border-zinc-200 dark:border-white/10 rounded-2xl p-2 space-y-1 shadow-sm">
                    {sections.map(sec => {
                        const active = activeSection === sec.id;
                        return (
                            <button
                                key={sec.id}
                                type="button"
                                onClick={() => setActiveSection(sec.id)}
                                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all ${
                                    active
                                        ? 'bg-orange-50 dark:bg-orange-500/15 text-orange-600 dark:text-orange-400 font-bold'
                                        : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100/80 dark:hover:bg-white/5 font-medium'
                                }`}
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    <SafeIcon name={sec.icon} size={17} className={active ? 'text-orange-500' : 'text-zinc-400'} />
                                    <span className="text-[13px] truncate">{sec.label}</span>
                                </div>
                                {sec.badge ? (
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${sec.badgeTone}`}>
                                        {sec.badge}
                                    </span>
                                ) : sec.dot ? (
                                    <span className={`w-2 h-2 rounded-full shrink-0 ${sec.dot}`} />
                                ) : null}
                            </button>
                        );
                    })}
                </nav>

                <div className="space-y-3 min-w-0">
                    <div className="px-1">
                        <h2 className="text-[15px] font-bold text-zinc-900 dark:text-white">{currentSectionMeta.label}</h2>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{currentSectionMeta.summary}</p>
                    </div>
                    {renderSectionContent(activeSection)}
                </div>
            </div>
        </div>
    );
});
