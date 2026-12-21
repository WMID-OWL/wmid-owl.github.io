// OWL schedule keys are sortable within a month. The last digit is a show slot,
// not a calendar day. Old ISO records are read without changing their IDs.
(function (root) {
    const pattern = /^(\d{4}-(?:0[1-9]|1[0-2]))-(week-[1-4])(?:-([0-6]))?$/;
    function key(value) {
        if (!value) return "";
        if (typeof value === "string") return value;
        const week = value.periodId + "-" + value.stage;
        if (!pattern.test(week)) return value.date || "";
        const slot = {ascension:1, revolt:2}[String(value.brand).toLowerCase()] || 5;
        return week + "-" + slot;
    }
    function fields(value) {
        const m = pattern.exec(key(value));
        return m ? {periodId:m[1], stage:m[2]} : {};
    }
    function week(value) {
        const m = pattern.exec(key(value));
        return m ? m[1] + "-" + m[2] : "";
    }
    function label(value) {
        const m = pattern.exec(key(value));
        if (!m) return "";
        return new Date(m[1] + "-01T00:00:00Z").toLocaleString("en-US",
            {month:"long", year:"numeric", timeZone:"UTC"}) + " • Week " + m[2].slice(-1);
    }
    // In-memory compatibility for arithmetic in legacy stats. Never saved as an air date.
    function clock(value) {
        const raw = key(value);
        const m = pattern.exec(raw);
        if (!m) return new Date(/^\d{4}-\d\d-\d\d$/.test(raw) ? raw + "T00:00:00Z" : raw);
        const [year,month] = m[1].split("-").map(Number);
        return new Date(Date.UTC(year,month-1,(Number(m[2].slice(-1))-1)*7+1+Number(m[3]||0)));
    }
    function active(events) {
        const list = [...(events||[])].filter(e=>key(e)).sort((a,b)=>clock(a)-clock(b));
        return list.find(e=>/^(upcoming|scheduled|in progress|in-progress)$/i.test(e.status)) || list.at(-1);
    }
    // Count elapsed OWL weeks, independent of the viewer's machine clock.
    function elapsed(reign, matches) {
        const number = value => {
            const d = clock(value);
            return (12*d.getUTCFullYear()+d.getUTCMonth())*4 + Math.min(3, Math.floor((d.getUTCDate()-1)/7));
        };
        const start = number(reign.wonDate);
        const last = reign.lostDate ? number(reign.lostDate)
            : matches.reduce((v,m)=>Math.max(v,number(key(m))||0),start);
        return Number.isFinite(last-start) ? Math.max(0,last-start) : "—";
    }
    function tournamentStatus(t) {
        const boards = t.brackets || [];
        const finals = boards.map(b => b.bracketSetup?.rounds?.at(-1)?.matches || []);
        if (boards.length && finals.every(rows=>rows.length===1 && rows[0].winnerId)) return "Completed";
        const live = boards.some(b=>b.bracketSetup?.rounds?.some(r=>r.matches?.some(m=>m.winnerId && !m.isBye)));
        return live && /^upcoming$/i.test(t.status) ? "Active" : t.status;
    }
    root.OwlCalendar = {elapsed,tournamentStatus,key, fields, week, label, clock, active};
})(globalThis);

// Page-scoped only. Callers get independent response bodies, including concurrent reads.
const owlRead = (() => {
    const requests=new Map();
    return async (path,options) => {
        if (!requests.has(path)) requests.set(path,fetch(path,options).catch(error=>{
            requests.delete(path);throw error;
        }));
        const response=await requests.get(path);
        if (!response.ok) requests.delete(path);
        return response.clone();
    };
})();
async function owlPreviews(){
    try {return await (await owlRead("assets/previews/index.json")).json()} catch {return {}}
}
