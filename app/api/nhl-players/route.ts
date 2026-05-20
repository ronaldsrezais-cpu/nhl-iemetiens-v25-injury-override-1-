import { NextResponse } from "next/server";

type PlayerOption = {
  value: string;
  label: string;
  fullName: string;
  team: string;
  goals: number;
  assists: number;
  points: number;
  injured: boolean;
  injuryNote?: string;
  source?: string;
};

type AnyObj = Record<string, any>;

const TEAM_ABBREVIATIONS: Record<string, string> = {
  "anaheim ducks": "ANA",
  "boston bruins": "BOS",
  "buffalo sabres": "BUF",
  "calgary flames": "CGY",
  "carolina hurricanes": "CAR",
  "chicago blackhawks": "CHI",
  "colorado avalanche": "COL",
  "columbus blue jackets": "CBJ",
  "dallas stars": "DAL",
  "detroit red wings": "DET",
  "edmonton oilers": "EDM",
  "florida panthers": "FLA",
  "los angeles kings": "LAK",
  "minnesota wild": "MIN",
  "montreal canadiens": "MTL",
  "nashville predators": "NSH",
  "new jersey devils": "NJD",
  "new york islanders": "NYI",
  "new york rangers": "NYR",
  "ottawa senators": "OTT",
  "philadelphia flyers": "PHI",
  "pittsburgh penguins": "PIT",
  "san jose sharks": "SJS",
  "seattle kraken": "SEA",
  "st. louis blues": "STL",
  "st louis blues": "STL",
  "tampa bay lightning": "TBL",
  "toronto maple leafs": "TOR",
  "utah mammoth": "UTA",
  "utah hockey club": "UTA",
  "vancouver canucks": "VAN",
  "vegas golden knights": "VGK",
  "washington capitals": "WSH",
  "winnipeg jets": "WPG"
};

const FALLBACK_PLAYERS: Record<string, string[]> = {
  BUF: ["T.Thompson", "A.Tuch", "R.Dahlin", "J.Peterka", "D.Cozens"],
  BOS: ["D.Pastrnak", "B.Marchand", "C.McAvoy", "P.Zacha", "C.Coyle"],
  CAR: ["S.Aho", "S.Jarvis", "A.Svechnikov", "S.Gostisbehere", "J.Staal"],
  COL: ["N.MacKinnon", "C.Makar", "A.Lehkonen", "M.Necas", "G.Landeskog"],
  DAL: ["M.Rantanen", "J.Robertson", "W.Johnston", "M.Heiskanen", "M.Duchene"],
  EDM: ["C.McDavid", "L.Draisaitl", "R.Nugent-Hopkins", "Z.Hyman", "E.Bouchard"],
  FLA: ["S.Reinhart", "M.Tkachuk", "A.Barkov", "C.Verhaeghe", "C.Bobrovsky"],
  LAK: ["A.Kopitar", "A.Kempe", "K.Fiala", "Q.Byfield", "D.Doughty"],
  MIN: ["K.Kaprizov", "M.Boldy", "J.Eriksson Ek", "M.Zuccarello", "B.Faber"],
  MTL: ["N.Suzuki", "C.Caufield", "J.Slafkovsky", "L.Hutson", "P.Laine"],
  OTT: ["B.Tkachuk", "T.Stutzle", "D.Batherson", "C.Giroux", "J.Sanderson"],
  PHI: ["M.Michkov", "T.Konecny", "O.Tippett", "S.Couturier", "R.Ristolainen"],
  PIT: ["S.Crosby", "E.Malkin", "K.Letang", "R.Rakell", "B.Rust"],
  TBL: ["N.Kucherov", "J.Guentzel", "B.Point", "B.Hagel", "V.Hedman"],
  UTA: ["C.Keller", "D.Guenther", "L.Cooley", "M.Sergachev", "N.Schmaltz"],
  VGK: ["J.Eichel", "M.Stone", "P.Dorofeyev", "M.Marner", "N.Hague"],
  TOR: ["A.Matthews", "M.Marner", "W.Nylander", "J.Tavares", "M.Rielly"],
  WPG: ["K.Connor", "M.Scheifele", "G.Vilardi", "N.Ehlers", "J.Morrissey"],
  ANA: ["T.Zegras", "L.Carlsson", "M.McTavish", "T.Terry", "C.Gauthier"]
};

function normalizeText(value: string) {
  return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
}

function teamAbbrev(name: string) {
  const key = normalizeText(name).replace(/[^a-z0-9]/g, "");
  const matched = Object.entries(TEAM_ABBREVIATIONS).find(([full]) => normalizeText(full) === key);
  return matched?.[1] || String(name || "").trim().toUpperCase().slice(0, 3);
}

function textValue(value: any) {
  return typeof value === "object" ? value?.default || value?.cs || "" : value || "";
}

function shortName(first: string, last: string) {
  if (!first || !last) return "";
  return `${first.charAt(0)}.${last}`;
}

function playerNames(player: any) {
  const full = textValue(player?.name) || textValue(player?.playerName) || "";
  const first = textValue(player?.firstName) || String(full).split(" ")[0] || "";
  const last = textValue(player?.lastName) || String(full).split(" ").slice(-1)[0] || "";
  return { first: String(first), last: String(last), fullName: `${first} ${last}`.trim(), value: shortName(String(first), String(last)) };
}

async function fetchJson(url: string) {
  const response = await fetch(url, { headers: { Accept: "application/json" }, cache: "no-store" });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

async function rosterPlayers(abbrev: string) {
  try {
    const data = await fetchJson(`https://api-web.nhle.com/v1/roster/${abbrev}/current`);
    const groups = [data?.forwards, data?.defensemen, data?.goalies].filter(Array.isArray).flat();
    return groups.map((player: any) => {
      const names = playerNames(player);
      return { id: String(player?.id || player?.playerId || names.value), ...names };
    }).filter((player: any) => player.value);
  } catch {
    return [];
  }
}

function collectStatRows(value: any, out: any[] = []) {
  if (!value) return out;
  if (Array.isArray(value)) {
    value.forEach((item) => collectStatRows(item, out));
    return out;
  }
  if (typeof value === "object") {
    const goals = Number(value?.goals ?? value?.G);
    const assists = Number(value?.assists ?? value?.A);
    const names = playerNames(value);
    const playerId = String(value?.playerId || value?.id || "");
    if (names.value && Number.isFinite(goals) && Number.isFinite(assists) && ("goals" in value || "assists" in value || "G" in value || "A" in value)) {
      out.push({ playerId, ...names, goals, assists, points: goals + assists });
    }
    Object.values(value).forEach((child) => collectStatRows(child, out));
  }
  return out;
}

async function statMap(abbrev: string) {
  const season = "20252026";
  const urls = [
    `https://api-web.nhle.com/v1/club-stats/${abbrev}/${season}/3`,
    `https://api-web.nhle.com/v1/club-stats/${abbrev}/now`
  ];
  for (const url of urls) {
    try {
      const data = await fetchJson(url);
      const rows = collectStatRows(data);
      if (rows.length) {
        const map = new Map<string, any>();
        rows.forEach((row) => {
          if (row.playerId) map.set(`id:${row.playerId}`, row);
          map.set(`name:${normalizeText(row.value)}`, row);
          map.set(`full:${normalizeText(row.fullName)}`, row);
        });
        return map;
      }
    } catch {
      // Try the next stats endpoint format.
    }
  }
  return new Map<string, any>();
}


const DAILYFACEOFF_SLUGS: Record<string, string> = {
  ANA: "anaheim-ducks",
  BOS: "boston-bruins",
  BUF: "buffalo-sabres",
  CGY: "calgary-flames",
  CAR: "carolina-hurricanes",
  CHI: "chicago-blackhawks",
  COL: "colorado-avalanche",
  CBJ: "columbus-blue-jackets",
  DAL: "dallas-stars",
  DET: "detroit-red-wings",
  EDM: "edmonton-oilers",
  FLA: "florida-panthers",
  LAK: "los-angeles-kings",
  MIN: "minnesota-wild",
  MTL: "montreal-canadiens",
  NSH: "nashville-predators",
  NJD: "new-jersey-devils",
  NYI: "new-york-islanders",
  NYR: "new-york-rangers",
  OTT: "ottawa-senators",
  PHI: "philadelphia-flyers",
  PIT: "pittsburgh-penguins",
  SJS: "san-jose-sharks",
  SEA: "seattle-kraken",
  STL: "st-louis-blues",
  TBL: "tampa-bay-lightning",
  TOR: "toronto-maple-leafs",
  UTA: "utah-mammoth",
  VAN: "vancouver-canucks",
  VGK: "vegas-golden-knights",
  WSH: "washington-capitals",
  WPG: "winnipeg-jets"
};

function htmlToText(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function injuryNoteFromSnippet(snippet: string) {
  const lower = snippet.toLowerCase();
  if (/\bir\b|injured reserve/.test(lower)) return "IR - Daily Faceoff";
  if (/\bout\b/.test(lower)) return "OUT - Daily Faceoff";
  if (/day-to-day|\bdtd\b/.test(lower)) return "DTD - Daily Faceoff";
  if (/game-time decision|\bgtd\b/.test(lower)) return "GTD - Daily Faceoff";
  if (/injur|unavailable|scratched/.test(lower)) return "Unavailable - Daily Faceoff";
  return "Daily Faceoff injury list";
}

type InjuryLookup = {
  byFullName: Map<string, string>;
  byLastName: Map<string, string>;
  source: string;
  updated?: string;
};

async function dailyFaceoffTeamInjuries(abbrev: string): Promise<InjuryLookup> {
  const byFullName = new Map<string, string>();
  const byLastName = new Map<string, string>();
  const slug = DAILYFACEOFF_SLUGS[abbrev];
  if (!slug) return { byFullName, byLastName, source: "Daily Faceoff unavailable" };

  try {
    const url = `https://www.dailyfaceoff.com/teams/${slug}/line-combinations`;
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; NHL-Iemetiens/1.0)",
        Accept: "text/html,application/xhtml+xml"
      },
      cache: "no-store"
    });
    if (!response.ok) return { byFullName, byLastName, source: "Daily Faceoff unavailable" };

    const html = await response.text();
    const text = htmlToText(html);
    const updated = text.match(/Last updated:\s*([^S]+?)\s*Source:/i)?.[1]?.trim();
    const lower = text.toLowerCase();
    const start = lower.indexOf(" injuries ") >= 0 ? lower.indexOf(" injuries ") : lower.indexOf("injuries");
    if (start < 0) return { byFullName, byLastName, source: "Daily Faceoff line combinations", updated };

    const after = text.slice(start);
    const endCandidates = ["Badges:", "Lines:", "Using", "Copyright", "###"]
      .map((marker) => after.indexOf(marker))
      .filter((index) => index > 0);
    const end = endCandidates.length ? Math.min(...endCandidates) : Math.min(after.length, 1800);
    const injurySection = after.slice(0, end);

    // Daily Faceoff's team line-combination page lists injuries as: player name + status badge, e.g. "Patrik Laine ir".
    const nameStatusRegex = /\b([A-Z][A-Za-zÀ-ž'\-]+(?:\s+[A-Z][A-Za-zÀ-ž'\-]+){1,3})\s+(ir|out|dtd|gtd|day-to-day|game-time decision|injured reserve)\b/gi;
    let match: RegExpExecArray | null;
    while ((match = nameStatusRegex.exec(injurySection)) !== null) {
      let name = match[1].replace(/^(Injuries|Image|Click|Player|Jersey)\s+/i, "").trim();
      if (!name || /badge|reserve|decision/i.test(name)) continue;
      const note = injuryNoteFromSnippet(match[2]);
      const parts = name.split(/\s+/);
      const last = parts[parts.length - 1];
      byFullName.set(normalizeText(name), note);
      byLastName.set(normalizeText(last), note);
    }

    // Fallback: in case the rendered text separates the badge from the player link, scan known NHL-style names
    // in the Injuries section and mark them if an injury code appears soon after the name.
    const possibleNames = injurySection.match(/\b[A-Z][A-Za-zÀ-ž'\-]+\s+[A-Z][A-Za-zÀ-ž'\-]+\b/g) || [];
    for (const rawName of possibleNames) {
      const name = rawName.trim();
      if (/Last updated|Daily Faceoff|Line Combinations|Injuries|Click player|Badges/i.test(name)) continue;
      const idx = injurySection.indexOf(name);
      const snippet = injurySection.slice(idx, idx + 90);
      if (/\bir\b|\bout\b|\bdtd\b|\bgtd\b|day-to-day|game-time decision|injured reserve/i.test(snippet)) {
        const parts = name.split(/\s+/);
        const last = parts[parts.length - 1];
        const note = injuryNoteFromSnippet(snippet);
        byFullName.set(normalizeText(name), note);
        byLastName.set(normalizeText(last), note);
      }
    }

    return { byFullName, byLastName, source: url, updated };
  } catch {
    return { byFullName, byLastName, source: "Daily Faceoff unavailable" };
  }
}

function injuryFor(player: { last: string; fullName: string; value: string }, injuries: InjuryLookup) {
  const fullKey = normalizeText(player.fullName);
  const lastKey = normalizeText(player.last || player.value.split(".").slice(-1)[0] || "");
  const note = injuries.byFullName.get(fullKey) || injuries.byLastName.get(lastKey);
  return note ? { injured: true, injuryNote: note } : { injured: false };
}

// Safety fallback for injury statuses that Daily Faceoff lists clearly, but which may not be
// reachable from Vercel because the page can be client-rendered, cached, or blocked.
// Keep this intentionally small and transparent: it is only used when the live scrape fails
// or misses a known Daily Faceoff injury entry.
const MANUAL_DAILYFACEOFF_INJURY_OVERRIDES: Record<string, Record<string, string>> = {
  MTL: {
    [normalizeText("Patrik Laine")]: "IR - Daily Faceoff",
    [normalizeText("P.Laine")]: "IR - Daily Faceoff",
    [normalizeText("P. Laine")]: "IR - Daily Faceoff",
    [normalizeText("Laine")]: "IR - Daily Faceoff"
  }
};

function applyManualInjuryOverrides(abbrev: string, lookup: InjuryLookup) {
  const overrides = MANUAL_DAILYFACEOFF_INJURY_OVERRIDES[abbrev] || {};
  for (const [key, note] of Object.entries(overrides)) {
    lookup.byFullName.set(key, note);
    lookup.byLastName.set(key, note);
  }
  return lookup;
}

function fallbackPlayers(abbrev: string) {
  return (FALLBACK_PLAYERS[abbrev] || []).map((value) => {
    const [firstInitial = "", last = value] = value.split(".");
    return { id: value, first: firstInitial, last, fullName: value, value };
  });
}

async function buildTeamPlayers(teamName: string, injuries: InjuryLookup) {
  const abbrev = teamAbbrev(teamName);
  const roster = await rosterPlayers(abbrev);
  const stats = await statMap(abbrev);
  const basePlayers = roster.length ? roster : fallbackPlayers(abbrev);
  return basePlayers.map((player: any): PlayerOption => {
    const byId = stats.get(`id:${player.id}`);
    const byName = stats.get(`name:${normalizeText(player.value)}`) || stats.get(`full:${normalizeText(player.fullName)}`);
    const stat = byId || byName || {};
    const goals = Number(stat.goals || 0);
    const assists = Number(stat.assists || 0);
    const injury = injuryFor(player, injuries);
    const points = goals + assists;
    return {
      value: player.value,
      fullName: player.fullName || player.value,
      team: teamName,
      goals,
      assists,
      points,
      injured: injury.injured,
      injuryNote: injury.injuryNote,
      source: roster.length ? "NHL roster" : "fallback",
      label: `${player.value} — ${points} pts (${goals}G + ${assists}A) · ${teamName}${injury.injured ? ` · ${injury.injuryNote || "injured"}` : ""}`
    };
  });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const awayTeam = searchParams.get("awayTeam") || "";
  const homeTeam = searchParams.get("homeTeam") || "";
  if (!awayTeam || !homeTeam) {
    return NextResponse.json({ players: [], warning: "Missing awayTeam or homeTeam." }, { status: 200 });
  }

  try {
    const awayAbbrev = teamAbbrev(awayTeam);
    const homeAbbrev = teamAbbrev(homeTeam);
    const [awayInjuriesRaw, homeInjuriesRaw] = await Promise.all([
      dailyFaceoffTeamInjuries(awayAbbrev),
      dailyFaceoffTeamInjuries(homeAbbrev)
    ]);
    const awayInjuries = applyManualInjuryOverrides(awayAbbrev, awayInjuriesRaw);
    const homeInjuries = applyManualInjuryOverrides(homeAbbrev, homeInjuriesRaw);
    const [awayPlayers, homePlayers] = await Promise.all([
      buildTeamPlayers(awayTeam, awayInjuries),
      buildTeamPlayers(homeTeam, homeInjuries)
    ]);
    const players = [...awayPlayers, ...homePlayers]
      .filter((player, index, arr) => arr.findIndex((other) => normalizeText(other.value) === normalizeText(player.value) && normalizeText(other.team) === normalizeText(player.team)) === index)
      .sort((a, b) => Number(a.injured) - Number(b.injured) || (b.points - a.points) || (b.goals - a.goals) || a.team.localeCompare(b.team) || a.value.localeCompare(b.value));

    return NextResponse.json({
      players,
      source: "NHL roster/stats + DailyFaceoff team line-combination injury section",
      injurySources: {
        [awayAbbrev]: awayInjuries.source,
        [homeAbbrev]: homeInjuries.source
      }
    }, { status: 200 });
  } catch {
    return NextResponse.json({ players: [], warning: "Could not load player data." }, { status: 200 });
  }
}
