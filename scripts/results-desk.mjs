// Free, offline editions. No fabricated engagement, conversations or outside reporting.
const ranked = matches => matches.filter(m => m.rating != null && Number.isFinite(+m.rating))
    .sort((a,b) => b.rating - a.rating);
const result = m => {
    const winner = m.winnerSide ?? m.winner;
    const outcome = typeof winner === "string" && winner && m.resultType !== "draw"
        ? winner + " wins" : (m.resultType || "Result recorded").replaceAll("-", " ");
    const detail = [m.finish?.method || m.finishMethod, m.matchTime].filter(Boolean);
    return [m.match, outcome, ...detail].filter(Boolean).join(" · ");
};
function dispatch(accounts, lines) {
    const news = accounts?.find(a => a.id === "wrestlingwire");
    const stats = accounts?.find(a => a.id === "owlstats");
    if (!news && !stats) throw Error("Enable OWL Stats or The Wrestling Wire to publish verified results.");
    const bodies = [...new Set(lines.filter(Boolean))];
    if (!bodies.length) throw Error("Results desk received no published facts.");
    return bodies.map((body,i) => {
        const account = (i === 0 ? news : stats) || news || stats;
        return {postId:"p"+String(i+1).padStart(2,"0"),accountId:account.id,accountName:account.accountName,
            handle:account.handle,wrestlerId:"",type:"news-report",body,replyTo:"",likes:0,reposts:0,replies:0};
    });
}
export function showPosts({event,matches,availableAccounts,segments}) {
    if (!/^\d{4}-(0[1-9]|1[012])-/.test(event.date) || !matches.length) throw Error("Missing show schedule or results.");
    const best = ranked(matches)[0];
    return dispatch(availableAccounts, [
        event.name+" • "+matches.length+" match"+(matches.length===1?"":"es")+
        (best ? ". Highest rating of the night — "+best.match+" ("+best.rating+"/100)." : "."),
        ...matches.map(m => "#"+m.order+"  "+result(m)+(m.titleConsequence ? " · "+m.titleConsequence : "")),
        ...segments.map(s=>s.summary).filter(Boolean)
    ]);
}
export function pulsePosts(pulse) {
    const lines = [];
    for(const [i,row] of (pulse.companyRankings||[]).slice(0,5).entries()){
        if(row.companyName) lines.push("#"+(row.rank || i+1)+"  "+row.companyName);
    }
    for (const side of [pulse.men,pulse.women]) {
        const winner = side?.champion;
        const name = typeof winner==="string" ? winner : winner?.name || winner?.wrestlerName;
        if (name) lines.push("Bragging Rights winner — "+name);
    }
    if (!lines.length) throw Error("No ranked companies or champions in the supplied report.");
    return dispatch(pulse.availableAccounts,[pulse.label+" • "+lines.join("  /  ")]);
}
function lead(event) {
    const m = ranked(event.matches)[0] || event.matches.at(-1);
    return event.name+" — "+result(m)+(m.rating != null ? " · "+m.rating+"/100." : ".");
}
export function weeklyCopy(p) {
    const best = p.combined.matchOfWeekCandidates?.[0];
    return {
        headline:best?.match || p.ascension.name+" and "+p.revolt.name,
        deck:p.label+" • "+p.combined.matchCount+" matches across Ascension and Revolt.",
        ascensionSummary:lead(p.ascension),revoltSummary:lead(p.revolt),
        matchOfWeekSummary:best ? result(best)+" · "+best.rating+"/100." : "",
        storyFallout:[p.ascension,p.revolt].flatMap(e=>(e.segments||[]).filter(s=>s.summary).map(s=>({title:e.name,body:s.summary}))),
        powerShifts:[p.ascension,p.revolt].flatMap(e=>e.matches.filter(m=>m.titleOutcome).map(m=>({title:m.match,body:m.titleOutcome}))),
        closingNote:"Full match results and championship decisions are in the show reports below."
    };
}
export function sundayCopy(p) {
    const events = p.weeklyCanon.events.filter(e=>e.matches?.length);
    const matches = ranked(events.flatMap(e=>e.matches));
    const best = matches[0];
    if (!best || events.length < 2) throw Error("Sunday requires both weekly shows and a rated match.");
    return {
        headline:best.match+" set the standard",
        deck:p.label+" • The week in review",
        argument:{title:"Who made the strongest case this week?",body:[
            "Start with the two weekly shows. Here is the highest-rated match from each card.",
            ...events.slice(0,4).map(lead),
            "Across the week, "+best.match+" earned "+best.rating+"/100. "+result(best)+"."
        ]},
        praise:matches.slice(1,4).map(m=>({title:m.match,body:result(m)+" · "+m.rating+"/100."})),
        closingWord:"A win goes in the record book. A performance like "+best.match+" gives the next card a mark to beat."
    };
}
export function issueCopy(c) {
    const {month,monthSummary:s,events,standouts:t}=c;
    const best=t.highestRatedMatches[0], top=t.strongestMonthlyRecords[0];
    if (!best || !top) throw Error("Monthly review needs completed, rated results.");
    const outside = c.landscapeWorld?.monthlyWorld?.events?.filter(e=>e.companyId!=="owl") || [];
    const current = [...outside].filter(e=>e.overallRating!=null).sort((a,b)=>b.overallRating-a.overallRating)[0];
    const title = best.match, deck = month.label+" • "+s.matchCount+" OWL matches across "+s.eventCount+" shows.";
    const rows=[
      ["cover-story","Cover story",title,deck,result(best)+".",best.eventName+" delivered the top mark of the month at "+best.rating+"/100."],
      ["month-review","Month review","From opening bell to closing bell",events.map(e=>e.name+" ("+e.matchCount+")").join(" • "),lead(events[0]),events.length>1?lead(events.at(-1)):"The whole month came down to one card."],
      ["power-shift","The Landscape","Around the wrestling world",outside.length+" other events appear in the monthly ledger.",current ? current.eventName+" posted a rating of "+current.overallRating+"." : "There are no outside ratings to compare yet.",current?.matches?.[0]?.resultText || "Only recorded events count in this comparison."],
      ["match-month","Match of the month",title,result(best),best.matchTime ? "Time on the clock — "+best.matchTime+"." : best.eventName,t.highestRatedMatches[1] ? "Next in the ratings — "+t.highestRatedMatches[1].match+" ("+t.highestRatedMatches[1].rating+"/100)." : "No second rated match was recorded."],
      ["performers-month","Performers","The winning records",top.name+" finished "+top.monthRecord.text+".",top.name+" has a year-to-date record of "+top.ytdRecord.text+".",t.strongestMonthlyRecords.slice(1,6).map(r=>r.name+" "+r.monthRecord.text).join(" • ") || "No other record qualified."],
      ["title-picture","Championships","The title picture",s.titleChangeCount+" OWL title changes recorded.",events.flatMap(e=>e.matches).filter(m=>m.championship).map(result).join(" / ") || "The official cards list no championship matches.", "The championship ledger is the record of each reign and defense."],
      ["rumors-whispers","Innanet","The conversation",s.innanetPostCount+" posts entered the monthly archive.",s.segmentCount+" segments appear on the official shows.",c.segments[0]?.summary || "No unconfirmed story has been added to the results."],
      ["editorial","Closing bell","The next test","Which will last longer, the record or the performance?",top.name+" has the results. "+title+" has the rating.","The next month starts with "+best.rating+"/100 as the mark to beat."]
    ];
    return {coverTitle:title,coverDeck:deck,sections:rows.map(([sectionId,kicker,title,...body])=>({sectionId,kicker,title,body}))};
}
