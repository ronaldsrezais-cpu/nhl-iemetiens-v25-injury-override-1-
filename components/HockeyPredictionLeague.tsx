"use client";

import React, { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { LEAGUE_ID, supabase } from "../lib/supabase";

type Predictor = "Kristaps" | "Ronalds";
type Outcome = "" | "Away" | "Home" | "OT";
type Conference = "West" | "East" | "Final";
type Round = "First Round" | "Second Round" | "Conference Final" | "Stanley Cup Final";

type DailyGame = {
  id: string;
  nhlGameId?: string;
  date: string;
  startTimeUTC?: string;
  awayTeam: string;
  homeTeam: string;
  actualOutcome: Outcome;
  actualBestPlayer: string;
  actualWinnerTeam?: string;
  awayScore?: number | null;
  homeScore?: number | null;
  gameState?: string;
  predictions: Record<Predictor, { outcome: Outcome; bestPlayer: string }>;
};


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

type Series = {
  id: string;
  conference: Conference;
  round: Round;
  slot: number;
  teamA: string;
  teamB: string;
  actualWinner: string;
  actualGames: string;
  predictions: Record<Predictor, { winner: string; games: string }>;
};

type AppState = {
  dailyGames: DailyGame[];
  series: Series[];
  cupPredictions: Record<Predictor, string>;
  actualCupWinner: string;
  newGame: { date: string; startTimeUTC: string; awayTeam: string; homeTeam: string };
  selectedDate: string;
};

const PREDICTORS: Predictor[] = ["Kristaps", "Ronalds"];
const STORAGE_KEY = "nhl-iemetiens-v23-player-dropdowns";
const PLAYOFF_IMPORT_START = "2026-04-18";
const emptyDaily = { outcome: "" as Outcome, bestPlayer: "" };
const emptySeriesPick = { winner: "", games: "" };

function id() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID().slice(0, 8);
  return Math.random().toString(36).slice(2, 10);
}

function makeSeries(idValue: string, conference: Conference, round: Round, slot: number, teamA: string, teamB: string): Series {
  return {
    id: idValue,
    conference,
    round,
    slot,
    teamA,
    teamB,
    actualWinner: "",
    actualGames: "",
    predictions: {
      Kristaps: { ...emptySeriesPick },
      Ronalds: { ...emptySeriesPick }
    }
  };
}

const initialDailyGames: DailyGame[] = [
  {
    "id": "excel-001",
    "date": "2026-04-18",
    "awayTeam": "Ottawa Senators",
    "homeTeam": "Carolina Hurricanes",
    "actualOutcome": "Home",
    "actualWinnerTeam": "Carolina Hurricanes",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Tkachuk"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Jarvis"
      }
    }
  },
  {
    "id": "excel-002",
    "date": "2026-04-18",
    "awayTeam": "Minnesota Wild",
    "homeTeam": "Dallas Stars",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Minnesota Wild",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "Robertson"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Hughes"
      }
    }
  },
  {
    "id": "excel-003",
    "date": "2026-04-18",
    "awayTeam": "Philadelphia Flyers",
    "homeTeam": "Pittsburgh Penguins",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Philadelphia Flyers",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Michkov"
      },
      "Ronalds": {
        "outcome": "OT",
        "bestPlayer": "Tippett"
      }
    }
  },
  {
    "id": "excel-004",
    "date": "2026-04-19",
    "awayTeam": "Los Angeles Kings",
    "homeTeam": "Colorado Avalanche",
    "actualOutcome": "Home",
    "actualWinnerTeam": "Colorado Avalanche",
    "actualBestPlayer": "MacKinnon",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "MacKinnon"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Makar"
      }
    }
  },
  {
    "id": "excel-005",
    "date": "2026-04-19",
    "awayTeam": "Montreal Canadiens",
    "homeTeam": "Tampa Bay Lightning",
    "actualOutcome": "OT",
    "actualWinnerTeam": "",
    "actualBestPlayer": "Guentzel",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Guentzel"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Kucherov"
      }
    }
  },
  {
    "id": "excel-006",
    "date": "2026-04-19",
    "awayTeam": "Boston Bruins",
    "homeTeam": "Buffalo Sabres",
    "actualOutcome": "Home",
    "actualWinnerTeam": "Buffalo Sabres",
    "actualBestPlayer": "Thompson",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Thompson"
      },
      "Ronalds": {
        "outcome": "OT",
        "bestPlayer": "Thompson"
      }
    }
  },
  {
    "id": "excel-007",
    "date": "2026-04-19",
    "awayTeam": "Utah Mammoth",
    "homeTeam": "Vegas Golden Knights",
    "actualOutcome": "Home",
    "actualWinnerTeam": "Vegas Golden Knights",
    "actualBestPlayer": "Stone",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Stone"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Eichel"
      }
    }
  },
  {
    "id": "excel-008",
    "date": "2026-04-20",
    "awayTeam": "Ottawa Senators",
    "homeTeam": "Carolina Hurricanes",
    "actualOutcome": "OT",
    "actualWinnerTeam": "",
    "actualBestPlayer": "Aho",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Tkachuck"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Aho"
      }
    }
  },
  {
    "id": "excel-009",
    "date": "2026-04-20",
    "awayTeam": "Philadelphia Flyers",
    "homeTeam": "Pittsburgh Penguins",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Philadelphia Flyers",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Michkov"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Malkin"
      }
    }
  },
  {
    "id": "excel-010",
    "date": "2026-04-20",
    "awayTeam": "Minnesota Wild",
    "homeTeam": "Dallas Stars",
    "actualOutcome": "Home",
    "actualWinnerTeam": "Dallas Stars",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "Rantanen"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Kaprizov"
      }
    }
  },
  {
    "id": "excel-011",
    "date": "2026-04-20",
    "awayTeam": "Anaheim Ducks",
    "homeTeam": "Edmonton Oilers",
    "actualOutcome": "Home",
    "actualWinnerTeam": "Edmonton Oilers",
    "actualBestPlayer": "Draisaitl",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "McDavid"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Draisaitl"
      }
    }
  },
  {
    "id": "excel-012",
    "date": "2026-04-21",
    "awayTeam": "Montreal Canadiens",
    "homeTeam": "Tampa Bay Lightning",
    "actualOutcome": "OT",
    "actualWinnerTeam": "",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Kucherov"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Suzuki"
      }
    }
  },
  {
    "id": "excel-013",
    "date": "2026-04-21",
    "awayTeam": "Boston Bruins",
    "homeTeam": "Buffalo Sabres",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Boston Bruins",
    "actualBestPlayer": "Pastrnak",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "OT",
        "bestPlayer": "Tuch"
      },
      "Ronalds": {
        "outcome": "Away",
        "bestPlayer": "Pastrnak"
      }
    }
  },
  {
    "id": "excel-014",
    "date": "2026-04-21",
    "awayTeam": "Utah Mammoth",
    "homeTeam": "Vegas Golden Knights",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Utah Mammoth",
    "actualBestPlayer": "Eichel",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Eichel"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Dorofeyev"
      }
    }
  },
  {
    "id": "excel-015",
    "date": "2026-04-21",
    "awayTeam": "Los Angeles Kings",
    "homeTeam": "Colorado Avalanche",
    "actualOutcome": "OT",
    "actualWinnerTeam": "",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Makar"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "MacKinnon"
      }
    }
  },
  {
    "id": "excel-016",
    "date": "2026-04-22",
    "awayTeam": "Pittsburgh Penguins",
    "homeTeam": "Philadelphia Flyers",
    "actualOutcome": "Home",
    "actualWinnerTeam": "Philadelphia Flyers",
    "actualBestPlayer": "Tippett",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "Tippett"
      },
      "Ronalds": {
        "outcome": "OT",
        "bestPlayer": "Konecny"
      }
    }
  },
  {
    "id": "excel-017",
    "date": "2026-04-22",
    "awayTeam": "Dallas Stars",
    "homeTeam": "Minnesota Wild",
    "actualOutcome": "OT",
    "actualWinnerTeam": "",
    "actualBestPlayer": "Rantanen",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Kaprizov"
      },
      "Ronalds": {
        "outcome": "Away",
        "bestPlayer": "Rantanen"
      }
    }
  },
  {
    "id": "excel-018",
    "date": "2026-04-22",
    "awayTeam": "Anaheim Ducks",
    "homeTeam": "Edmonton Oilers",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Anaheim Ducks",
    "actualBestPlayer": "Draisaitl",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "McDavid"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Draisaitl"
      }
    }
  },
  {
    "id": "excel-019",
    "date": "2026-04-23",
    "awayTeam": "Buffalo Sabres",
    "homeTeam": "Boston Bruins",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Buffalo Sabres",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Pastrnak"
      },
      "Ronalds": {
        "outcome": "OT",
        "bestPlayer": "Thompson"
      }
    }
  },
  {
    "id": "excel-020",
    "date": "2026-04-23",
    "awayTeam": "Carolina Hurricanes",
    "homeTeam": "Ottawa Senators",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Carolina Hurricanes",
    "actualBestPlayer": "Stankoven",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "OT",
        "bestPlayer": "Aho"
      },
      "Ronalds": {
        "outcome": "Away",
        "bestPlayer": "Stankoven"
      }
    }
  },
  {
    "id": "excel-021",
    "date": "2026-04-23",
    "awayTeam": "Colorado Avalanche",
    "homeTeam": "Los Angeles Kings",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Colorado Avalanche",
    "actualBestPlayer": "Lehkonen",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "Necas"
      },
      "Ronalds": {
        "outcome": "Away",
        "bestPlayer": "Lehkonen"
      }
    }
  },
  {
    "id": "excel-022",
    "date": "2026-04-24",
    "awayTeam": "Tampa Bay Lightning",
    "homeTeam": "Montreal Canadiens",
    "actualOutcome": "OT",
    "actualWinnerTeam": "",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "Kucherov"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Guentzel"
      }
    }
  },
  {
    "id": "excel-023",
    "date": "2026-04-24",
    "awayTeam": "Vegas Golden Knights",
    "homeTeam": "Utah Mammoth",
    "actualOutcome": "Home",
    "actualWinnerTeam": "Utah Mammoth",
    "actualBestPlayer": "Eichel",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "Eichel"
      },
      "Ronalds": {
        "outcome": "OT",
        "bestPlayer": "Marner"
      }
    }
  },
  {
    "id": "excel-024",
    "date": "2026-04-24",
    "awayTeam": "Edmonton Oilers",
    "homeTeam": "Anaheim Ducks",
    "actualOutcome": "Home",
    "actualWinnerTeam": "Anaheim Ducks",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "Draisaitl"
      },
      "Ronalds": {
        "outcome": "Away",
        "bestPlayer": "Carlsson"
      }
    }
  },
  {
    "id": "excel-025",
    "date": "2026-04-25",
    "awayTeam": "Carolina Hurricanes",
    "homeTeam": "Ottawa Senators",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Carolina Hurricanes",
    "actualBestPlayer": "Batherson",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Batherson"
      },
      "Ronalds": {
        "outcome": "OT",
        "bestPlayer": "Stankoven"
      }
    }
  },
  {
    "id": "excel-026",
    "date": "2026-04-25",
    "awayTeam": "Dallas Stars",
    "homeTeam": "Minnesota Wild",
    "actualOutcome": "OT",
    "actualWinnerTeam": "",
    "actualBestPlayer": "Robertson",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Eriksson"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Robertson"
      }
    }
  },
  {
    "id": "excel-027",
    "date": "2026-04-25",
    "awayTeam": "Pittsburgh Penguins",
    "homeTeam": "Philadelphia Flyers",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Pittsburgh Penguins",
    "actualBestPlayer": "Zegras",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "Malkin"
      },
      "Ronalds": {
        "outcome": "OT",
        "bestPlayer": "Zegras"
      }
    }
  },
  {
    "id": "excel-028",
    "date": "2026-04-26",
    "awayTeam": "Buffalo Sabres",
    "homeTeam": "Boston Bruins",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Buffalo Sabres",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "Eichel"
      },
      "Ronalds": {
        "outcome": "Away",
        "bestPlayer": "Dahlin"
      }
    }
  },
  {
    "id": "excel-029",
    "date": "2026-04-26",
    "awayTeam": "Colorado Avalanche",
    "homeTeam": "Los Angeles Kings",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Colorado Avalanche",
    "actualBestPlayer": "MacKinnon",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "MacKinnon"
      },
      "Ronalds": {
        "outcome": "Away",
        "bestPlayer": "Landeskog"
      }
    }
  },
  {
    "id": "excel-030",
    "date": "2026-04-26",
    "awayTeam": "Tampa Bay Lightning",
    "homeTeam": "Montreal Canadiens",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Tampa Bay Lightning",
    "actualBestPlayer": "Kucherov",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Suzuki"
      },
      "Ronalds": {
        "outcome": "Away",
        "bestPlayer": "Kucherov"
      }
    }
  },
  {
    "id": "excel-031",
    "date": "2026-04-26",
    "awayTeam": "Edmonton Oilers",
    "homeTeam": "Anaheim Ducks",
    "actualOutcome": "OT",
    "actualWinnerTeam": "",
    "actualBestPlayer": "Draisaitl",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "Draisaitl"
      },
      "Ronalds": {
        "outcome": "OT",
        "bestPlayer": "Draisaitl"
      }
    }
  },
  {
    "id": "excel-032",
    "date": "2026-04-27",
    "awayTeam": "Philadelphia Flyers",
    "homeTeam": "Pittsburgh Penguins",
    "actualOutcome": "Home",
    "actualWinnerTeam": "Pittsburgh Penguins",
    "actualBestPlayer": "Konecny",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Karlsson"
      },
      "Ronalds": {
        "outcome": "OT",
        "bestPlayer": "Konecny"
      }
    }
  },
  {
    "id": "excel-033",
    "date": "2026-04-27",
    "awayTeam": "Vegas Golden Knights",
    "homeTeam": "Utah Mammoth",
    "actualOutcome": "OT",
    "actualWinnerTeam": "",
    "actualBestPlayer": "Eichel",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "Eichel"
      },
      "Ronalds": {
        "outcome": "Away",
        "bestPlayer": "Cooley"
      }
    }
  },
  {
    "id": "excel-034",
    "date": "2026-04-28",
    "awayTeam": "Boston Bruins",
    "homeTeam": "Buffalo Sabres",
    "actualOutcome": "OT",
    "actualWinnerTeam": "",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Thompson"
      },
      "Ronalds": {
        "outcome": "Away",
        "bestPlayer": "Pastrnak"
      }
    }
  },
  {
    "id": "excel-035",
    "date": "2026-04-28",
    "awayTeam": "Minnesota Wild",
    "homeTeam": "Dallas Stars",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Minnesota Wild",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "Hughes"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Duchene"
      }
    }
  },
  {
    "id": "excel-036",
    "date": "2026-04-28",
    "awayTeam": "Anaheim Ducks",
    "homeTeam": "Edmonton Oilers",
    "actualOutcome": "Home",
    "actualWinnerTeam": "Edmonton Oilers",
    "actualBestPlayer": "Draisaitl",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "Zegras"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Draisaitl"
      }
    }
  },
  {
    "id": "excel-037",
    "date": "2026-04-29",
    "awayTeam": "Montreal Canadiens",
    "homeTeam": "Tampa Bay Lightning",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Montreal Canadiens",
    "actualBestPlayer": "Guentzel",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Guentzel"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Hagel"
      }
    }
  },
  {
    "id": "excel-038",
    "date": "2026-04-29",
    "awayTeam": "Utah Mammoth",
    "homeTeam": "Vegas Golden Knights",
    "actualOutcome": "OT",
    "actualWinnerTeam": "",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Eichel"
      },
      "Ronalds": {
        "outcome": "Away",
        "bestPlayer": "Keller"
      }
    }
  },
  {
    "id": "excel-039",
    "date": "2026-04-29",
    "awayTeam": "Pittsburgh Penguins",
    "homeTeam": "Philadelphia Flyers",
    "actualOutcome": "OT",
    "actualWinnerTeam": "",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "Letang"
      },
      "Ronalds": {
        "outcome": "OT",
        "bestPlayer": "Crosby"
      }
    }
  },
  {
    "id": "excel-040",
    "date": "2026-04-30",
    "awayTeam": "Dallas Stars",
    "homeTeam": "Minnesota Wild",
    "actualOutcome": "Home",
    "actualWinnerTeam": "Minnesota Wild",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Kaprizov"
      },
      "Ronalds": {
        "outcome": "Away",
        "bestPlayer": "Robertson"
      }
    }
  },
  {
    "id": "excel-041",
    "date": "2026-04-30",
    "awayTeam": "Edmonton Oilers",
    "homeTeam": "Anaheim Ducks",
    "actualOutcome": "Home",
    "actualWinnerTeam": "Anaheim Ducks",
    "actualBestPlayer": "Draisaitl",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "OT",
        "bestPlayer": "McDavid"
      },
      "Ronalds": {
        "outcome": "Away",
        "bestPlayer": "Draisaitl"
      }
    }
  },
  {
    "id": "excel-042",
    "date": "2026-05-01",
    "awayTeam": "Tampa Bay Lightning",
    "homeTeam": "Montreal Canadiens",
    "actualOutcome": "OT",
    "actualWinnerTeam": "",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "OT",
        "bestPlayer": "Suzuki"
      },
      "Ronalds": {
        "outcome": "Away",
        "bestPlayer": "Guentzel"
      }
    }
  },
  {
    "id": "excel-043",
    "date": "2026-05-01",
    "awayTeam": "Buffalo Sabres",
    "homeTeam": "Boston Bruins",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Buffalo Sabres",
    "actualBestPlayer": "Thompson",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "Thompson"
      },
      "Ronalds": {
        "outcome": "Away",
        "bestPlayer": "Thompson"
      }
    }
  },
  {
    "id": "excel-044",
    "date": "2026-05-01",
    "awayTeam": "Vegas Golden Knights",
    "homeTeam": "Utah Mammoth",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Vegas Golden Knights",
    "actualBestPlayer": "Eichel",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Guenther"
      },
      "Ronalds": {
        "outcome": "Away",
        "bestPlayer": "Eichel"
      }
    }
  },
  {
    "id": "excel-045",
    "date": "2026-05-02",
    "awayTeam": "Philadelphia Flyers",
    "homeTeam": "Carolina Hurricanes",
    "actualOutcome": "Home",
    "actualWinnerTeam": "Carolina Hurricanes",
    "actualBestPlayer": "Stankoven",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "OT",
        "bestPlayer": "Zegras"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Stankoven"
      }
    }
  },
  {
    "id": "excel-046",
    "date": "2026-05-03",
    "awayTeam": "Montreal Canadiens",
    "homeTeam": "Tampa Bay Lightning",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Montreal Canadiens",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Kucherov"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Hagel"
      }
    }
  },
  {
    "id": "excel-047",
    "date": "2026-05-03",
    "awayTeam": "Minnesota Wild",
    "homeTeam": "Colorado Avalanche",
    "actualOutcome": "Home",
    "actualWinnerTeam": "Colorado Avalanche",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Necas"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "MacKinnon"
      }
    }
  },
  {
    "id": "excel-048",
    "date": "2026-05-04",
    "awayTeam": "Philadelphia Flyers",
    "homeTeam": "Carolina Hurricanes",
    "actualOutcome": "OT",
    "actualWinnerTeam": "",
    "actualBestPlayer": "Hall",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "OT",
        "bestPlayer": "Zegras"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Hall"
      }
    }
  },
  {
    "id": "excel-049",
    "date": "2026-05-04",
    "awayTeam": "Anaheim Ducks",
    "homeTeam": "Vegas Golden Knights",
    "actualOutcome": "Home",
    "actualWinnerTeam": "Vegas Golden Knights",
    "actualBestPlayer": "Marner",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Stone"
      },
      "Ronalds": {
        "outcome": "Away",
        "bestPlayer": "Marner"
      }
    }
  },
  {
    "id": "excel-050",
    "date": "2026-05-05",
    "awayTeam": "Minnesota Wild",
    "homeTeam": "Colorado Avalanche",
    "actualOutcome": "Home",
    "actualWinnerTeam": "Colorado Avalanche",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "Makar"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Lehkonen"
      }
    }
  },
  {
    "id": "excel-051",
    "date": "2026-05-06",
    "awayTeam": "Montreal Canadiens",
    "homeTeam": "Buffalo Sabres",
    "actualOutcome": "Home",
    "actualWinnerTeam": "Buffalo Sabres",
    "actualBestPlayer": "Slafkovsky",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Slafkovsky"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Thompson"
      }
    }
  },
  {
    "id": "excel-052",
    "date": "2026-05-06",
    "awayTeam": "Anaheim Ducks",
    "homeTeam": "Vegas Golden Knights",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Anaheim Ducks",
    "actualBestPlayer": "Eichel",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Eichel"
      },
      "Ronalds": {
        "outcome": "Away",
        "bestPlayer": "Gauthier"
      }
    }
  },
  {
    "id": "excel-053",
    "date": "2026-05-07",
    "awayTeam": "Carolina Hurricanes",
    "homeTeam": "Philadelphia Flyers",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Carolina Hurricanes",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "OT",
        "bestPlayer": "Zegras"
      },
      "Ronalds": {
        "outcome": "Away",
        "bestPlayer": "Ehlers"
      }
    }
  },
  {
    "id": "excel-054",
    "date": "2026-05-08",
    "awayTeam": "Montreal Canadiens",
    "homeTeam": "Buffalo Sabres",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Montreal Canadiens",
    "actualBestPlayer": "Suzuki",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Thompson"
      },
      "Ronalds": {
        "outcome": "OT",
        "bestPlayer": "Suzuki"
      }
    }
  },
  {
    "id": "excel-055",
    "date": "2026-05-08",
    "awayTeam": "Vegas Golden Knights",
    "homeTeam": "Anaheim Ducks",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Vegas Golden Knights",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Carlsson"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Eichel"
      }
    }
  },
  {
    "id": "excel-056",
    "date": "2026-05-09",
    "awayTeam": "Carolina Hurricanes",
    "homeTeam": "Philadelphia Flyers",
    "actualOutcome": "OT",
    "actualWinnerTeam": "",
    "actualBestPlayer": "Stankoven",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Ristolainen"
      },
      "Ronalds": {
        "outcome": "OT",
        "bestPlayer": "Stankoven"
      }
    }
  },
  {
    "id": "excel-057",
    "date": "2026-05-09",
    "awayTeam": "Colorado Avalanche",
    "homeTeam": "Minnesota Wild",
    "actualOutcome": "Home",
    "actualWinnerTeam": "Minnesota Wild",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "MacKinnon"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Boldy"
      }
    }
  },
  {
    "id": "excel-058",
    "date": "2026-05-10",
    "awayTeam": "Buffalo Sabres",
    "homeTeam": "Montreal Canadiens",
    "actualOutcome": "Home",
    "actualWinnerTeam": "Montreal Canadiens",
    "actualBestPlayer": "Thompson",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Thompson"
      },
      "Ronalds": {
        "outcome": "Away",
        "bestPlayer": "Slafkovsky"
      }
    }
  },
  {
    "id": "excel-059",
    "date": "2026-05-10",
    "awayTeam": "Vegas Golden Knights",
    "homeTeam": "Anaheim Ducks",
    "actualOutcome": "Home",
    "actualWinnerTeam": "Anaheim Ducks",
    "actualBestPlayer": "Eichel",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "OT",
        "bestPlayer": "Eichel"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Carlsson"
      }
    }
  },
  {
    "id": "excel-060",
    "date": "2026-05-11",
    "awayTeam": "Colorado Avalanche",
    "homeTeam": "Minnesota Wild",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Colorado Avalanche",
    "actualBestPlayer": "MacKinnon",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "Landeskog"
      },
      "Ronalds": {
        "outcome": "OT",
        "bestPlayer": "MacKinnon"
      }
    }
  },
  {
    "id": "excel-061",
    "date": "2026-05-12",
    "awayTeam": "Buffalo Sabres",
    "homeTeam": "Montreal Canadiens",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Buffalo Sabres",
    "actualBestPlayer": "Thompson",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "Tuch"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Thompson"
      }
    }
  },
  {
    "id": "excel-062",
    "date": "2026-05-12",
    "awayTeam": "Anaheim Ducks",
    "homeTeam": "Vegas Golden Knights",
    "actualOutcome": "OT",
    "actualWinnerTeam": "",
    "actualBestPlayer": "Eichel",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "Eichel"
      },
      "Ronalds": {
        "outcome": "OT",
        "bestPlayer": "Eichel"
      }
    }
  },
  {
    "id": "excel-063",
    "date": "2026-05-13",
    "awayTeam": "Minnesota Wild",
    "homeTeam": "Colorado Avalanche",
    "actualOutcome": "OT",
    "actualWinnerTeam": "",
    "actualBestPlayer": "Kaprizov",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "Kaprizov"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Lehkonen"
      }
    }
  },
  {
    "id": "excel-064",
    "date": "2026-05-14",
    "awayTeam": "Montreal Canadiens",
    "homeTeam": "Buffalo Sabres",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Montreal Canadiens",
    "actualBestPlayer": "",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "OT",
        "bestPlayer": "Tuch"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Thompson"
      }
    }
  },
  {
    "id": "excel-065",
    "date": "2026-05-14",
    "awayTeam": "Vegas Golden Knights",
    "homeTeam": "Anaheim Ducks",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Vegas Golden Knights",
    "actualBestPlayer": "Carlsson",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Away",
        "bestPlayer": "Eichel"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Carlsson"
      }
    }
  },
  {
    "id": "excel-066",
    "date": "2026-05-16",
    "awayTeam": "Buffalo Sabres",
    "homeTeam": "Montreal Canadiens",
    "actualOutcome": "Away",
    "actualWinnerTeam": "Buffalo Sabres",
    "actualBestPlayer": "Thompson",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Suzuki"
      },
      "Ronalds": {
        "outcome": "Away",
        "bestPlayer": "Thompson"
      }
    }
  },
  {
    "id": "excel-067",
    "date": "2026-05-18",
    "awayTeam": "Montreal Canadiens",
    "homeTeam": "Buffalo Sabres",
    "actualOutcome": "OT",
    "actualWinnerTeam": "",
    "actualBestPlayer": "Thompson",
    "awayScore": null,
    "homeScore": null,
    "gameState": "Excel",
    "predictions": {
      "Kristaps": {
        "outcome": "Home",
        "bestPlayer": "Thompson"
      },
      "Ronalds": {
        "outcome": "Home",
        "bestPlayer": "Thompson"
      }
    }
  }
];

const initialSeries: Series[] = [
  makeSeries("west-r1-1", "West", "First Round", 1, "Dallas Stars", "Minnesota Wild"),
  makeSeries("west-r1-2", "West", "First Round", 2, "Colorado Avalanche", "Los Angeles Kings"),
  makeSeries("west-r1-3", "West", "First Round", 3, "Vegas Golden Knights", "Utah Mammoth"),
  makeSeries("west-r1-4", "West", "First Round", 4, "Edmonton Oilers", "Anaheim Ducks"),
  makeSeries("west-r2-1", "West", "Second Round", 1, "West First Round Winner 1", "West First Round Winner 2"),
  makeSeries("west-r2-2", "West", "Second Round", 2, "West First Round Winner 3", "West First Round Winner 4"),
  makeSeries("west-final", "West", "Conference Final", 1, "West Second Round Winner 1", "West Second Round Winner 2"),
  makeSeries("east-r1-1", "East", "First Round", 1, "Carolina Hurricanes", "Ottawa Senators"),
  makeSeries("east-r1-2", "East", "First Round", 2, "Pittsburgh Penguins", "Philadelphia Flyers"),
  makeSeries("east-r1-3", "East", "First Round", 3, "Tampa Bay Lightning", "Montreal Canadiens"),
  makeSeries("east-r1-4", "East", "First Round", 4, "Buffalo Sabres", "Boston Bruins"),
  makeSeries("east-r2-1", "East", "Second Round", 1, "East First Round Winner 1", "East First Round Winner 2"),
  makeSeries("east-r2-2", "East", "Second Round", 2, "East First Round Winner 3", "East First Round Winner 4"),
  makeSeries("east-final", "East", "Conference Final", 1, "East Second Round Winner 1", "East Second Round Winner 2"),
  makeSeries("cup-final", "Final", "Stanley Cup Final", 1, "Western Conference Champion", "Eastern Conference Champion")
];

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function prettyDate(value: string) {
  if (!value) return "No date";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

function isToday(value: string) {
  return value === todayIso();
}

function gameStartTime(game: DailyGame) {
  if (game.startTimeUTC) {
    const parsed = new Date(game.startTimeUTC);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  // Manual/Excel games may not have a start time. In that case we lock only after the date has passed.
  return new Date(`${game.date}T23:59:59`);
}

function isGameLocked(game: DailyGame) {
  return new Date().getTime() >= gameStartTime(game).getTime();
}

function gameTimeLabel(game: DailyGame) {
  if (!game.startTimeUTC) return "Time not set";
  const parsed = new Date(game.startTimeUTC);
  if (Number.isNaN(parsed.getTime())) return "Time not set";
  return parsed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function missingPredictionCount(games: DailyGame[], predictor: Predictor) {
  return games.reduce((sum, game) => {
    const pick = game.predictions[predictor];
    return sum + (!pick?.outcome ? 1 : 0) + (!pick?.bestPlayer?.trim() ? 1 : 0);
  }, 0);
}


function defaultState(): AppState {
  return {
    dailyGames: initialDailyGames,
    series: initialSeries,
    cupPredictions: { Kristaps: "", Ronalds: "" },
    actualCupWinner: "",
    newGame: { date: "", startTimeUTC: "", awayTeam: "", homeTeam: "" },
    selectedDate: PLAYOFF_IMPORT_START
  };
}

function normalizeOutcome(value: any): Outcome {
  return value === "Away" || value === "Home" || value === "OT" ? value : "";
}

function normalizeDailyGame(game: any): DailyGame {
  return {
    id: String(game?.id || id()),
    date: String(game?.date || ""),
    awayTeam: String(game?.awayTeam || "Away Team"),
    homeTeam: String(game?.homeTeam || "Home Team"),
    actualOutcome: normalizeOutcome(game?.actualOutcome ?? game?.actualWinner),
    actualBestPlayer: String(game?.actualBestPlayer || ""),
    actualWinnerTeam: String(game?.actualWinnerTeam || ""),
    awayScore: game?.awayScore ?? null,
    homeScore: game?.homeScore ?? null,
    gameState: String(game?.gameState || ""),
    nhlGameId: game?.nhlGameId ? String(game.nhlGameId) : undefined,
    predictions: {
      Kristaps: {
        outcome: normalizeOutcome(game?.predictions?.Kristaps?.outcome ?? game?.predictions?.Kristaps?.winner),
        bestPlayer: String(game?.predictions?.Kristaps?.bestPlayer || "")
      },
      Ronalds: {
        outcome: normalizeOutcome(game?.predictions?.Ronalds?.outcome ?? game?.predictions?.Ronalds?.winner),
        bestPlayer: String(game?.predictions?.Ronalds?.bestPlayer || "")
      }
    }
  };
}

function normalizeSeries(series: any): Series {
  return {
    id: String(series?.id || id()),
    conference: series?.conference === "East" || series?.conference === "Final" ? series.conference : "West",
    round: ["First Round", "Second Round", "Conference Final", "Stanley Cup Final"].includes(series?.round) ? series.round : "First Round",
    slot: Number(series?.slot || 1),
    teamA: String(series?.teamA || "Team A"),
    teamB: String(series?.teamB || "Team B"),
    actualWinner: String(series?.actualWinner || ""),
    actualGames: String(series?.actualGames || ""),
    predictions: {
      Kristaps: {
        winner: String(series?.predictions?.Kristaps?.winner || ""),
        games: String(series?.predictions?.Kristaps?.games || "")
      },
      Ronalds: {
        winner: String(series?.predictions?.Ronalds?.winner || ""),
        games: String(series?.predictions?.Ronalds?.games || "")
      }
    }
  };
}

function normalizeState(raw: any): AppState {
  const fresh = defaultState();
  if (!raw || typeof raw !== "object") return fresh;
  return {
    dailyGames: Array.isArray(raw.dailyGames) ? raw.dailyGames.map(normalizeDailyGame) : fresh.dailyGames,
    series: Array.isArray(raw.series) ? raw.series.map(normalizeSeries) : fresh.series,
    cupPredictions: {
      Kristaps: String(raw.cupPredictions?.Kristaps || ""),
      Ronalds: String(raw.cupPredictions?.Ronalds || "")
    },
    actualCupWinner: String(raw.actualCupWinner || ""),
    newGame: {
      date: String(raw.newGame?.date || ""),
      startTimeUTC: String(raw.newGame?.startTimeUTC || ""),
      awayTeam: String(raw.newGame?.awayTeam || ""),
      homeTeam: String(raw.newGame?.homeTeam || "")
    },
    selectedDate: String(raw.selectedDate || todayIso())
  };
}

function loadState(): AppState {
  if (typeof window === "undefined") return defaultState();
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? normalizeState(JSON.parse(saved)) : defaultState();
  } catch {
    return defaultState();
  }
}

function outcomeLabel(game: DailyGame, outcome: Outcome) {
  if (outcome === "Away") return `${game.awayTeam} win`;
  if (outcome === "Home") return `${game.homeTeam} win`;
  if (outcome === "OT") return "Game goes to overtime";
  return "Not set";
}

function winnerTeam(game: DailyGame) {
  if (game.actualWinnerTeam) return game.actualWinnerTeam;
  const awayScore = Number(game.awayScore);
  const homeScore = Number(game.homeScore);
  if (Number.isFinite(awayScore) && Number.isFinite(homeScore)) {
    if (awayScore > homeScore) return game.awayTeam;
    if (homeScore > awayScore) return game.homeTeam;
  }
  if (game.actualOutcome === "Away") return game.awayTeam;
  if (game.actualOutcome === "Home") return game.homeTeam;
  return "";
}

function sameTeam(left: string, right: string) {
  return Boolean(left && right && normalizeText(left) === normalizeText(right));
}

function gameMatchesSeries(game: DailyGame, series: Series) {
  const a = normalizeText(series.teamA);
  const b = normalizeText(series.teamB);
  if (!a || !b) return false;
  const away = normalizeText(game.awayTeam);
  const home = normalizeText(game.homeTeam);
  return (away === a && home === b) || (away === b && home === a);
}

function seriesLiveResult(series: Series, games: DailyGame[]) {
  const relevant = games.filter((game) => gameMatchesSeries(game, series) && winnerTeam(game));
  const scoreA = relevant.filter((game) => sameTeam(winnerTeam(game), series.teamA)).length;
  const scoreB = relevant.filter((game) => sameTeam(winnerTeam(game), series.teamB)).length;
  const totalGames = scoreA + scoreB;
  const derivedWinner = scoreA >= 4 ? series.teamA : scoreB >= 4 ? series.teamB : "";
  const leader = scoreA > scoreB ? series.teamA : scoreB > scoreA ? series.teamB : "";
  return {
    scoreA,
    scoreB,
    totalGames,
    derivedWinner,
    leader,
    actualWinner: derivedWinner,
    actualGames: derivedWinner ? String(totalGames) : ""
  };
}

function addDaysIso(dateIso: string, days: number) {
  const date = new Date(`${dateIso}T12:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function dateRange(start: string, end: string) {
  const out: string[] = [];
  let current = start;
  let guard = 0;
  while (current <= end && guard < 130) {
    out.push(current);
    current = addDaysIso(current, 1);
    guard += 1;
  }
  return out;
}

function seriesTeams(series: Series) {
  return [series.teamA, series.teamB].map((team) => team.trim()).filter(Boolean);
}


function normalizeText(value: string) {
  return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
}

function playerKey(value: string) {
  const cleaned = String(value || "").trim();
  if (!cleaned) return "";
  const dotMatch = cleaned.match(/^\s*([A-Za-zÀ-ž])\.?\s*([A-Za-zÀ-ž'\-]+)\s*$/);
  if (dotMatch) return normalizeText(`${dotMatch[1]}${dotMatch[2]}`);
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return normalizeText(`${parts[0][0]}${parts[parts.length - 1]}`);
  return normalizeText(cleaned);
}

function surnameKey(value: string) {
  const cleaned = String(value || "").trim();
  if (!cleaned) return "";
  const parts = cleaned.replace(/\./g, " ").split(/\s+/).filter(Boolean);
  return normalizeText(parts[parts.length - 1] || cleaned);
}

function samePlayer(predicted: string, actual: string) {
  const left = playerKey(predicted);
  const right = playerKey(actual);
  if (left && right && left === right) return true;

  const leftSurname = surnameKey(predicted);
  const rightSurname = surnameKey(actual);
  // This allows the Excel-style surname-only picks to match NHL auto-format such as T.Thompson.
  return Boolean(leftSurname && rightSurname && leftSurname === rightSurname);
}

function dailyPoints(game: DailyGame, predictor: Predictor) {
  const pick = game.predictions[predictor];
  let points = 0;
  if (game.actualOutcome && pick.outcome === game.actualOutcome) points += 1;
  if (game.actualBestPlayer.trim() && pick.bestPlayer.trim() && samePlayer(pick.bestPlayer, game.actualBestPlayer)) points += 1;
  return points;
}

function dailyBreakdown(game: DailyGame, predictor: Predictor) {
  const pick = game.predictions[predictor];
  const outcome = game.actualOutcome && pick.outcome === game.actualOutcome ? 1 : 0;
  const player = game.actualBestPlayer.trim() && pick.bestPlayer.trim() && samePlayer(pick.bestPlayer, game.actualBestPlayer) ? 1 : 0;
  return { outcome, player, total: outcome + player };
}

function seriesPoints(series: Series, predictor: Predictor, dailyGames: DailyGame[] = []) {
  const pick = series.predictions[predictor];
  const live = seriesLiveResult(series, dailyGames);
  let points = 0;
  if (live.actualWinner && pick.winner && live.actualWinner === pick.winner) points += 2;
  if (live.actualGames && pick.games && live.actualGames === pick.games) points += 1;
  return points;
}

function seriesBreakdown(series: Series, predictor: Predictor, dailyGames: DailyGame[] = []) {
  const pick = series.predictions[predictor];
  const live = seriesLiveResult(series, dailyGames);
  const winner = live.actualWinner && pick.winner && live.actualWinner === pick.winner ? 2 : 0;
  const games = live.actualGames && pick.games && live.actualGames === pick.games ? 1 : 0;
  return { winner, games, total: winner + games };
}

function byRound(series: Series[], conference: Conference, round: Round) {
  return series.filter((s) => s.conference === conference && s.round === round).sort((a, b) => a.slot - b.slot);
}

function uniqueTeams(values: string[]) {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));
}

function previousRoundSeries(allSeries: Series[], item: Series) {
  if (item.conference === "Final") return allSeries.filter((series) => series.round === "Conference Final");
  if (item.round === "Conference Final") return allSeries.filter((series) => series.conference === item.conference && series.round === "Second Round");
  if (item.round === "Second Round") return allSeries.filter((series) => series.conference === item.conference && series.round === "First Round");
  return [];
}

function qualifierOptions(allSeries: Series[], item: Series) {
  if (item.round === "First Round") return seriesTeams(item);
  const previous = previousRoundSeries(allSeries, item);
  const actualWinners = previous.map((series) => series.actualWinner).filter(Boolean);
  if (actualWinners.length) return uniqueTeams(actualWinners);
  return uniqueTeams(previous.flatMap((series) => [series.teamA, series.teamB]));
}

function normalizeImportedGame(rawGame: any, fallbackDate: string): DailyGame | null {
  const date = String(rawGame?.gameDate || rawGame?.date || fallbackDate || "").slice(0, 10);
  const away = teamName(rawGame?.awayTeam);
  const home = teamName(rawGame?.homeTeam);
  if (!date || !away || !home) return null;
  return {
    id: String(rawGame?.id || rawGame?.gamePk || id()),
    date,
    awayTeam: away,
    homeTeam: home,
    actualOutcome: "",
    actualBestPlayer: "",
    predictions: {
      Kristaps: { ...emptyDaily },
      Ronalds: { ...emptyDaily }
    }
  };
}

function teamName(team: any) {
  const place = team?.placeName?.default || team?.placeName;
  const common = team?.commonName?.default || team?.commonName;
  const full = team?.name?.default || team?.name;
  if (full) return String(full);
  if (place && common) return `${place} ${common}`;
  return String(team?.abbrev || team?.triCode || "");
}

function extractScheduleGames(data: any, selectedDate: string) {
  const fromWeek = Array.isArray(data?.gameWeek)
    ? data.gameWeek.flatMap((day: any) => Array.isArray(day?.games) ? day.games.map((game: any) => ({ ...game, gameDate: game?.gameDate || day?.date })) : [])
    : [];
  const fromGames = Array.isArray(data?.games) ? data.games : [];
  return [...fromWeek, ...fromGames]
    .map((game) => normalizeImportedGame(game, selectedDate))
    .filter((game): game is DailyGame => Boolean(game))
    .filter((game) => game.date === selectedDate);
}


export default function HockeyPredictionLeague() {
  const [state, setState] = useState<AppState>(loadState);
  const [message, setMessage] = useState("Autosave is enabled. Changes are saved online automatically.");
  const [cloudStatus, setCloudStatus] = useState("Connecting to Supabase...");
  const [isBracketFullscreen, setIsBracketFullscreen] = useState(false);
  const hasLoadedCloud = useRef(false);
  const lastSavedJson = useRef("");
  const lastRemoteUpdatedAt = useRef("");

  async function loadFromCloud(showMessage = true) {
    setCloudStatus("Loading shared league...");
    const { data, error } = await supabase.from("leagues").select("state, updated_at").eq("id", LEAGUE_ID).maybeSingle();
    if (error) {
      setCloudStatus("Cloud load failed. Check Supabase table/policies.");
      if (showMessage) setMessage("Could not load shared data from Supabase. Local browser backup is still visible.");
      hasLoadedCloud.current = true;
      return;
    }

    if (data?.state) {
      const next = normalizeState(data.state);
      lastSavedJson.current = JSON.stringify(next);
      lastRemoteUpdatedAt.current = data.updated_at || lastRemoteUpdatedAt.current;
      setState(next);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setCloudStatus(`Shared league loaded${data.updated_at ? ` · ${new Date(data.updated_at).toLocaleTimeString()}` : ""}`);
      if (showMessage) setMessage("Loaded the latest shared league from Supabase.");
    } else {
      const fresh = normalizeState(state);
      const createdAt = new Date().toISOString();
      await supabase.from("leagues").upsert({ id: LEAGUE_ID, state: fresh, updated_at: createdAt });
      lastSavedJson.current = JSON.stringify(fresh);
      lastRemoteUpdatedAt.current = createdAt;
      setCloudStatus("Shared league created in Supabase.");
      if (showMessage) setMessage("Created the shared online league. Now both players can use the same website.");
    }
    hasLoadedCloud.current = true;
  }

  async function saveToCloud(nowState = state, showMessage = false) {
    const safeState = normalizeState(nowState);
    const json = JSON.stringify(safeState);
    localStorage.setItem(STORAGE_KEY, json);
    if (!hasLoadedCloud.current) return;
    if (json === lastSavedJson.current && !showMessage) return;

    setCloudStatus("Saving online...");
    const savedAt = new Date().toISOString();
    const { error } = await supabase.from("leagues").upsert({ id: LEAGUE_ID, state: safeState, updated_at: savedAt });
    if (error) {
      setCloudStatus("Cloud save failed. Changes are saved only in this browser for now.");
      if (showMessage) setMessage("Could not save to Supabase. Check the database setup SQL.");
      return;
    }
    lastSavedJson.current = json;
    lastRemoteUpdatedAt.current = savedAt;
    setCloudStatus(`Autosaved online · ${new Date().toLocaleTimeString()}`);
    if (showMessage) setMessage("Saved online now. Autosave will continue saving future changes automatically.");
  }

  useEffect(() => {
    loadFromCloud(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    setCloudStatus("Saving online...");
    const timer = window.setTimeout(() => saveToCloud(state, false), 900);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  useEffect(() => {
    const interval = window.setInterval(async () => {
      if (!hasLoadedCloud.current) return;
      const { data, error } = await supabase.from("leagues").select("state, updated_at").eq("id", LEAGUE_ID).maybeSingle();
      if (error || !data?.state || !data.updated_at) return;

      const remoteTime = new Date(data.updated_at).getTime();
      const localTime = lastRemoteUpdatedAt.current ? new Date(lastRemoteUpdatedAt.current).getTime() : 0;
      if (remoteTime > localTime + 1000) {
        const next = normalizeState(data.state);
        const nextJson = JSON.stringify(next);
        lastSavedJson.current = nextJson;
        lastRemoteUpdatedAt.current = data.updated_at;
        localStorage.setItem(STORAGE_KEY, nextJson);
        setState(next);
        setCloudStatus(`Loaded newer online changes · ${new Date(data.updated_at).toLocaleTimeString()}`);
      }
    }, 15000);

    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totals = useMemo(() => {
    return PREDICTORS.map((predictor) => {
      const daily = state.dailyGames.reduce((sum, game) => sum + dailyPoints(game, predictor), 0);
      const bracket = state.series.reduce((sum, series) => sum + seriesPoints(series, predictor, state.dailyGames), 0);
      const cup = state.actualCupWinner && state.cupPredictions[predictor] === state.actualCupWinner ? 10 : 0;
      return { predictor, daily, bracket, cup, total: daily + bracket + cup };
    });
  }, [state.dailyGames, state.series, state.cupPredictions, state.actualCupWinner]);

  const leader = totals[0].total === totals[1].total ? "Tied" : totals[0].total > totals[1].total ? totals[0].predictor : totals[1].predictor;

  const cupTeamOptions = useMemo(() => uniqueTeams(state.series.flatMap((item) => [item.teamA, item.teamB, item.actualWinner]).filter(Boolean)), [state.series]);

  const dates = useMemo(() => {
    const unique = Array.from(new Set([todayIso(), ...state.dailyGames.map((game) => game.date).filter(Boolean)]));
    return unique.sort((a, b) => a.localeCompare(b));
  }, [state.dailyGames]);

  const selectedDateGames = useMemo(() => {
    return state.dailyGames
      .filter((game) => game.date === state.selectedDate)
      .sort((a, b) => (a.startTimeUTC || "").localeCompare(b.startTimeUTC || "") || a.awayTeam.localeCompare(b.awayTeam));
  }, [state.dailyGames, state.selectedDate]);

  const selectedDateMissing = useMemo(() => {
    return PREDICTORS.map((predictor) => ({ predictor, missing: missingPredictionCount(selectedDateGames, predictor) }));
  }, [selectedDateGames]);

  const upcomingGames = useMemo(() => {
    const today = todayIso();
    return [...state.dailyGames]
      .filter((game) => game.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 4);
  }, [state.dailyGames]);

  function setNewGame(field: keyof AppState["newGame"], value: string) {
    setState((current) => ({ ...current, newGame: { ...current.newGame, [field]: value } }));
  }

  function addDailyGame(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const date = state.newGame.date.trim();
    const awayTeam = state.newGame.awayTeam.trim();
    const homeTeam = state.newGame.homeTeam.trim();

    if (!date || !awayTeam || !homeTeam) {
      setMessage("Please add date, away team and home team first.");
      return;
    }

    const newGame: DailyGame = {
      id: id(),
      date,
      startTimeUTC: state.newGame.startTimeUTC,
      awayTeam,
      homeTeam,
      actualOutcome: "",
      actualBestPlayer: "",
      actualWinnerTeam: "",
      awayScore: null,
      homeScore: null,
      gameState: "",
      predictions: {
        Kristaps: { ...emptyDaily },
        Ronalds: { ...emptyDaily }
      }
    };

    setState((current) => ({
      ...current,
      dailyGames: [newGame, ...current.dailyGames],
      newGame: { date: "", startTimeUTC: "", awayTeam: "", homeTeam: "" },
      selectedDate: date
    }));
    setMessage(`Added ${awayTeam} at ${homeTeam}.`);
  }


  async function importNhlSchedule() {
    const date = state.selectedDate || todayIso();
    setMessage(`Importing NHL games for ${prettyDate(date)}...`);
    try {
      const response = await fetch(`/api/nhl-schedule?date=${encodeURIComponent(date)}`, { cache: "no-store" });
      if (!response.ok) throw new Error(`NHL schedule request failed: ${response.status}`);
      const data = await response.json();
      const imported = extractScheduleGames(data, date);
      if (!imported.length) {
        setMessage(`No NHL games found for ${prettyDate(date)}.`);
        return;
      }
      setState((current) => {
        const existingKeys = new Set(current.dailyGames.map((game) => `${game.date}|${game.awayTeam}|${game.homeTeam}`.toLowerCase()));
        const freshGames = imported.filter((game) => !existingKeys.has(`${game.date}|${game.awayTeam}|${game.homeTeam}`.toLowerCase()));
        return { ...current, dailyGames: [...freshGames, ...current.dailyGames], selectedDate: date };
      });
      setMessage(`Imported ${imported.length} NHL game${imported.length === 1 ? "" : "s"} for ${prettyDate(date)}. Duplicate games are ignored.`);
    } catch (error) {
      setMessage("Could not import NHL schedule automatically. Check the date or add games manually.");
    }
  }



  async function updateNhlResults() {
    const date = state.selectedDate || todayIso();
    setMessage(`Updating NHL results and best players for ${prettyDate(date)}...`);
    try {
      const response = await fetch(`/api/nhl-results?date=${encodeURIComponent(date)}`, { cache: "no-store" });
      if (!response.ok) throw new Error(`NHL result request failed: ${response.status}`);
      const data = await response.json();
      const importedResults = Array.isArray(data?.games) ? data.games : [];
      if (!importedResults.length) {
        setMessage(`No NHL results found for ${prettyDate(date)}.`);
        return;
      }

      let updatedCount = 0;
      setState((current) => {
        const existing = [...current.dailyGames];
        for (const result of importedResults) {
          const matchIndex = existing.findIndex((game) => {
            const sameId = result.nhlGameId && game.nhlGameId && String(game.nhlGameId) === String(result.nhlGameId);
            const sameTeams = game.date === result.date && normalizeText(game.awayTeam) === normalizeText(result.awayTeam) && normalizeText(game.homeTeam) === normalizeText(result.homeTeam);
            return sameId || sameTeams;
          });
          if (matchIndex >= 0) {
            const game = existing[matchIndex];
            existing[matchIndex] = {
              ...game,
              nhlGameId: result.nhlGameId || game.nhlGameId,
              startTimeUTC: result.startTimeUTC || game.startTimeUTC || "",
              actualOutcome: result.actualOutcome || game.actualOutcome,
              actualBestPlayer: result.actualBestPlayer || game.actualBestPlayer,
              actualWinnerTeam: result.actualWinnerTeam || game.actualWinnerTeam || "",
              awayScore: result.awayScore ?? game.awayScore ?? null,
              homeScore: result.homeScore ?? game.homeScore ?? null,
              gameState: result.gameState || game.gameState || ""
            };
            if (result.actualOutcome || result.actualBestPlayer) updatedCount += 1;
          } else {
            existing.unshift({
              id: String(result.nhlGameId || id()),
              nhlGameId: result.nhlGameId ? String(result.nhlGameId) : undefined,
              date: result.date || date,
              awayTeam: result.awayTeam || "Away Team",
              homeTeam: result.homeTeam || "Home Team",
              actualOutcome: result.actualOutcome || "",
              actualBestPlayer: result.actualBestPlayer || "",
              actualWinnerTeam: result.actualWinnerTeam || "",
              awayScore: result.awayScore ?? null,
              homeScore: result.homeScore ?? null,
              gameState: result.gameState || "",
              predictions: { Kristaps: { ...emptyDaily }, Ronalds: { ...emptyDaily } }
            });
            if (result.actualOutcome || result.actualBestPlayer) updatedCount += 1;
          }
        }
        return { ...current, dailyGames: existing, selectedDate: date };
      });
      setMessage(`Updated ${updatedCount} finished game${updatedCount === 1 ? "" : "s"}. Predictions now score automatically.`);
    } catch {
      setMessage("Could not update NHL results automatically. The NHL data endpoint may be unavailable, so manual entry remains as backup.");
    }
  }

  async function importPlayoffGamesSinceStart() {
    const end = todayIso();
    const datesToImport = dateRange(PLAYOFF_IMPORT_START, end);
    setMessage(`Importing NHL games from ${PLAYOFF_IMPORT_START} to ${end}...`);
    try {
      const imported: DailyGame[] = [];
      for (const date of datesToImport) {
        const response = await fetch(`/api/nhl-schedule?date=${encodeURIComponent(date)}`, { cache: "no-store" });
        if (!response.ok) continue;
        const data = await response.json();
        imported.push(...extractScheduleGames(data, date));
      }
      setState((current) => {
        const existingKeys = new Set(current.dailyGames.map((game) => `${game.date}|${game.awayTeam}|${game.homeTeam}`.toLowerCase()));
        const freshGames = imported.filter((game) => !existingKeys.has(`${game.date}|${game.awayTeam}|${game.homeTeam}`.toLowerCase()));
        return { ...current, dailyGames: [...freshGames, ...current.dailyGames], selectedDate: PLAYOFF_IMPORT_START };
      });
      setMessage(`Imported ${imported.length} scheduled game entries from ${PLAYOFF_IMPORT_START}. Duplicate games are ignored.`);
    } catch {
      setMessage("Could not import the full playoff schedule automatically. Try importing individual dates or add games manually.");
    }
  }

  async function updateAllResultsSinceStart() {
    const end = todayIso();
    const datesToUpdate = dateRange(PLAYOFF_IMPORT_START, end);
    setMessage(`Updating results from ${PLAYOFF_IMPORT_START} to ${end}...`);
    try {
      const importedResults: any[] = [];
      for (const date of datesToUpdate) {
        const response = await fetch(`/api/nhl-results?date=${encodeURIComponent(date)}`, { cache: "no-store" });
        if (!response.ok) continue;
        const data = await response.json();
        if (Array.isArray(data?.games)) importedResults.push(...data.games);
      }
      let updatedCount = 0;
      setState((current) => {
        const existing = [...current.dailyGames];
        for (const result of importedResults) {
          const matchIndex = existing.findIndex((game) => {
            const sameId = result.nhlGameId && game.nhlGameId && String(game.nhlGameId) === String(result.nhlGameId);
            const sameTeams = game.date === result.date && normalizeText(game.awayTeam) === normalizeText(result.awayTeam) && normalizeText(game.homeTeam) === normalizeText(result.homeTeam);
            return sameId || sameTeams;
          });
          if (matchIndex >= 0) {
            const game = existing[matchIndex];
            existing[matchIndex] = {
              ...game,
              nhlGameId: result.nhlGameId || game.nhlGameId,
              startTimeUTC: result.startTimeUTC || game.startTimeUTC || "",
              actualOutcome: result.actualOutcome || game.actualOutcome,
              actualBestPlayer: result.actualBestPlayer || game.actualBestPlayer,
              actualWinnerTeam: result.actualWinnerTeam || game.actualWinnerTeam || "",
              awayScore: result.awayScore ?? game.awayScore ?? null,
              homeScore: result.homeScore ?? game.homeScore ?? null,
              gameState: result.gameState || game.gameState || ""
            };
            if (result.actualOutcome || result.actualBestPlayer) updatedCount += 1;
          } else {
            existing.unshift({
              id: String(result.nhlGameId || id()),
              nhlGameId: result.nhlGameId ? String(result.nhlGameId) : undefined,
              date: result.date || PLAYOFF_IMPORT_START,
              awayTeam: result.awayTeam || "Away Team",
              homeTeam: result.homeTeam || "Home Team",
              actualOutcome: result.actualOutcome || "",
              actualBestPlayer: result.actualBestPlayer || "",
              actualWinnerTeam: result.actualWinnerTeam || "",
              awayScore: result.awayScore ?? null,
              homeScore: result.homeScore ?? null,
              gameState: result.gameState || "",
              predictions: { Kristaps: { ...emptyDaily }, Ronalds: { ...emptyDaily } }
            });
            if (result.actualOutcome || result.actualBestPlayer) updatedCount += 1;
          }
        }
        return { ...current, dailyGames: existing, selectedDate: end };
      });
      setMessage(`Updated ${updatedCount} finished game entries since ${PLAYOFF_IMPORT_START}. Bracket series scores now update from daily results.`);
    } catch {
      setMessage("Could not update all results automatically. Try updating one date at a time.");
    }
  }

  function updateDailyGame(gameId: string, updater: (game: DailyGame) => DailyGame) {
    setState((current) => ({
      ...current,
      dailyGames: current.dailyGames.map((game) => (game.id === gameId ? updater(game) : game))
    }));
  }

  function removeDailyGame(gameId: string) {
    setState((current) => ({ ...current, dailyGames: current.dailyGames.filter((game) => game.id !== gameId) }));
    setMessage("Daily game removed.");
  }

  function updateSeries(seriesId: string, updater: (series: Series) => Series) {
    setState((current) => ({
      ...current,
      series: current.series.map((series) => (series.id === seriesId ? updater(series) : series))
    }));
  }

  function resetDemo() {
    const fresh = defaultState();
    setState(fresh);
    setMessage("Demo data restored.");
  }

  function clearAll() {
    setState({ dailyGames: [], series: initialSeries, cupPredictions: { Kristaps: "", Ronalds: "" }, actualCupWinner: "", newGame: { date: "", startTimeUTC: "", awayTeam: "", homeTeam: "" }, selectedDate: PLAYOFF_IMPORT_START });
    setMessage("Daily games cleared. Bracket placeholders restored.");
  }

  return (
    <main className="shell" id="dashboard">
      <aside className="sidebar">
        <div className="brand"><span className="nhlBadge">NHL</span><div><strong>NHL Iemetiens</strong><small>Prediction league</small></div></div>
        <nav>
          <a href="#dashboard">Dashboard</a>
          <a href="#daily">Daily Predictions</a>
          <a href="#cup-prediction">Cup Prediction</a>
          <a href="#bracket">Playoff Bracket</a>
          <a href="#standings">Standings</a>
          <a href="#rules">Rules</a>
        </nav>
        <div className="upcomingCard"><small>Upcoming games</small>{upcomingGames.length === 0 ? <p>No upcoming games added.</p> : upcomingGames.map((game) => <a key={game.id} href="#daily" onClick={() => setState((current) => ({ ...current, selectedDate: game.date }))}><b>{prettyDate(game.date)}</b><span>{game.awayTeam} at {game.homeTeam}</span></a>)}</div>
        <div className="statusCard"><small>Current leader</small><strong>{leader}</strong><p>{message}</p><p className="cloudStatus">{cloudStatus}</p></div>
      </aside>

      <section className="content">
        <header className="hero compactHero">
          <div><p className="eyebrow">Kristaps vs Ronalds</p><h1>NHL Iemetiens</h1></div>
        </header>

        <section className="scoreGrid" aria-label="Scoreboard">
          {totals.map((item) => <article className="scoreCard" key={item.predictor}><span>{item.predictor}</span><strong>{item.total}</strong><p>Daily: {item.daily} · Bracket: {item.bracket} · Cup: {item.cup}</p></article>)}
          <article className="scoreCard leader"><span>Leader</span><strong>{leader}</strong><p>Scores update automatically</p></article>
        </section>

        <section className="panel" id="daily">
          <div className="sectionHeader"><div><p className="eyebrow">Daily predictions</p><h2>Daily games and predictions</h2></div></div>

          <div className="dateControlRow">
            <label>Schedule date<input type="date" value={state.selectedDate} onChange={(e) => setState((current) => ({ ...current, selectedDate: e.target.value }))} /></label>
            <button className="primaryButton compactButton" type="button" onClick={updateNhlResults}>Update this date</button>
          </div>

          <div className="predictionWarningBar">
            {selectedDateMissing.map((item) => (
              <span key={item.predictor} className={item.missing ? "needsAttention" : "complete"}>
                <strong>{item.predictor}</strong>: {item.missing ? `${item.missing} missing prediction${item.missing === 1 ? "" : "s"}` : "all predictions completed"}
              </span>
            ))}
          </div>

          <MobileDailyWizard games={selectedDateGames} updateDailyGame={updateDailyGame} removeDailyGame={removeDailyGame} />

          <div className="dateSwitcher" aria-label="Daily game dates">
            {dates.map((date) => {
              const count = state.dailyGames.filter((game) => game.date === date).length;
              return (
                <button key={date} type="button" className={date === state.selectedDate ? "active" : ""} onClick={() => setState((current) => ({ ...current, selectedDate: date }))}>
                  <span>{isToday(date) ? "Today" : prettyDate(date)}</span>
                  <small>{count} game{count === 1 ? "" : "s"}</small>
                </button>
              );
            })}
          </div>

          <div className="dailyGrid">
            {selectedDateGames.length === 0 ? <p className="emptyState">No games entered for {isToday(state.selectedDate) ? "today" : prettyDate(state.selectedDate)}. Use the admin tools below if you need to add one manually.</p> : selectedDateGames.map((game) => <DailyGameCard key={game.id} game={game} updateDailyGame={updateDailyGame} removeDailyGame={removeDailyGame} />)}
          </div>

          <details className="adminTools">
            <summary>Admin tools: sync, import or add games manually</summary>
            <div className="adminToolsGrid">
              <div className="adminSyncBar">
                <div>
                  <strong>Online sync and reset tools</strong>
                  <p>Use these only when you need to force save/load or restore the shared demo data.</p>
                </div>
                <button type="button" className="primaryButton" onClick={() => saveToCloud(state, true)}>Save now</button>
                <button type="button" className="secondaryButton" onClick={() => loadFromCloud(true)}>Load latest</button>
                <button type="button" className="secondaryButton" onClick={resetDemo}>Restore demo</button>
                <button type="button" className="ghostButton" onClick={clearAll}>Clear daily games</button>
              </div>
              <div className="scheduleImportBar compactAdminBar">
                <label>Schedule date<input type="date" value={state.selectedDate} onChange={(e) => setState((current) => ({ ...current, selectedDate: e.target.value }))} /></label>
                <button className="secondaryButton importButton" type="button" onClick={importNhlSchedule}>Import date</button>
                <button className="primaryButton importButton" type="button" onClick={updateNhlResults}>Update date</button>
                <button className="secondaryButton importButton" type="button" onClick={importPlayoffGamesSinceStart}>Import Apr 18+</button>
                <button className="primaryButton importButton" type="button" onClick={updateAllResultsSinceStart}>Update Apr 18+</button>
                <p>Use this only to import or update NHL data. Daily predictions above remain the main area for colleagues.</p>
              </div>
              <form className="addGameForm compactAddForm" onSubmit={addDailyGame}>
                <label>Date<input type="date" value={state.newGame.date} onChange={(e) => setNewGame("date", e.target.value)} /></label>
                <label>Start time (optional)<input type="datetime-local" value={state.newGame.startTimeUTC ? state.newGame.startTimeUTC.slice(0,16) : ""} onChange={(e) => setNewGame("startTimeUTC", e.target.value ? new Date(e.target.value).toISOString() : "")} /></label>
                <label>Away team<input value={state.newGame.awayTeam} placeholder="e.g. Edmonton Oilers" onChange={(e) => setNewGame("awayTeam", e.target.value)} /></label>
                <label>Home team<input value={state.newGame.homeTeam} placeholder="e.g. Florida Panthers" onChange={(e) => setNewGame("homeTeam", e.target.value)} /></label>
                <button className="primaryButton" type="submit">+ Add game</button>
              </form>
            </div>
          </details>
        </section>

        <section className="panel cupPanel" id="cup-prediction">
          <div className="sectionHeader"><div><p className="eyebrow">Stanley Cup prediction</p><h2>Who wins the Cup?</h2><p className="muted">Correct Stanley Cup champion prediction gives 10 points.</p></div></div>
          <CupPredictionBar options={cupTeamOptions} cupPredictions={state.cupPredictions} actualCupWinner={state.actualCupWinner} setCupPredictions={(cupPredictions) => setState((current) => ({ ...current, cupPredictions }))} setActualCupWinner={(actualCupWinner) => setState((current) => ({ ...current, actualCupWinner }))} />
        </section>

        <section className="panel bracketPanel" id="bracket">
          <div className="sectionHeader bracketHeader">
            <div><p className="eyebrow">Playoff bracket</p><h2>Connected bracket predictions</h2><p className="muted">Type first-round teams directly in the bracket. Later rounds use dropdowns. Series scores, winners and total games are calculated automatically from daily game results when the two teams match.</p></div>
            <button className="secondaryButton bracketFullButton" type="button" onClick={() => setIsBracketFullscreen(true)}>Open full-page bracket</button>
          </div>
          <CleanBracket series={state.series} dailyGames={state.dailyGames} updateSeries={updateSeries} />
        </section>

        {isBracketFullscreen ? (
          <div className="bracketFullscreenOverlay" role="dialog" aria-modal="true" aria-label="Full-page playoff bracket">
            <div className="bracketFullscreenHeader">
              <div>
                <p className="eyebrow">Full-page playoff bracket</p>
                <h2>Playoff bracket</h2>
                <p className="muted">Same editable bracket, expanded to use the full screen.</p>
              </div>
              <button className="secondaryButton" type="button" onClick={() => setIsBracketFullscreen(false)}>Close bracket</button>
            </div>
            <CleanBracket series={state.series} dailyGames={state.dailyGames} updateSeries={updateSeries} />
          </div>
        ) : null}

        <section className="panel" id="standings">
          <div className="sectionHeader"><div><p className="eyebrow">Standings</p><h2>Points breakdown</h2></div></div>
          <Standings totals={totals} dailyGames={state.dailyGames} series={state.series} />
        </section>

        <section className="panel" id="rules">
          <div className="sectionHeader"><div><p className="eyebrow">Rules</p><h2>Scoring system</h2></div></div>
          <div className="rulesGrid">
            <div><strong>Daily game outcome</strong><span>1 point</span><small>Away win, home win or overtime</small></div>
            <div><strong>Best player in daily game</strong><span>1 point</span><small>Surname or initial+surname match</small></div>
            <div><strong>Playoff series winner</strong><span>2 points</span><small>Correct advancing team</small></div>
            <div><strong>Correct number of games</strong><span>1 point</span><small>4, 5, 6 or 7 games</small></div>
            <div><strong>Stanley Cup champion</strong><span>10 points</span><small>Correct Cup winner prediction</small></div>
          </div>
        </section>
      </section>
    </main>
  );
}


function playerOptionMatches(option: PlayerOption, value: string) {
  if (!value) return false;
  return playerKey(option.value) === playerKey(value) || surnameKey(option.value) === surnameKey(value) || playerKey(option.fullName) === playerKey(value);
}

function PlayerPicker({ value, onChange, disabled, options, placeholder }: { value: string; onChange: (value: string) => void; disabled?: boolean; options: PlayerOption[]; placeholder: string }) {
  const hasCurrent = Boolean(value && !options.some((option) => playerOptionMatches(option, value)));
  const injured = options.filter((option) => option.injured).slice(0, 5);
  return (
    <div className="playerPicker">
      <select disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{placeholder}</option>
        {hasCurrent ? <option value={value}>{value} · manual entry</option> : null}
        {options.map((option) => (
          <option key={`${option.team}-${option.value}-${option.points}`} value={option.value} disabled={option.injured}>
            {option.injured ? "⚕ " : ""}{option.label}
          </option>
        ))}
      </select>
      {options.length ? <small className="playerHint">Sorted by playoff points: goals + assists. Injured/unavailable players are shown with ⚕ and disabled when detected.</small> : <small className="playerHint">Loading player list, or type manually if unavailable.</small>}
      {injured.length ? (
        <div className="injuryList">
          {injured.map((player) => <span key={`${player.team}-${player.value}`}><s>{player.value}</s>{player.injuryNote ? ` · ${player.injuryNote}` : " · injured/unavailable"}</span>)}
        </div>
      ) : null}
    </div>
  );
}

function DailyGameCard({ game, updateDailyGame, removeDailyGame }: { game: DailyGame; updateDailyGame: (id: string, updater: (game: DailyGame) => DailyGame) => void; removeDailyGame: (id: string) => void }) {
  const locked = isGameLocked(game);
  const [playerOptions, setPlayerOptions] = useState<PlayerOption[]>([]);
  const [playerStatus, setPlayerStatus] = useState("Loading player list…");

  useEffect(() => {
    let cancelled = false;
    async function loadPlayers() {
      if (!game.awayTeam || !game.homeTeam) {
        setPlayerOptions([]);
        setPlayerStatus("Add both teams to load player dropdowns.");
        return;
      }
      setPlayerStatus("Loading player list…");
      try {
        const params = new URLSearchParams({ awayTeam: game.awayTeam, homeTeam: game.homeTeam, date: game.date || "" });
        const response = await fetch(`/api/nhl-players?${params.toString()}`, { cache: "no-store" });
        const data = await response.json();
        if (cancelled) return;
        const players = Array.isArray(data?.players) ? data.players : [];
        setPlayerOptions(players);
        setPlayerStatus(players.length ? `Player list loaded (${players.length})` : "Player list unavailable. You can still type/select manually.");
      } catch {
        if (!cancelled) {
          setPlayerOptions([]);
          setPlayerStatus("Player list unavailable. You can still type/select manually.");
        }
      }
    }
    loadPlayers();
    return () => { cancelled = true; };
  }, [game.awayTeam, game.homeTeam, game.date]);

  return (
    <article className={`dailyCard ${isToday(game.date) ? "todayGame" : ""} ${locked ? "lockedGame" : ""}`}>
      <div className="dailyTop">
        <div><span className="dateBadge">{isToday(game.date) ? "Today" : prettyDate(game.date)}</span><span className={`lockBadge ${locked ? "locked" : "open"}`}>{locked ? "Predictions locked" : "Predictions open"}</span><h3>{game.awayTeam} <em>at</em> {game.homeTeam}</h3><p className="gameMeta">Start: {gameTimeLabel(game)}</p></div>
        <button type="button" className="dangerButton" onClick={() => removeDailyGame(game.id)}>Remove</button>
      </div>
      {(game.awayScore !== null && game.awayScore !== undefined && game.homeScore !== null && game.homeScore !== undefined) || game.gameState ? <div className="autoResultPill"><strong>{game.awayScore ?? "-"} : {game.homeScore ?? "-"}</strong><span>{game.gameState || "NHL result"}</span>{game.nhlGameId ? <small>NHL game ID: {game.nhlGameId}</small> : null}</div> : null}

      <div className="playerSourceNote">{playerStatus}</div>

      <div className="gameEditBox">
        <label>Date<input type="date" value={game.date} onChange={(e) => updateDailyGame(game.id, (current) => ({ ...current, date: e.target.value }))} /></label>
        <label>Start time<input type="datetime-local" value={game.startTimeUTC ? game.startTimeUTC.slice(0,16) : ""} onChange={(e) => updateDailyGame(game.id, (current) => ({ ...current, startTimeUTC: e.target.value ? new Date(e.target.value).toISOString() : "" }))} /></label>
        <label>Away team<input value={game.awayTeam} onChange={(e) => updateDailyGame(game.id, (current) => ({ ...current, awayTeam: e.target.value }))} /></label>
        <label>Home team<input value={game.homeTeam} onChange={(e) => updateDailyGame(game.id, (current) => ({ ...current, homeTeam: e.target.value }))} /></label>
      </div>

      <div className="actualBox threeFields">
        <label>Actual prediction result<select value={game.actualOutcome} onChange={(e) => updateDailyGame(game.id, (current) => ({ ...current, actualOutcome: e.target.value as Outcome }))}><option value="">Not set</option><option value="Away">{game.awayTeam} win</option><option value="Home">{game.homeTeam} win</option><option value="OT">Game goes to overtime</option></select></label>
        <label>Actual winning team<select value={game.actualWinnerTeam || ""} onChange={(e) => updateDailyGame(game.id, (current) => ({ ...current, actualWinnerTeam: e.target.value }))}><option value="">Auto / not set</option><option value={game.awayTeam}>{game.awayTeam}</option><option value={game.homeTeam}>{game.homeTeam}</option></select></label>
        <label>Actual best player<PlayerPicker value={game.actualBestPlayer} placeholder="Select actual best player" options={playerOptions} onChange={(value) => updateDailyGame(game.id, (current) => ({ ...current, actualBestPlayer: value }))} /></label>
      </div>

      <div className="predictionRows">
        {PREDICTORS.map((predictor) => {
          const pick = game.predictions[predictor];
          const points = dailyBreakdown(game, predictor);
          return (
            <div className="predictionRow" key={predictor}>
              <strong>{predictor}</strong>
              <label>Outcome prediction<select disabled={locked} value={pick.outcome} onChange={(e) => updateDailyGame(game.id, (current) => ({ ...current, predictions: { ...current.predictions, [predictor]: { ...current.predictions[predictor], outcome: e.target.value as Outcome } } }))}><option value="">Choose</option><option value="Away">{game.awayTeam} win</option><option value="Home">{game.homeTeam} win</option><option value="OT">Game goes to overtime</option></select></label>
              <label>Best player prediction<PlayerPicker disabled={locked} value={pick.bestPlayer} placeholder="Select best player" options={playerOptions} onChange={(value) => updateDailyGame(game.id, (current) => ({ ...current, predictions: { ...current.predictions, [predictor]: { ...current.predictions[predictor], bestPlayer: value } } }))} /></label>
              <div className="points"><b>{points.total}</b><span>{points.outcome} outcome · {points.player} player</span></div>
            </div>
          );
        })}
      </div>

      <p className="summary">Actual: <strong>{outcomeLabel(game, game.actualOutcome)}</strong>{game.actualWinnerTeam ? <> · Winner: <strong>{game.actualWinnerTeam}</strong></> : null}{game.actualBestPlayer ? <> · Best player: <strong>{game.actualBestPlayer}</strong></> : null}</p>
    </article>
  );
}

function MobileDailyWizard({ games, updateDailyGame, removeDailyGame }: { games: DailyGame[]; updateDailyGame: (id: string, updater: (game: DailyGame) => DailyGame) => void; removeDailyGame: (id: string) => void }) {
  const [index, setIndex] = useState(0);
  useEffect(() => { setIndex(0); }, [games.map((game) => game.id).join("|")]);
  if (!games.length) return null;
  const safeIndex = Math.min(index, games.length - 1);
  const game = games[safeIndex];
  return (
    <div className="mobileWizard">
      <div className="mobileWizardTop">
        <strong>Mobile quick picks</strong>
        <span>Game {safeIndex + 1} of {games.length}</span>
      </div>
      <DailyGameCard game={game} updateDailyGame={updateDailyGame} removeDailyGame={removeDailyGame} />
      <div className="mobileWizardNav">
        <button type="button" className="secondaryButton" disabled={safeIndex === 0} onClick={() => setIndex((value) => Math.max(0, value - 1))}>Previous game</button>
        <button type="button" className="primaryButton" disabled={safeIndex >= games.length - 1} onClick={() => setIndex((value) => Math.min(games.length - 1, value + 1))}>Next game</button>
      </div>
    </div>
  );
}

function BracketSetupTable({ series, updateSeries }: { series: Series[]; updateSeries: (id: string, updater: (series: Series) => Series) => void }) {
  const setupSeries = [...series].sort((a, b) => `${a.conference}-${a.round}-${a.slot}`.localeCompare(`${b.conference}-${b.round}-${b.slot}`));
  return (
    <div className="setupTableWrap">
      <table className="setupTable">
        <thead><tr><th>Section</th><th>Series</th><th>Team 1 / qualifier</th><th>Team 2 / qualifier</th></tr></thead>
        <tbody>
          {setupSeries.map((item) => {
            const options = qualifierOptions(series, item);
            const editableFirstRound = item.round === "First Round";
            return (
              <tr key={item.id}>
                <td>{item.conference}</td>
                <td>{item.round} {item.slot}</td>
                <td>{editableFirstRound ? <input value={item.teamA} onChange={(e) => updateSeries(item.id, (current) => ({ ...current, teamA: e.target.value }))} /> : <select value={item.teamA} onChange={(e) => updateSeries(item.id, (current) => ({ ...current, teamA: e.target.value }))}><option value="">Select qualifier</option>{options.map((team) => <option key={team} value={team}>{team}</option>)}</select>}</td>
                <td>{editableFirstRound ? <input value={item.teamB} onChange={(e) => updateSeries(item.id, (current) => ({ ...current, teamB: e.target.value }))} /> : <select value={item.teamB} onChange={(e) => updateSeries(item.id, (current) => ({ ...current, teamB: e.target.value }))}><option value="">Select qualifier</option>{options.map((team) => <option key={team} value={team}>{team}</option>)}</select>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function CleanBracket({ series, dailyGames, updateSeries }: { series: Series[]; dailyGames: DailyGame[]; updateSeries: (id: string, updater: (series: Series) => Series) => void }) {
  const west1 = byRound(series, "West", "First Round");
  const west2 = byRound(series, "West", "Second Round");
  const westFinal = byRound(series, "West", "Conference Final");
  const cup = byRound(series, "Final", "Stanley Cup Final");
  const eastFinal = byRound(series, "East", "Conference Final");
  const east2 = byRound(series, "East", "Second Round");
  const east1 = byRound(series, "East", "First Round");

  return (
    <div className="bracketScroll">
      <div className="bracketCanvas connected">
        <BracketColumn title="West First Round" allSeries={series} dailyGames={dailyGames} items={west1} updateSeries={updateSeries} />
        <BracketColumn title="West Second Round" allSeries={series} dailyGames={dailyGames} items={west2} updateSeries={updateSeries} level="round2" />
        <BracketColumn title="West Final" allSeries={series} dailyGames={dailyGames} items={westFinal} updateSeries={updateSeries} level="final" />
        <BracketColumn title="Stanley Cup Final" allSeries={series} dailyGames={dailyGames} items={cup} updateSeries={updateSeries} level="cup" />
        <BracketColumn title="East Final" allSeries={series} dailyGames={dailyGames} items={eastFinal} updateSeries={updateSeries} level="final" />
        <BracketColumn title="East Second Round" allSeries={series} dailyGames={dailyGames} items={east2} updateSeries={updateSeries} level="round2" />
        <BracketColumn title="East First Round" allSeries={series} dailyGames={dailyGames} items={east1} updateSeries={updateSeries} />
      </div>
    </div>
  );
}

function BracketColumn({ title, allSeries, dailyGames, items, updateSeries, level }: { title: string; allSeries: Series[]; dailyGames: DailyGame[]; items: Series[]; updateSeries: (id: string, updater: (series: Series) => Series) => void; level?: "round2" | "final" | "cup" }) {
  return <div className={`bracketColumn ${level || "round1"}`}><h3>{title}</h3>{items.map((item) => <SeriesCard key={item.id} allSeries={allSeries} dailyGames={dailyGames} item={item} updateSeries={updateSeries} />)}</div>;
}

function SeriesCard({ allSeries, dailyGames, item, updateSeries }: { allSeries: Series[]; dailyGames: DailyGame[]; item: Series; updateSeries: (id: string, updater: (series: Series) => Series) => void }) {
  const teams = seriesTeams(item);
  const options = qualifierOptions(allSeries, item);
  const firstRound = item.round === "First Round";
  const live = seriesLiveResult(item, dailyGames);
  return (
    <article className="seriesCard">
      <div className="seriesTeams">
        {firstRound ? <input value={item.teamA} aria-label="Team one" onChange={(e) => updateSeries(item.id, (current) => ({ ...current, teamA: e.target.value }))} /> : <select value={item.teamA} aria-label="Team one qualifier" onChange={(e) => updateSeries(item.id, (current) => ({ ...current, teamA: e.target.value }))}><option value="">Select qualifier</option>{options.map((team) => <option key={team} value={team}>{team}</option>)}</select>}
        {firstRound ? <input value={item.teamB} aria-label="Team two" onChange={(e) => updateSeries(item.id, (current) => ({ ...current, teamB: e.target.value }))} /> : <select value={item.teamB} aria-label="Team two qualifier" onChange={(e) => updateSeries(item.id, (current) => ({ ...current, teamB: e.target.value }))}><option value="">Select qualifier</option>{options.map((team) => <option key={team} value={team}>{team}</option>)}</select>}
      </div>

      <div className="seriesLiveScore autoSeriesScore">
        <strong>{live.scoreA} - {live.scoreB}</strong>
        <span>{item.teamA || "Team A"} vs {item.teamB || "Team B"}</span>
        <small>{live.derivedWinner ? `Winner: ${live.derivedWinner} · ${live.totalGames} games` : live.leader ? `Leader: ${live.leader} · ${live.totalGames} games played` : live.totalGames ? `${live.totalGames} games played` : "No linked daily results yet"}</small>
        <div className="seriesDots" aria-label="Series progress">
          {[1,2,3,4].map((n) => <span key={`a-${n}`} className={n <= live.scoreA ? "won" : ""} />)}
          <em />
          {[1,2,3,4].map((n) => <span key={`b-${n}`} className={n <= live.scoreB ? "won" : ""} />)}
        </div>
      </div>

      <div className="predictorPicks">
        {PREDICTORS.map((predictor) => {
          const pick = item.predictions[predictor];
          const points = seriesBreakdown(item, predictor, dailyGames);
          return (
            <div className="bracketPick" key={predictor}>
              <strong>{predictor}</strong>
              <label>Winner<select value={pick.winner} onChange={(e) => updateSeries(item.id, (current) => ({ ...current, predictions: { ...current.predictions, [predictor]: { ...current.predictions[predictor], winner: e.target.value } } }))}><option value="">Choose</option>{teams.map((team) => <option key={team} value={team}>{team}</option>)}</select></label>
              <label>Games<select value={pick.games} onChange={(e) => updateSeries(item.id, (current) => ({ ...current, predictions: { ...current.predictions, [predictor]: { ...current.predictions[predictor], games: e.target.value } } }))}><option value="">-</option>{[4, 5, 6, 7].map((n) => <option key={n} value={String(n)}>{n}</option>)}</select></label>
              <span className="miniPoints">{points.total}/3</span>
            </div>
          );
        })}
      </div>
    </article>
  );
}


function CupPredictionBar({
  options,
  cupPredictions,
  actualCupWinner,
  setCupPredictions,
  setActualCupWinner
}: {
  options: string[];
  cupPredictions: Record<Predictor, string>;
  actualCupWinner: string;
  setCupPredictions: (value: Record<Predictor, string>) => void;
  setActualCupWinner: (value: string) => void;
}) {
  const allOptions = uniqueTeams([...options, actualCupWinner, ...Object.values(cupPredictions)]);
  return (
    <div className="cupPredictionBar">
      {PREDICTORS.map((predictor) => {
        const correct = actualCupWinner && cupPredictions[predictor] === actualCupWinner;
        return (
          <div className={`cupPick ${correct ? "correct" : ""}`} key={predictor}>
            <strong>{predictor}</strong>
            <label>Predicted champion<select value={cupPredictions[predictor]} onChange={(e) => setCupPredictions({ ...cupPredictions, [predictor]: e.target.value })}><option value="">Choose Cup winner</option>{allOptions.map((team) => <option key={team} value={team}>{team}</option>)}</select></label>
            <span>{correct ? "+10 pts" : actualCupWinner ? "0 pts" : "Pending"}</span>
          </div>
        );
      })}
      <div className="cupPick actual">
        <strong>Actual</strong>
        <label>Stanley Cup winner<select value={actualCupWinner} onChange={(e) => setActualCupWinner(e.target.value)}><option value="">Not decided</option>{allOptions.map((team) => <option key={team} value={team}>{team}</option>)}</select></label>
        <span>10 point bonus</span>
      </div>
    </div>
  );
}

function Standings({ totals, dailyGames, series }: { totals: { predictor: Predictor; daily: number; bracket: number; cup: number; total: number }[]; dailyGames: DailyGame[]; series: Series[] }) {
  const completedDaily = dailyGames.filter((game) => game.actualOutcome || game.actualBestPlayer || winnerTeam(game)).length;
  const completedSeries = series.filter((item) => seriesLiveResult(item, dailyGames).derivedWinner).length;
  return (
    <div className="standingsGrid breakdownStandings">
      {totals.map((item) => {
        const possibleDaily = completedDaily * 2;
        const possibleBracket = completedSeries * 3;
        const dailyRate = possibleDaily ? Math.round((item.daily / possibleDaily) * 100) : 0;
        return (
          <article className="standingCard" key={item.predictor}>
            <h3>{item.predictor}</h3>
            <strong>{item.total} pts</strong>
            <div className="breakdownRows">
              <p><span>Daily winners + players</span><b>{item.daily} pts</b></p>
              <p><span>Playoff bracket</span><b>{item.bracket} pts</b></p>
              <p><span>Stanley Cup bonus</span><b>{item.cup} pts</b></p>
              <p><span>Daily hit rate</span><b>{dailyRate}%</b></p>
            </div>
          </article>
        );
      })}
      <article className="standingCard details"><h3>Progress</h3><strong>{dailyGames.length}</strong><p>Daily games entered</p><p>{completedDaily} daily games with results</p><p>{completedSeries} completed playoff series</p></article>
    </div>
  );
}
