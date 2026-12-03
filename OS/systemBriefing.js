// systemBriefing.js - Lokala briefings & systemnotiser till chatten (notes)

window.runSystemBriefings = async ({ db, allJobs = [], allLagerItems = [], wasteOilVolume = 0 }) => {
    if (!db || !allJobs.length) return;

    // STÄDNING: Rensa gamla systemnotiser (> 48h) och inaktuella oljevarningar
    try {
        const cutoffMs = Date.now() - (48 * 60 * 60 * 1000);
        const sysSnap = await db.collection('notes').where('isSystem', '==', true).get();
        const deletions = [];

        sysSnap.forEach(doc => {
            const d = doc.data();
            const ts = d.timestamp ? new Date(d.timestamp).getTime() : 0;
            const isOld = ts > 0 && ts < cutoffMs;
            const isResolvedOil = doc.id.startsWith('sys_oil_') && wasteOilVolume < 22;

            if (isOld || isResolvedOil) {
                deletions.push(doc.ref.delete());
                localStorage.removeItem(`sys_sent_${doc.id}`);
            }
        });

        if (deletions.length > 0) await Promise.allSettled(deletions);
    } catch (cleanErr) {
        console.warn('SystemBriefing cleanup error:', cleanErr);
    }

    const now = new Date();
    const hour = now.getHours();
    const dayOfWeek = now.getDay(); // 1 = Måndag
    const toLocalDate = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split('T')[0];

    const today = toLocalDate(now);
    const tomorrowDate = new Date(now);
    tomorrowDate.setDate(now.getDate() + 1);
    const tomorrow = toLocalDate(tomorrowDate);

    // Skriver meddelande max 1 gång per unikt docId (både lokalt och i Firestore)
    const sendOnce = async (docId, text) => {
        const cacheKey = `sys_sent_${docId}`;
        if (localStorage.getItem(cacheKey)) return;

        try {
            const ref = db.collection('notes').doc(docId);
            const snap = await ref.get();
            if (snap.exists) {
                localStorage.setItem(cacheKey, '1');
                return;
            }
            await ref.set({
                text,
                sender: 'AutoGrid_System',
                type: 'text',
                isSystem: true,
                timestamp: new Date().toISOString()
            });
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
        return `• ${time ? `${time} — ` : ''}**${j.regnr || 'Saknar regnr'}** (${j.kundnamn || 'Okänd'})${j.paket ? ` • ${j.paket}` : ''}`;
    };

    // 1. MORGONBRIEFING (efter kl. 06:00)
    if (hour >= 6) {
        const todaysBooked = allJobs
            .filter(j => String(j.status || '').toUpperCase() === 'BOKAD' && String(j.datum || '').startsWith(today))
            .sort((a, b) => String(a.datum).localeCompare(String(b.datum)));

        const lines = [`**God morgon!**`];
        if (todaysBooked.length > 0) {
            lines.push(`Du har **${todaysBooked.length} ${todaysBooked.length === 1 ? 'bil' : 'bilar'}** bokade idag:`);
            todaysBooked.forEach(j => lines.push(formatJobLine(j)));
        } else {
            lines.push(`Inga bilar bokade idag.`);
        }

        if (wasteOilVolume >= 22) {
            lines.push(`\n⚠️ Spilloljeuppsamlaren ligger på **${wasteOilVolume.toFixed(1)} / 30 L**.`);
        }

        await sendOnce(`sys_morning_${today}`, lines.join('\n'));
    }

    // 2. KVÄLLSSUMMERING (efter kl. 17:00)
    if (hour >= 17) {
        const doneToday = allJobs.filter(j => String(j.status || '').toUpperCase() === 'KLAR' && String(j.datum || '').startsWith(today));
        const forgottenToday = allJobs.filter(j => String(j.status || '').toUpperCase() === 'BOKAD' && String(j.datum || '').startsWith(today));
        const tomorrowBooked = allJobs
            .filter(j => String(j.status || '').toUpperCase() === 'BOKAD' && String(j.datum || '').startsWith(tomorrow))
            .sort((a, b) => String(a.datum).localeCompare(String(b.datum)));
        const toInvoice = allJobs.filter(j => String(j.status || '').toUpperCase() === 'FAKTURERAS');
        const invoiceSum = toInvoice.reduce((s, j) => s + parsePrice(j.pris), 0);

        const lines = [`**God kväll! Dagens summering:**`];
        lines.push(`• Klarmarkerade idag: **${doneToday.length} st**`);
        if (forgottenToday.length > 0) {
            lines.push(`• Fortfarande BOKAD idag: **${forgottenToday.length} st** (${forgottenToday.map(j => j.regnr).join(', ')})`);
        }
        if (toInvoice.length > 0) {
            lines.push(`• Att fakturera: **${toInvoice.length} st** (${invoiceSum.toLocaleString('sv-SE')} kr)`);
        }
        if (tomorrowBooked.length > 0) {
            lines.push(`\n**Imorgon (${tomorrowBooked.length} bokade):**`);
            tomorrowBooked.forEach(j => lines.push(formatJobLine(j)));
        } else {
            lines.push(`\nInga bilar bokade imorgon ännu.`);
        }

        await sendOnce(`sys_evening_${today}`, lines.join('\n'));
    }

    // 3. MÅNDAGSKOLL: Oplanerade & gamla offerter (efter kl. 07:00)
    if (dayOfWeek === 1 && hour >= 7) {
        const unplanned = allJobs.filter(j => !j.datum && String(j.status || '').toUpperCase() !== 'KLAR');
        const sevenDaysAgo = new Date(now);
        sevenDaysAgo.setDate(now.getDate() - 7);
        const oldQuotes = allJobs.filter(j => {
            if (String(j.status || '').toUpperCase() !== 'OFFERERAD') return false;
            const d = new Date(j.updatedAt || j.datum || 0);
            return d < sevenDaysAgo;
        });

        if (unplanned.length > 0 || oldQuotes.length > 0) {
            const lines = [`**Veckokoll (Måndag):**`];
            if (unplanned.length > 0) lines.push(`• Oplanerade jobb utan datum: **${unplanned.length} st**`);
            if (oldQuotes.length > 0) lines.push(`• Offerter äldre än 7 dagar: **${oldQuotes.length} st**`);
            await sendOnce(`sys_monday_${today}`, lines.join('\n'));
        }
    }

    // 4. LAGERVARNING (Artiklar med 0 st i saldo)
    if (allLagerItems.length > 0) {
        const outOfStock = allLagerItems.filter(item => {
            const qty = parseFloat(item.saldo ?? item.antal ?? 1);
            return !Number.isNaN(qty) && qty <= 0;
        });
        if (outOfStock.length > 0) {
            const names = outOfStock.slice(0, 6).map(i => `• ${i.namn || i.artikel || i.id}`).join('\n');
            await sendOnce(
                `sys_stock_${today}`,
                `**Lagervarning (${outOfStock.length} slut i lager):**\n${names}${outOfStock.length > 6 ? `\n...och ${outOfStock.length - 6} till.` : ''}`
            );
        }
    }

    // 5. SPILLOLJA (22 L / 27 L)
    if (wasteOilVolume >= 27) {
        await sendOnce(`sys_oil_27_${today}`, `**Spillolja kritisk:** Uppsamlaren är nu på **${wasteOilVolume.toFixed(1)} / 30 L** — dags att tömma.`);
    } else if (wasteOilVolume >= 22) {
        await sendOnce(`sys_oil_22_${today}`, `**Spillolja varning:** Uppsamlaren har passerat **${wasteOilVolume.toFixed(1)} / 30 L**.`);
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
