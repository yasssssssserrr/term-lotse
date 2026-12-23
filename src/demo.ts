// Mini dictionary in the MedDRA file layout: ordinary medical words with made-up codes (9…), grouping and SMQs. No MedDRA data.
import { makeRelease, type Release } from "./dictionary.ts";

type Names = [de: string, en: string];
const SOCS: Record<string, Names> = {
  "90000001": ["Demo-Organklasse Nerven", "Demo organ class nerves"],
  "90000002": ["Demo-Organklasse Herz und Gefäße", "Demo organ class heart and vessels"],
  "90000003": ["Demo-Organklasse Verdauung", "Demo organ class digestion"],
  "90000004": ["Demo-Organklasse Haut", "Demo organ class skin"],
};
const HLGTS: Record<string, Names> = {
  "90000101": ["Demo-Gruppe Schmerz und Schwindel", "Demo group pain and dizziness"],
  "90000102": ["Demo-Gruppe Durchblutung", "Demo group blood flow"],
  "90000103": ["Demo-Gruppe Magen und Darm", "Demo group stomach and bowel"],
  "90000104": ["Demo-Gruppe Hautreaktionen", "Demo group skin reactions"],
};
const HLTS: Record<string, Names> = {
  "90000201": ["Demo-Untergruppe Kopfschmerzen", "Demo subgroup headaches"],
  "90000202": ["Demo-Untergruppe Schwindel", "Demo subgroup dizziness"],
  "90000203": ["Demo-Untergruppe Infarkte", "Demo subgroup infarctions"],
  "90000204": ["Demo-Untergruppe Beschwerden", "Demo subgroup complaints"],
  "90000205": ["Demo-Untergruppe Ausschläge", "Demo subgroup rashes"],
};
// first path is the primary one: [hlt, hlgt, soc]
const NERVE_HEAD = ["90000201", "90000101", "90000001"];
const NERVE_DIZZY = ["90000202", "90000101", "90000001"];
const HEART = ["90000203", "90000102", "90000002"];
const GUT = ["90000204", "90000103", "90000003"];
const SKIN = ["90000205", "90000104", "90000004"];
interface DemoPt {
  code: string;
  names: Names;
  paths: string[][];
  llts?: [code: string, de: string, en: string, current?: "N"][];
}
const PTS: DemoPt[] = [
  { code: "90001001", names: ["Kopfschmerz", "Headache"], paths: [NERVE_HEAD], llts: [["90002001", "Pochender Kopfschmerz", "Throbbing headache"], ["90002002", "Kopfweh NNB", "Head ache NOS", "N"]] },
  { code: "90001002", names: ["Migräne", "Migraine"], paths: [NERVE_HEAD, HEART], llts: [["90002003", "Migräneanfall", "Migraine attack"]] },
  { code: "90001003", names: ["Schwindelgefühl", "Dizziness"], paths: [NERVE_DIZZY], llts: [["90002004", "Kreislaufstörung", "Light-headed feeling"]] },
  { code: "90001004", names: ["Myokardinfarkt", "Myocardial infarction"], paths: [HEART], llts: [["90002005", "Akuter Myokardinfarkt", "Acute myocardial infarction"]] },
  { code: "90001005", names: ["Kreislaufkollaps", "Circulatory collapse"], paths: [HEART, NERVE_DIZZY], llts: [["90002006", "Kreislaufstörung", "Circulatory disorder"]] },
  { code: "90001006", names: ["Übelkeit", "Nausea"], paths: [GUT], llts: [["90002007", "Morgendliche Übelkeit", "Morning nausea"]] },
  { code: "90001007", names: ["Diarrhoe", "Diarrhoea"], paths: [GUT], llts: [["90002008", "Wässrige Diarrhoe", "Watery diarrhoea"]] },
  { code: "90001008", names: ["Abdominalschmerz", "Abdominal pain"], paths: [GUT] },
  { code: "90001009", names: ["Ausschlag", "Rash"], paths: [SKIN], llts: [["90002009", "Juckender Ausschlag", "Itchy rash"]] },
  { code: "90001010", names: ["Pruritus", "Pruritus"], paths: [SKIN] },
];
const SMQS: { code: string; names: Names; level: number; text: Names }[] = [
  { code: "90009001", names: ["Demo-SMQ Herz und Kreislauf", "Demo SMQ heart and circulation"], level: 1, text: ["Erfundene Suchabfrage zur Vorführung.", "Invented query for demonstration."] },
  { code: "90009002", names: ["Demo-SMQ Infarkte", "Demo SMQ infarctions"], level: 2, text: ["Erfundene untergeordnete Suchabfrage.", "Invented subordinate query."] },
];
// smq, term, level (0 SMQ, 4 PT, 5 LLT), scope (0 child, 1 broad, 2 narrow), status
const CONTENT = [
  ["90009001", "90009002", "0", "0", "A"],
  ["90009001", "90001005", "4", "2", "A"],
  ["90009001", "90001003", "4", "1", "A"],
  ["90009002", "90001004", "4", "2", "A"],
  ["90009002", "90002002", "5", "1", "I"],
];

export const DEMO_VERSION = "Demo";

export function demoFiles(lang: "de" | "en"): Record<string, string> {
  const n = lang === "de" ? 0 : 1;
  const lines = (rows: (string | number)[][]) => rows.map((r) => r.join("$") + "$\r\n").join("");
  return {
    "meddra_release.asc": lines([[DEMO_VERSION, lang === "de" ? "German" : "English", "", "", ""]]),
    "intl_ord.asc": lines(Object.keys(SOCS).map((c, i) => [i + 1, c])),
    "mdhier.asc": lines(
      PTS.flatMap((p) =>
        p.paths.map(([hlt, hlgt, soc], i) => [p.code, hlt!, hlgt!, soc!, p.names[n]!, HLTS[hlt!]![n]!, HLGTS[hlgt!]![n]!, SOCS[soc!]![n]!, "Demo", "", p.paths[0]![2]!, i === 0 ? "Y" : "N"]),
      ),
    ),
    "llt.asc": lines(
      PTS.flatMap((p) =>
        [[p.code, ...p.names] as [string, string, string], ...(p.llts ?? [])].map((l) => [l[0], l[1 + n]!, p.code, "", "", "", "", "", "", l[3] ?? "Y", ""]),
      ),
    ),
    "smq_list.asc": lines(SMQS.map((s) => [s.code, s.names[n]!, s.level, s.text[n]!, "", "", DEMO_VERSION, "A", "N"])),
    "smq_content.asc": lines(CONTENT.map(([smq, term, level, scope, status]) => [smq!, term!, level!, scope!, "A", 0, status!, DEMO_VERSION, DEMO_VERSION])),
  };
}

export const demoReleases = (): Release[] => (["de", "en"] as const).map((l) => makeRelease(`Demo ${l}`, demoFiles(l), "UTF-8"));

export const DEMO_LISTING = [
  "USUBJID;AETERM;AESTDTC",
  "DEMO-001;Kopfschmerz;2026-01-04",
  "DEMO-001;Übelkeit;2026-01-05",
  "DEMO-002;starke Kopfschmerzen seit gestern;2026-01-09",
  "DEMO-002;Kreislaufstörung;2026-01-11",
  "DEMO-003;Herzinfarkt;2026-02-02",
  "DEMO-003;Migrene;2026-02-03",
  "DEMO-004;Kopfweh NNB;2026-02-10",
  "DEMO-004;Übelkeit;2026-02-12",
  "DEMO-005;Fahrradsturz;2026-02-15",
].join("\r\n");
