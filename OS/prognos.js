// prognos.js - Modern responsiv prognosvy med sidomeny & dropdown-sektioner

const SafeIcon = React.memo(({ name, size = 14, className = "" }) => (
    <span className={`inline-flex items-center justify-center shrink-0 ${className}`}>
        <window.Icon name={name} size={size} />
    </span>
));

const stripHtml = (html) => String(html || '').replace(/<br\s*[\/]?>/gi, " ").replace(/<[^>]*>?/gm, '').trim();

const getMonthDiff = (d1, d2) => {
    return (d1.getFullYear() - d2.getFullYear()) * 12 + (d1.getMonth() - d2.getMonth());
};

window.PrognosView = React.memo(({ allJobs, setView }) => {
    const [historyJobs, setHistoryJobs] = React.useState([]);
    const [isLoading, setIsLoading] = React.useState(true);
    const [activeBucket, setActiveBucket] = React.useState('THIS_MONTH');
    const [mobileOpenBucket, setMobileOpenBucket] = React.useState('THIS_MONTH');
    const [oldOpen, setOldOpen] = React.useState(false);

    React.useEffect(() => {
        let isMounted = true;
        const fetchHistory = async () => {
            if (!window.db) return;
            setIsLoading(true);
            try {
                const twoYearsAgo = new Date();
                twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);
                const dateLimit = twoYearsAgo.toISOString().split('T')[0];

                const snap = await window.db.collection('jobs')
                    .where('datum', '>=', dateLimit)
                    .get();

                if (isMounted) {
                    setHistoryJobs(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
                    setIsLoading(false);
                }
            } catch (error) {
                console.error("Fel vid hämtning av prognoshistorik:", error);
                if (isMounted) setIsLoading(false);
            }
        };
        fetchHistory();
        return () => { isMounted = false; };
    }, []);

    const feedData = React.useMemo(() => {
        const groups = {};
        const combined = [...historyJobs, ...allJobs];
        const uniqueJobs = Array.from(new Map(combined.map(j => [j.id, j])).values());

        uniqueJobs.forEach(job => {
            if (!job.regnr || job.regnr === '-' || job.deleted || !job.datum) return;
            if (job.kundnamn && job.kundnamn.toUpperCase().includes('BMG')) return;

            const reg = job.regnr.toUpperCase().replace(/\s+/g, '');
            if (!groups[reg]) groups[reg] = { jobs: [], customer: job.kundnamn, model: job.bilmodell };
            groups[reg].jobs.push(job);
        });

        const now = new Date();
        const results = {
            OLD_OVERDUE: [],
            PAST_3M: [],
            THIS_MONTH: [],
            NEXT_3M: [],
            UPCOMING: []
        };

        Object.keys(groups).forEach(reg => {
            const vehicle = groups[reg];
            vehicle.jobs.sort((a, b) => (new Date(b.datum).getTime() || 0) - (new Date(a.datum).getTime() || 0));

            const latestJob = vehicle.jobs[0];
            const latestStr = (String(latestJob.paket || '') + ' ' + String(latestJob.kommentar || '')).toLowerCase();
            if (latestStr.includes('såld') || latestStr.includes('skrotad') || latestStr.includes('ägarbyte')) {
                return;
            }

            const getKm = (j) => {
                const match = String(j.kommentar || '').match(/(\d+)\s*km/i);
                if (match) return parseInt(match[1], 10);

                if (j.miltal) {
                    let m = parseInt(String(j.miltal).replace(/[^0-9]/g, ''));
                    if (m < 50000 && m > 0) return m * 10;
                    return m;
                }
                return 0;
            };

            const validMilJobs = vehicle.jobs
                .map(j => ({ date: new Date(j.datum), km: getKm(j), job: j }))
                .filter(j => j.km > 0)
                .sort((a, b) => b.date.getTime() - a.date.getTime());

            let estMileage = 0;
            let kmPerDay = 41;

            if (validMilJobs.length >= 2) {
                let j1 = validMilJobs[0], j2 = validMilJobs[validMilJobs.length - 1];
                let diffDays = Math.abs((j1.date - j2.date) / (1000 * 60 * 60 * 24));
                if (diffDays > 30 && Math.abs(j1.km - j2.km) > 0) {
                    kmPerDay = Math.min(Math.max(Math.abs(j1.km - j2.km) / diffDays, 5), 150);
                }
            }
            if (validMilJobs.length > 0) {
                let daysSinceLastKnown = Math.floor((now - validMilJobs[0].date) / (1000 * 60 * 60 * 24));
                estMileage = Math.round(validMilJobs[0].km + (daysSinceLastKnown * kmPerDay));
            }

            let lastOilDate = null,
                lastBrakeDate = null,
                lastCabinDate = null,
                lastAirDate = null,
                lastFuelDate = null,
                lastHaldexDate = null,
                lastSparkPlugDate = null;

            vehicle.jobs.forEach(j => {
                const p = String(j.paket || '').toLowerCase().trim();
                const c = String(j.kommentar || '').toLowerCase();
                const d = new Date(j.datum);
                const km = getKm(j);

                if (p === 'oljebyte' && !lastOilDate) {
                    lastOilDate = { date: d, km: km, job: j };
                }

                if ((p.includes('bromsvätska') || c.includes('bromsvätska')) && !lastBrakeDate) lastBrakeDate = { date: d, job: j };
                if ((p.includes('kupéfilter') || p.includes('kupefilter') || p.includes('pollenfilter') || c.includes('kupéfilter') || c.includes('kupefilter')) && !lastCabinDate) lastCabinDate = { date: d, job: j };
                if ((p.includes('luftfilter') || c.includes('luftfilter')) && !lastAirDate) lastAirDate = { date: d, job: j };
                if ((p.includes('bränslefilter') || c.includes('bränslefilter') || p.includes('dieselfilter') || c.includes('dieselfilter')) && !lastFuelDate) lastFuelDate = { date: d, job: j };
                if ((p.includes('haldex') || c.includes('haldex') || p.includes('fyrhjuls') || c.includes('fyrhjuls')) && !lastHaldexDate) lastHaldexDate = { date: d, job: j };
                if ((p.includes('tändstift') || c.includes('tändstift')) && !lastSparkPlugDate) lastSparkPlugDate = { date: d, job: j };
            });

            if (!lastOilDate) return;

            const needs = ['Oljebyte/Inspektion'];
            let earliestDueDate = new Date(lastOilDate.date);
            earliestDueDate.setFullYear(earliestDueDate.getFullYear() + 1);
            let referenceJob = lastOilDate.job;

            let hasMileageWarning = false;
            if (estMileage > 0 && lastOilDate.km > 0) {
                if (estMileage - lastOilDate.km >= 15000) {
                    hasMileageWarning = true;
                }
            }

            const checkAddon = (name, lastObj, years, warnIfMissing = false) => {
                if (!lastObj) {
                    if (warnIfMissing) needs.push(`${name}*`);
                    return;
                }

                let dueDate = new Date(lastObj.date);
                dueDate.setFullYear(dueDate.getFullYear() + years);

                let bufferedDueDate = new Date(earliestDueDate);
                bufferedDueDate.setMonth(bufferedDueDate.getMonth() + 3);

                if (dueDate <= bufferedDueDate) {
                    needs.push(name);
                }
            };

            checkAddon('Bromsvätska', lastBrakeDate, 2, true);
            checkAddon('Kupéfilter', lastCabinDate, 2, true);
            checkAddon('Luftfilter', lastAirDate, 6, true);
            checkAddon('Bränslefilter', lastFuelDate, 6, true);
            checkAddon('Haldex', lastHaldexDate, 3, false);
            checkAddon('Tändstift', lastSparkPlugDate, 4, false);

            const daysSinceLastContact = Math.floor((now - new Date(vehicle.jobs[0].datum)) / (1000 * 60 * 60 * 24));
            if (daysSinceLastContact > 1095) return;

            const monthDiff = getMonthDiff(earliestDueDate, now);
            let bucket = '';

            if (monthDiff < -3) bucket = 'OLD_OVERDUE';
            else if (monthDiff >= -3 && monthDiff <= -1) bucket = 'PAST_3M';
            else if (monthDiff === 0) bucket = 'THIS_MONTH';
            else if (monthDiff >= 1 && monthDiff <= 3) bucket = 'NEXT_3M';
            else if (monthDiff > 3) bucket = 'UPCOMING';

            if (bucket) {
                const monthsSinceJob = getMonthDiff(now, new Date(referenceJob.datum));
                results[bucket].push({
                    id: reg,
                    regnr: reg,
                    customer: vehicle.customer || 'Okänd Kund',
                    model: vehicle.model || '',
                    referenceJob: referenceJob,
                    monthsSinceJob: monthsSinceJob,
                    monthDiff: monthDiff,
                    hasMileageWarning: hasMileageWarning,
                    needs: needs,
                    sortDate: earliestDueDate
                });
            }
        });

        const sortByDate = (a, b) => a.sortDate - b.sortDate;
        results.OLD_OVERDUE.sort(sortByDate);
        results.PAST_3M.sort(sortByDate);
        results.THIS_MONTH.sort(sortByDate);
        results.NEXT_3M.sort(sortByDate);
        results.UPCOMING.sort(sortByDate);
        results.UPCOMING = results.UPCOMING.slice(0, 5);

        return results;
    }, [allJobs, historyJobs]);

    React.useEffect(() => {
        if (window.lucide) window.lucide.createIcons();
    }, [feedData, activeBucket, mobileOpenBucket, oldOpen, isLoading]);

    const openProfile = (regnr, jobId) => {
        if (window.openVehicleProfile) window.openVehicleProfile(regnr, jobId);
    };

    const buckets = [
        { id: 'THIS_MONTH', label: 'Denna månad', subtitle: 'rekommenderas för service', icon: 'flame', badgeTone: 'bg-orange-500/15 text-orange-600 dark:text-orange-400' },
        { id: 'NEXT_3M', label: 'Kommande 3 mån', subtitle: 'rekommenderas för service', icon: 'calendar-range', badgeTone: 'bg-zinc-100 dark:bg-white/10 text-zinc-700 dark:text-zinc-300' },
        { id: 'PAST_3M', label: 'Senaste 3 mån', subtitle: 'rekommenderas för service', icon: 'history', badgeTone: 'bg-amber-500/15 text-amber-600 dark:text-amber-400' },
        { id: 'UPCOMING', label: 'Kommande (5)', subtitle: 'rekommenderas för service', icon: 'sparkles', badgeTone: 'bg-zinc-100 dark:bg-white/10 text-zinc-700 dark:text-zinc-300' },
        { id: 'OLD_OVERDUE', label: 'Äldre försenade', subtitle: 'väntar på uppdatering eller ny bokning', icon: 'archive', badgeTone: 'bg-zinc-100 dark:bg-white/10 text-zinc-700 dark:text-zinc-300' }
    ];

    const totalLeads = feedData.PAST_3M.length + feedData.THIS_MONTH.length + feedData.NEXT_3M.length + feedData.UPCOMING.length;

    const renderJobCard = (item, i) => {
        const job = item.referenceJob;
        const commentText = stripHtml(job.kommentar);
        const exactDate = job.datum ? job.datum.split('T')[0] : '';

        let timeText = item.monthsSinceJob === 0 ? "nyligen" : `${item.monthsSinceJob} mån sedan`;
        if (item.monthDiff > 0) {
            timeText += ` (dags om ${item.monthDiff} mån)`;
        }

        const mileageText = item.hasMileageWarning ? " (rek. även efter miltal)" : "";
        const mainService = item.needs[0];
        const addOns = item.needs.slice(1);

        return (
            <div
                key={item.id + i}
                onClick={() => openProfile(item.regnr, job.id)}
                className="bg-white dark:bg-[#182032] p-4 rounded-xl border border-zinc-200/80 dark:border-white/10 hover:border-orange-500 dark:hover:border-orange-500 shadow-sm hover:shadow-md transition-all cursor-pointer group flex flex-col md:flex-row md:items-stretch justify-between gap-3.5"
            >
                <div className="flex-1 flex flex-col justify-center text-[13px] text-zinc-700 dark:text-zinc-300 leading-snug">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <strong className="text-zinc-900 dark:text-white font-bold uppercase">{item.customer}</strong>
                        <span className="text-zinc-300 dark:text-zinc-600">•</span>
                        <span className="font-mono font-black tracking-wider text-zinc-900 dark:text-white bg-zinc-100 dark:bg-white/5 px-2 py-0.5 rounded text-[12px]">
                            {item.regnr}
                        </span>
                        {item.model && (
                            <span className="text-[11px] text-zinc-400 truncate">{item.model}</span>
                        )}
                    </div>
                    <p className="text-[12.5px] text-zinc-600 dark:text-zinc-300 mb-1.5">
                        Oljebyte utfört för <strong className="text-zinc-900 dark:text-white font-semibold">{timeText}</strong>.
                    </p>
                    <p className="text-[12px] leading-snug">
                        <span className="text-zinc-500 dark:text-zinc-400">Rekommenderas: </span>
                        <span className="text-orange-600 dark:text-orange-400 font-bold">{mainService}</span>
                        {addOns.length > 0 && (
                            <span className="text-zinc-500 dark:text-zinc-400 ml-1">({addOns.join(', ')})</span>
                        )}
                        {mileageText && (
                            <span className="text-amber-600 dark:text-amber-400 font-semibold ml-1">{mileageText}</span>
                        )}
                    </p>
                </div>

                <div className="shrink-0 md:w-64 bg-zinc-50 dark:bg-[#0f1522] rounded-lg p-3 border border-zinc-100 dark:border-white/5 flex flex-col justify-between gap-1.5">
                    <div className="flex items-center justify-between text-[10px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                        <span className="flex items-center gap-1.5">
                            <SafeIcon name="calendar" size={12} /> {exactDate}
                        </span>
                        <span className="text-zinc-400 group-hover:text-orange-500 transition-colors flex items-center gap-0.5">
                            Kvitto <SafeIcon name="chevron-right" size={11} />
                        </span>
                    </div>
                    {commentText ? (
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 italic leading-snug line-clamp-2">
                            "{commentText}"
                        </div>
                    ) : (
                        <div className="text-[11px] text-zinc-400/70 italic">Ingen kommentar sparad</div>
                    )}
                </div>
            </div>
        );
    };

    const renderOldDropdown = () => {
        if (feedData.OLD_OVERDUE.length === 0) return null;
        return (
            <div className="bg-white dark:bg-[#182032] border border-zinc-200 dark:border-white/10 rounded-2xl overflow-hidden shadow-sm">
                <button
                    type="button"
                    onClick={() => setOldOpen(o => !o)}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-zinc-50 dark:hover:bg-white/[0.03] transition-colors"
                >
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-zinc-100 dark:bg-white/5 text-zinc-500 dark:text-zinc-400 flex items-center justify-center shrink-0">
                            <SafeIcon name="archive" size={15} />
                        </div>
                        <div className="min-w-0">
                            <div className="text-[13px] font-semibold text-zinc-900 dark:text-white">Äldre försenade</div>
                            <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Väntar på uppdatering eller ny bokning</div>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-100 dark:bg-white/10 text-zinc-600 dark:text-zinc-300">
                            {feedData.OLD_OVERDUE.length}
                        </span>
                        <SafeIcon
                            name="chevron-down"
                            size={16}
                            className={`text-zinc-400 transition-transform duration-200 ${oldOpen ? 'rotate-180 text-orange-500' : ''}`}
                        />
                    </div>
                </button>

                {oldOpen && (
                    <div className="px-4 py-3.5 bg-zinc-50/70 dark:bg-black/20 border-t border-zinc-100 dark:border-white/5 flex flex-wrap gap-2 animate-in fade-in duration-150">
                        {feedData.OLD_OVERDUE.map((item, i) => (
                            <button
                                key={item.id + i}
                                type="button"
                                onClick={() => openProfile(item.regnr, item.referenceJob.id)}
                                title={`${item.customer} - ${item.monthsSinceJob} mån sedan`}
                                className="bg-white dark:bg-[#182032] border border-zinc-200 dark:border-white/10 px-3 py-1.5 rounded-lg shadow-2xs flex items-center gap-2 hover:border-orange-500 transition-colors group"
                            >
                                <span className="font-mono text-[11px] font-black tracking-wider text-zinc-800 dark:text-zinc-200 group-hover:text-orange-500">
                                    {item.regnr}
                                </span>
                                <span className="text-[10px] font-medium text-zinc-400">
                                    {item.monthsSinceJob} mån
                                </span>
                            </button>
                        ))}
                    </div>
                )}
            </div>
        );
    };

    const renderBucketList = (bucketId) => {
        const items = feedData[bucketId] || [];
        if (isLoading) {
            return (
                <div className="py-12 text-center text-zinc-400 font-bold uppercase tracking-widest text-[11px] animate-pulse">
                    Hämtar historik för 24 månader...
                </div>
            );
        }
        if (items.length === 0) {
            return (
                <div className="bg-white dark:bg-[#182032] border border-zinc-200 dark:border-white/10 rounded-2xl p-8 text-center text-zinc-400 text-[12px]">
                    Inga bilar i denna period.
                </div>
            );
        }
        return <div className="flex flex-col gap-3">{items.map((item, i) => renderJobCard(item, i))}</div>;
    };

    const currentBucketMeta = buckets.find(b => b.id === activeBucket) || buckets[0];

    return (
        <div className="relative w-full max-w-[1150px] ml-0 animate-in fade-in slide-in-from-left-4 duration-500 pb-20 lg:pb-12 text-zinc-900 dark:text-white">
            {/* Header */}
            <div className="flex items-center gap-3 md:gap-4 mb-6 px-4 pt-4 lg:px-0 lg:pt-0">
                <div className="relative shrink-0">
                    <div className="absolute inset-0 bg-orange-500/30 blur-lg rounded-full" />
                    <div className="relative w-10 h-10 md:w-11 md:h-11 rounded-xl flex items-center justify-center text-white shadow-md bg-gradient-to-br from-orange-400 to-orange-600">
                        <SafeIcon name="inbox" size={20} />
                    </div>
                </div>
                <div>
                    <h1 className="text-xl md:text-2xl font-black text-zinc-900 dark:text-white uppercase tracking-tight leading-none">
                        SERVICE<span className="text-zinc-400 dark:text-zinc-500 font-light">FLÖDE</span>
                    </h1>
                    <p className="text-[10px] font-bold text-orange-500 dark:text-orange-400 uppercase tracking-widest mt-1 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse"></span>
                        {totalLeads} {totalLeads === 1 ? 'bil' : 'bilar'} i bevakning
                    </p>
                </div>
            </div>

            {/* MOBIL (< md): Moderna expanderbara dropdown-sektioner */}
            <div className="md:hidden px-4 space-y-2.5">
                {buckets.map(sec => {
                    const isOpen = mobileOpenBucket === sec.id;
                    const count = (feedData[sec.id] || []).length;
                    return (
                        <div key={sec.id} className="rounded-2xl overflow-hidden border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#182032] shadow-sm">
                            <button
                                type="button"
                                onClick={() => setMobileOpenBucket(isOpen ? null : sec.id)}
                                className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left active:bg-zinc-50 dark:active:bg-white/5 transition-colors"
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${isOpen ? 'bg-orange-500 text-white' : 'bg-zinc-100 dark:bg-white/5 text-zinc-500 dark:text-zinc-400'}`}>
                                        <SafeIcon name={sec.icon} size={17} />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-[13px] font-bold text-zinc-900 dark:text-white truncate">{sec.label}</div>
                                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400">{count} {count === 1 ? 'bil' : 'bilar'}</div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${sec.badgeTone}`}>{count}</span>
                                    <SafeIcon
                                        name="chevron-down"
                                        size={17}
                                        className={`text-zinc-400 transition-transform duration-200 ${isOpen ? 'rotate-180 text-orange-500' : ''}`}
                                    />
                                </div>
                            </button>
                            {isOpen && (
                                <div className="p-2.5 bg-zinc-50/70 dark:bg-black/20 border-t border-zinc-100 dark:border-white/5">
                                    {renderBucketList(sec.id)}
                                </div>
                            )}
                        </div>
                    );
                })}

                {renderOldDropdown()}
            </div>

            {/* TABLET & DATOR (md+): Tvåkolumns-layout med sidomeny + detaljvy */}
            <div className="hidden md:grid md:grid-cols-[240px_1fr] lg:grid-cols-[260px_1fr] gap-6 px-4 lg:px-0 items-start">
                <nav className="sticky top-4 bg-white dark:bg-[#182032] border border-zinc-200 dark:border-white/10 rounded-2xl p-2 space-y-1 shadow-sm">
                    {buckets.map(sec => {
                        const active = activeBucket === sec.id;
                        const count = (feedData[sec.id] || []).length;
                        return (
                            <button
                                key={sec.id}
                                type="button"
                                onClick={() => setActiveBucket(sec.id)}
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
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${sec.badgeTone}`}>
                                    {count}
                                </span>
                            </button>
                        );
                    })}
                </nav>

                <div className="space-y-3 min-w-0">
                    <div className="px-1 flex items-center justify-between">
                        <div>
                            <h2 className="text-[15px] font-bold text-zinc-900 dark:text-white">{currentBucketMeta.label}</h2>
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                {(feedData[activeBucket] || []).length} {((feedData[activeBucket] || []).length === 1) ? 'bil' : 'bilar'} {currentBucketMeta.subtitle}
                            </p>
                        </div>
                    </div>
                    {renderBucketList(activeBucket)}
                </div>
            </div>
        </div>
    );
});
