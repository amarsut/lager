// systemBriefing.js - Lokala briefings & systemnotiser till chatten (notes)

window.DEFAULT_NOTIF_SETTINGS = {
    enabled: true,
    pausedUntil: null,
    quietHours: false,
    quietMode: 'all', // 'all' | 'split'
    quietStart: 21,
    quietEnd: 7,
    weekdayQuietStart: 21,
    weekdayQuietEnd: 7,
    weekendQuietStart: 22,
    weekendQuietEnd: 8,
    schedule: {
        morningHour: 6,
        tomorrowHour: 17,
        forgottenHour: 20
    },
    types: {
        morning: true,
        upcoming: true,
        forgotten: true,
        tomorrow: true,
        invoice: true,
        oil: true,
        oilShortage: true,
        return: true,
        missingData: true,
        monthly: true,
        tasks: true
    }
};

window.getNotificationSettings = () => {
    try {
        const saved = JSON.parse(localStorage.getItem('autogrid_notif_settings') || '{}');
        return {
            ...window.DEFAULT_NOTIF_SETTINGS,
            ...saved,
            schedule: { ...window.DEFAULT_NOTIF_SETTINGS.schedule, ...(saved.schedule || {}) },
            types: { ...window.DEFAULT_NOTIF_SETTINGS.types, ...(saved.types || {}) }
        };
    } catch {
        return window.DEFAULT_NOTIF_SETTINGS;
    }
};

window.isQuietTimeNow = (cfg, dateObj = new Date()) => {
    if (!cfg || !cfg.quietHours) return false;
    const h = dateObj.getHours();
    const day = dateObj.getDay();
    const isWeekend = day === 0 || day === 6;

    let start = cfg.quietStart ?? 21;
    let end = cfg.quietEnd ?? 7;

    if (cfg.quietMode === 'split') {
        start = isWeekend ? (cfg.weekendQuietStart ?? 22) : (cfg.weekdayQuietStart ?? 21);
        end = isWeekend ? (cfg.weekendQuietEnd ?? 8) : (cfg.weekdayQuietEnd ?? 7);
    }

    if (start === end) return false;
    return start > end ? (h >= start || h < end) : (h >= start && h < end);
};

window.runSystemBriefings = async ({
    db,
    allJobs = [],
    allLagerItems = [],
    wasteOilVolume = 0,
    projectedWasteOil = 0,
    upcomingBookedOil = 0
}) => {
    if (!db || !allJobs.length) return;

    const cfg = window.getNotificationSettings();
    if (!cfg.enabled) return;
    if (cfg.pausedUntil && Date.now() < cfg.pausedUntil) return;
    if (window.isQuietTimeNow(cfg, new Date())) return;

    const now = new Date();
    const hour = now.getHours();
    const dayOfWeek = now.getDay(); // 0 = Sön, 1 = Mån, 5 = Fre
    const dayOfMonth = now.getDate();
    const toLocalDate = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split('T')[0];
    const normalizeJobDate = (val) => {
        if (!val) return '';
        const str = String(val).trim();
        if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
        const parsed = new Date(str);
        return Number.isNaN(parsed.getTime()) ? '' : toLocalDate(parsed);
    };

    const today = toLocalDate(now);
    const tomorrowDate = new Date(now);
    tomorrowDate.setDate(now.getDate() + 1);
    const tomorrow = toLocalDate(tomorrowDate);

    // STÄDNING: Kör max en gång per timme för att spara läsningar
    const lastCleanup = Number(localStorage.getItem('sys_last_cleanup_ms') || 0);
    if (Date.now() - lastCleanup > 60 * 60 * 1000) {
        localStorage.setItem('sys_last_cleanup_ms', String(Date.now()));
        try {
            const cutoffMs = Date.now() - (48 * 60 * 60 * 1000);
            const sysSnap = await db.collection('notes').where('isSystem', '==', true).get();
            const deletions = [];

            sysSnap.forEach(doc => {
                const d = doc.data();
                const ts = d.timestamp ? new Date(d.timestamp).getTime() : 0;
                const isOld = ts > 0 && ts < cutoffMs;
                const isResolvedOil = doc.id.startsWith('sys_oil_') && wasteOilVolume < 22 && projectedWasteOil <= 30;

                if (isOld || isResolvedOil) {
                    deletions.push(doc.ref.delete());
                    localStorage.removeItem(`sys_sent_${doc.id}`);
                }
            });

            if (deletions.length > 0) await Promise.allSettled(deletions);
        } catch (cleanErr) {
            console.warn('SystemBriefing cleanup error:', cleanErr);
        }
    }

    const sendOnce = async (docId, text) => {
        const cacheKey = `sys_sent_${docId}`;
        if (localStorage.getItem(cacheKey)) return;

        try {
            const ref = db.collection('notes').doc(docId);
            await ref.set({
                text,
                sender: 'AutoGrid_System',
                type: 'text',
                isSystem: true,
                timestamp: new Date().toISOString()
            }, { merge: true });
            localStorage.setItem(cacheKey, '1');
        } catch (err) {
            console.warn('SystemBriefing error:', err);
        }
    };

    const parsePrice = (val) => {
        const n = parseFloat(String(val || '0').replace(/[^0-9.,]/g, '').replace(',', '.'));
        return Number.isNaN(n) ? 0 : n;
    };

    const formatJobLine = (j) => {
        const time = j.datum && j.datum.includes('T') ? j.datum.split('T')[1].slice(0, 5) : '';
        const reg = (j.regnr || 'Saknar regnr').toUpperCase();
        return `• ${time ? `${time} — ` : ''}**${reg}**${j.paket ? ` (${j.paket})` : ''}`;
    };

    // 1. MORGONBRIEFING (efter valt klockslag)
    if (cfg.types.morning && hour >= (cfg.schedule?.morningHour ?? 6)) {
        const todaysBooked = allJobs
            .filter(j => String(j.status || '').toUpperCase() === 'BOKAD' && normalizeJobDate(j.datum) === today)
            .sort((a, b) => String(a.datum).localeCompare(String(b.datum)));

        if (todaysBooked.length > 0) {
            const lines = [
                `**Morgonbriefing**`,
                `${todaysBooked.length} ${todaysBooked.length === 1 ? 'bil' : 'bilar'} bokade idag:`
            ];
            todaysBooked.forEach(j => lines.push(formatJobLine(j)));
            await sendOnce(`sys_morning_${today}`, lines.join('\n'));
        }
    }

    // 2. PÅMINNELSE 90 MIN FÖRE NÄSTA BOKADE BIL (fungerar även över midnatt)
    if (cfg.types.upcoming) {
        const upcomingTimedJobs = allJobs.filter(
            j => String(j.status || '').toUpperCase() === 'BOKAD' && /\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(String(j.datum || ''))
        );
        for (const j of upcomingTimedJobs) {
            const normalized = String(j.datum).trim().replace(' ', 'T');
            const jobTime = new Date(normalized).getTime();
            if (Number.isNaN(jobTime)) continue;
            const diffMin = Math.round((jobTime - now.getTime()) / 60000);
            if (diffMin > 0 && diffMin <= 90) {
                const [jobDate, timePart] = normalized.split('T');
                const timeStr = (timePart || '').slice(0, 5);
                const reg = (j.regnr || 'Okänt regnr').toUpperCase();
                const safeTime = timeStr.replace(':', '');
                await sendOnce(
                    `sys_upcoming_${j.id}_${jobDate}_${safeTime}`,
                    `**Nästa bil om ${diffMin} min**\n**${reg}** kl. ${timeStr}${j.paket ? ` — ${j.paket}` : ''}${j.kundnamn ? ` (${j.kundnamn})` : ''}`
                );
            }
        }
    }

    // 3. GLÖMDA JOBB IDAG (efter valt klockslag, endast om dagens datum har kvar BOKAD)
    if (cfg.types.forgotten && hour >= (cfg.schedule?.forgottenHour ?? 20)) {
        const forgottenToday = allJobs.filter(
            j => String(j.status || '').toUpperCase() === 'BOKAD' && normalizeJobDate(j.datum) === today
        );
        if (forgottenToday.length > 0) {
            const regs = forgottenToday.map(j => (j.regnr || 'Okänd').toUpperCase()).join(', ');
            await sendOnce(
                `sys_forgotten_${today}`,
                `**Kvar som BOKAD idag**\n${forgottenToday.length} jobb ej klarmarkerade: ${regs}`
            );
        }
    }

    // 4. MORGONDAGENS FÖRBEREDELSE (efter valt klockslag, endast om det finns bokade imorgon)
    if (cfg.types.tomorrow && hour >= (cfg.schedule?.tomorrowHour ?? 17)) {
        const tomorrowBooked = allJobs
            .filter(j => String(j.status || '').toUpperCase() === 'BOKAD' && normalizeJobDate(j.datum) === tomorrow)
            .sort((a, b) => String(a.datum).localeCompare(String(b.datum)));

        if (tomorrowBooked.length > 0) {
            const lines = [`**Imorgon (${tomorrowBooked.length} bokade)**`];
            tomorrowBooked.forEach(j => lines.push(formatJobLine(j)));
            await sendOnce(`sys_tomorrow_${today}`, lines.join('\n'));
        }
    }

    // 5. FREDAGSPÅMINNELSE FAKTURERING (Fredagar efter kl. 14:00)
    if (cfg.types.invoice && dayOfWeek === 5 && hour >= 14) {
        const toInvoice = allJobs.filter(j => String(j.status || '').toUpperCase() === 'FAKTURERAS');
        if (toInvoice.length > 0) {
            const sum = toInvoice.reduce((s, j) => s + parsePrice(j.kundpris), 0);
            await sendOnce(
                `sys_invoice_fri_${today}`,
                `**Att fakturera**\n${toInvoice.length} jobb väntar på fakturering (${sum.toLocaleString('sv-SE')} kr).`
            );
        }
    }

    // 6. SPILLOLJA (22 L / 27 L / Prognos > 30 L)
    if (cfg.types.oil) {
        if (wasteOilVolume >= 27) {
            await sendOnce(`sys_oil_27_${today}`, `**Spillolja kritisk**\nUppsamlaren är på ${wasteOilVolume.toFixed(1)} / 30 L — töm nu.`);
        } else if (projectedWasteOil > 30 && upcomingBookedOil > 0) {
            await sendOnce(`sys_oil_proj_${today}`, `**Spillolja prognos**\nNuvarande ${wasteOilVolume.toFixed(1)} L + bokade jobb (${upcomingBookedOil.toFixed(1)} L) passerar 30 L.`);
        } else if (wasteOilVolume >= 22) {
            await sendOnce(`sys_oil_22_${today}`, `**Spillolja snart full**\nUppsamlaren har nått ${wasteOilVolume.toFixed(1)} / 30 L.`);
        }
    }

    // 7. OLJEBRIST INFÖR BOKADE JOBB
    if (cfg.types.oilShortage && upcomingBookedOil > 0 && allLagerItems.length > 0) {
        const oilStock = allLagerItems
            .filter(i => `${i.namn || ''} ${i.artikel || ''} ${i.kategori || ''}`.toLowerCase().includes('olja'))
            .reduce((sum, i) => {
                const qty = parseFloat(String(i.saldo ?? i.antal ?? 0).replace(',', '.'));
                return sum + (Number.isNaN(qty) ? 0 : Math.max(0, qty));
            }, 0);

        if (oilStock > 0 && upcomingBookedOil > oilStock) {
            await sendOnce(
                `sys_oil_shortage_${today}`,
                `**Oljebrist i lager**\nBokade jobb kräver ${upcomingBookedOil.toFixed(1)} L men lagersaldot är ${oilStock.toFixed(1)} L.`
            );
        }
    }

    // 8. KUNDÅTERKOMST (11–12 månader sedan senaste KLAR-service, måndagar kl. 09:00+)
    if (cfg.types.return && dayOfWeek === 1 && hour >= 9) {
        const latestByReg = new Map();
        allJobs.forEach(j => {
            const reg = String(j.regnr || '').toUpperCase().replace(/\s+/g, '');
            if (!reg || !j.datum) return;
            const prev = latestByReg.get(reg);
            if (!prev || String(j.datum) > String(prev.datum)) latestByReg.set(reg, j);
        });

        const dueReturn = [];
        latestByReg.forEach((j, reg) => {
            if (String(j.status || '').toUpperCase() !== 'KLAR') return;
            const daysAgo = Math.floor((now.getTime() - new Date(j.datum).getTime()) / 86400000);
            if (daysAgo >= 335 && daysAgo <= 365) {
                dueReturn.push(`${reg}${j.kundnamn ? ` (${j.kundnamn})` : ''}`);
            }
        });

        if (dueReturn.length > 0) {
            await sendOnce(
                `sys_return_${today}`,
                `**Kundåterkomst (1 år)**\n${dueReturn.length} ${dueReturn.length === 1 ? 'bil' : 'bilar'} redo för årlig service: ${dueReturn.slice(0, 5).join(', ')}${dueReturn.length > 5 ? ` +${dueReturn.length - 5} till` : ''}.`
            );
        }
    }

    // 9. SAKNAD PRISUPPGIFT ELLER UTGIFT (KLAR / FAKTURERAS senaste 14 dagarna)
    const fourteenDaysAgo = Date.now() - (14 * 86400000);
    const missingData = allJobs.filter(j => {
        const st = String(j.status || '').toUpperCase();
        if (st !== 'KLAR' && st !== 'FAKTURERAS') return false;
        const ts = new Date(j.updatedAt || j.datum || 0).getTime();
        if (ts < fourteenDaysAgo) return false;
        const noPrice = parsePrice(j.kundpris) <= 0;
        const noExpenses = !Array.isArray(j.utgifter) || j.utgifter.length === 0;
        return noPrice || noExpenses;
    });

    if (cfg.types.missingData && missingData.length > 0 && hour >= 16) {
        const regs = missingData.slice(0, 5).map(j => (j.regnr || 'Okänd').toUpperCase()).join(', ');
        await sendOnce(
            `sys_missing_data_${today}`,
            `**Saknar pris eller utgift**\n${missingData.length} avslutade jobb saknar uppgifter: ${regs}${missingData.length > 5 ? ` +${missingData.length - 5} till` : ''}.`
        );
    }

    // 10. MÅNADSSUMMERING (den 1:a varje månad, efter kl. 08:00)
    if (cfg.types.monthly && dayOfMonth === 1 && hour >= 8) {
        const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const prevPrefix = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
        const monthName = prevDate.toLocaleDateString('sv-SE', { month: 'long' });
        const capMonth = monthName.charAt(0).toUpperCase() + monthName.slice(1);

        const prevDone = allJobs.filter(
            j => String(j.status || '').toUpperCase() === 'KLAR' && String(j.datum || '').startsWith(prevPrefix)
        );
        const revenue = prevDone.reduce((s, j) => s + parsePrice(j.kundpris), 0);

        await sendOnce(
            `sys_monthly_${prevPrefix}`,
            `**Månadssummering • ${capMonth}**\n${prevDone.length} slutförda jobb • ${revenue.toLocaleString('sv-SE')} kr i omsättning.`
        );
    }

    // 11. KVARVARANDE ANTECKNINGAR / UPPGIFTER (efter kl. 16:00)
    if (cfg.types.tasks && hour >= 9) {
        let rawTasks = Array.isArray(window.dashboardTasks) ? window.dashboardTasks : [];
        if (!rawTasks.length) {
            try {
                const snap = await db.collection('tasks').get();
                rawTasks = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            } catch (_) {
                rawTasks = [];
            }
        }

        const openTasks = rawTasks.filter(t => t && !t.done && !t.klar && !t.completed && !t.deleted);
        if (openTasks.length > 0) {
            const lines = openTasks.slice(0, 5).map(t => {
                const label = String(t.text || t.title || t.titel || t.note || 'Anteckning').trim();
                return `• ${label}`;
            });
            await sendOnce(
                `sys_tasks_${today}`,
                `**Kvarvarande anteckningar (${openTasks.length})**\n${lines.join('\n')}${openTasks.length > 5 ? `\n+${openTasks.length - 5} till` : ''}`
            );
        }
    }
};

window.sendTestBriefing = async () => {
    if (!window.db) return;
    await window.db.collection('notes').add({
        text: `**Test-briefing**\nSystemnotiser fungerar! Detta meddelande skickades till System-fliken.`,
        sender: 'AutoGrid_System',
        type: 'text',
        isSystem: true,
        timestamp: new Date().toISOString()
    });
};

window.sendSpecificTestBriefing = async (typeKey, ctx = {}) => {
    if (!window.db) return;
    const allJobs = ctx.allJobs || window.allJobs || [];
    const allLagerItems = ctx.allLagerItems || window.allLagerItems || [];
    const wasteOilVolume = Number(ctx.wasteOilVolume ?? window.wasteOilVolume ?? 0);
    const projectedWasteOil = Number(ctx.projectedWasteOil ?? window.projectedWasteOil ?? wasteOilVolume);
    const upcomingBookedOil = Number(ctx.upcomingBookedOil ?? window.upcomingBookedOil ?? 0);

    const now = new Date();
    const toLocalDate = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split('T')[0];
    const today = toLocalDate(now);
    const tomorrowDate = new Date(now);
    tomorrowDate.setDate(now.getDate() + 1);
    const tomorrow = toLocalDate(tomorrowDate);

    const parsePrice = (val) => {
        const n = parseFloat(String(val || '0').replace(/[^0-9.,]/g, '').replace(',', '.'));
        return Number.isNaN(n) ? 0 : n;
    };

    const formatJobLine = (j) => {
        const time = j.datum && j.datum.includes('T') ? j.datum.split('T')[1].slice(0, 5) : '';
        const reg = (j.regnr || 'Saknar regnr').toUpperCase();
        return `• ${time ? `${time} — ` : ''}**${reg}**${j.paket ? ` (${j.paket})` : ''}`;
    };

    let body = '';

    if (typeKey === 'morning') {
        const booked = allJobs
            .filter(j => String(j.status || '').toUpperCase() === 'BOKAD' && String(j.datum || '').startsWith(today))
            .sort((a, b) => String(a.datum).localeCompare(String(b.datum)));
        body = booked.length
            ? `**Morgonbriefing**\n${booked.length} ${booked.length === 1 ? 'bil' : 'bilar'} bokade idag:\n${booked.map(formatJobLine).join('\n')}`
            : `**Morgonbriefing**\nInga bilar bokade idag.`;
    } else if (typeKey === 'upcoming') {
        const nextJob = allJobs.find(j => String(j.status || '').toUpperCase() === 'BOKAD' && j.datum);
        body = nextJob
            ? `**Nästa bil om 45 min**\n**${(nextJob.regnr || 'ABC123').toUpperCase()}** kl. ${String(nextJob.datum).split('T')[1]?.slice(0, 5) || '09:00'}${nextJob.paket ? ` — ${nextJob.paket}` : ''}`
            : `**Nästa bil om 45 min**\n**ABC123** kl. 09:00 — Oljebyte`;
    } else if (typeKey === 'tomorrow') {
        const booked = allJobs
            .filter(j => String(j.status || '').toUpperCase() === 'BOKAD' && String(j.datum || '').startsWith(tomorrow))
            .sort((a, b) => String(a.datum).localeCompare(String(b.datum)));
        body = booked.length
            ? `**Imorgon (${booked.length} bokade)**\n${booked.map(formatJobLine).join('\n')}`
            : `**Imorgon (0 bokade)**\nInga bilar bokade imorgon ännu.`;
    } else if (typeKey === 'forgotten') {
        const forgotten = allJobs.filter(j => String(j.status || '').toUpperCase() === 'BOKAD' && String(j.datum || '').startsWith(today));
        const regs = forgotten.length ? forgotten.map(j => (j.regnr || 'Okänd').toUpperCase()).join(', ') : 'ABC123';
        body = `**Kvar som BOKAD idag**\n${forgotten.length || 1} jobb ej klarmarkerade: ${regs}`;
    } else if (typeKey === 'invoice') {
        const toInvoice = allJobs.filter(j => String(j.status || '').toUpperCase() === 'FAKTURERAS');
        const sum = toInvoice.reduce((s, j) => s + parsePrice(j.kundpris), 0);
        body = `**Att fakturera**\n${toInvoice.length} jobb väntar på fakturering (${sum.toLocaleString('sv-SE')} kr).`;
    } else if (typeKey === 'oil') {
        body = `**Spillolja status**\nUppsamlaren är på ${wasteOilVolume.toFixed(1)} / 30 L (prognos: ${projectedWasteOil.toFixed(1)} L).`;
    } else if (typeKey === 'oilShortage') {
        const oilStock = allLagerItems
            .filter(i => `${i.namn || ''} ${i.artikel || ''} ${i.kategori || ''}`.toLowerCase().includes('olja'))
            .reduce((sum, i) => sum + Math.max(0, parseFloat(String(i.saldo ?? i.antal ?? 0).replace(',', '.')) || 0), 0);
        body = `**Oljebrist i lager**\nBokade jobb kräver ${upcomingBookedOil.toFixed(1)} L men lagersaldot är ${oilStock.toFixed(1)} L.`;
    } else if (typeKey === 'return') {
        body = `**Kundåterkomst (1 år)**\n1 bil redo för årlig service: ABC123.`;
    } else if (typeKey === 'missingData') {
        body = `**Saknar pris eller utgift**\n1 avslutat jobb saknar uppgifter: ABC123.`;
    } else if (typeKey === 'monthly') {
        body = `**Månadssummering**\n0 slutförda jobb • 0 kr i omsättning.`;
    } else if (typeKey === 'tasks') {
        let rawTasks = Array.isArray(ctx.tasks) ? ctx.tasks : (Array.isArray(window.dashboardTasks) ? window.dashboardTasks : []);
        if (!rawTasks.length && window.db) {
            try {
                const snap = await window.db.collection('tasks').get();
                rawTasks = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            } catch (_) {
                rawTasks = [];
            }
        }
        const openTasks = rawTasks.filter(t => t && !t.done && !t.klar && !t.completed && !t.deleted);
        if (openTasks.length > 0) {
            const lines = openTasks.slice(0, 5).map(t => `• ${String(t.text || t.title || t.titel || t.note || 'Anteckning').trim()}`);
            body = `**Kvarvarande anteckningar (${openTasks.length})**\n${lines.join('\n')}${openTasks.length > 5 ? `\n+${openTasks.length - 5} till` : ''}`;
        } else {
            body = `**Kvarvarande anteckningar**\nInga oavklarade anteckningar just nu.`;
        }
    }

    await window.db.collection('notes').add({
        text: `[TEST]\n${body}`,
        sender: 'AutoGrid_System',
        type: 'text',
        isSystem: true,
        timestamp: new Date().toISOString()
    });
};
