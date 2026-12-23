// Everyday words -> medical wording. Self-compiled pairs without codes; no MedDRA file was used.
// Targets are worded the way a coding dictionary is likely to name the term and only count when the loaded dictionary contains them.
import { fold } from "./text.ts";

const PAIRS: [string, ...string[]][] = [
  // German
  ["Herzinfarkt", "Myokardinfarkt"], ["Schlaganfall", "Apoplex", "Zerebrovaskulärer Insult", "Hirninfarkt"], ["Bluthochdruck", "Hypertonie"],
  ["hoher Blutdruck", "Hypertonie"], ["niedriger Blutdruck", "Hypotonie"], ["Zuckerkrankheit", "Diabetes mellitus"], ["Zucker", "Diabetes mellitus"],
  ["Unterzucker", "Hypoglykämie"], ["Unterzuckerung", "Hypoglykämie"], ["Überzuckerung", "Hyperglykämie"], ["Kopfweh", "Kopfschmerz", "Kopfschmerzen"],
  ["Bauchweh", "Bauchschmerz", "Abdominalschmerz"], ["Bauchschmerzen", "Abdominalschmerz"], ["Halsweh", "Halsschmerzen", "Schmerzen im Oropharynx"],
  ["Brustschmerzen", "Brustkorbschmerz", "Thoraxschmerz"], ["Atemnot", "Dyspnoe"], ["Luftnot", "Dyspnoe"], ["Kurzatmigkeit", "Dyspnoe"],
  ["Durchfall", "Diarrhoe", "Diarrhö"], ["Verstopfung", "Obstipation"], ["Brechreiz", "Übelkeit"], ["Sodbrennen", "Dyspepsie", "Gastroösophageale Refluxerkrankung"],
  ["Juckreiz", "Pruritus"], ["Hautausschlag", "Ausschlag", "Exanthem"], ["Nesselsucht", "Urtikaria"], ["Haarausfall", "Alopezie"], ["Gürtelrose", "Herpes zoster"],
  ["Fieber", "Pyrexie"], ["Müdigkeit", "Ermüdung", "Fatigue"], ["Schlaflosigkeit", "Insomnie"], ["Schwindel", "Schwindelgefühl", "Vertigo"], ["Ohnmacht", "Synkope"],
  ["Krampfanfall", "Anfall", "Konvulsion"], ["Nasenbluten", "Epistaxis"], ["Schnupfen", "Rhinitis", "Rhinorrhoe"], ["Erkältung", "Nasopharyngitis"], ["Grippe", "Influenza"],
  ["Lungenentzündung", "Pneumonie"], ["Blutvergiftung", "Sepsis"], ["Leberentzündung", "Hepatitis"], ["Gelbsucht", "Ikterus"], ["Nierenversagen", "Nierenschädigung", "Niereninsuffizienz"],
  ["Blasenentzündung", "Zystitis"], ["Harnwegsinfekt", "Harnwegsinfektion"], ["Blutarmut", "Anämie"], ["Blutgerinnsel", "Thrombose"], ["Lungenembolie", "Pulmonalembolie"],
  ["Herzrasen", "Tachykardie", "Palpitationen"], ["Herzklopfen", "Palpitationen"], ["Herzschwäche", "Herzinsuffizienz"], ["Gelenkschmerzen", "Arthralgie"],
  ["Muskelschmerzen", "Myalgie"], ["Muskelkrämpfe", "Muskelspasmen"], ["Wassereinlagerung", "Ödem"], ["Schwellung der Beine", "Ödem peripher"], ["Magersucht", "Anorexia nervosa"],
  ["Appetitlosigkeit", "Appetit vermindert"], ["Knochenbruch", "Fraktur"], ["Zittern", "Tremor"], ["Grauer Star", "Katarakt"], ["Grüner Star", "Glaukom"],
  // English
  ["heart attack", "Myocardial infarction"], ["stroke", "Cerebrovascular accident"], ["high blood pressure", "Hypertension"], ["low blood pressure", "Hypotension"],
  ["shortness of breath", "Dyspnoea"], ["itching", "Pruritus"], ["hives", "Urticaria"], ["hair loss", "Alopecia"], ["fever", "Pyrexia"], ["nosebleed", "Epistaxis"],
  ["stomach ache", "Abdominal pain"], ["belly pain", "Abdominal pain"], ["low blood sugar", "Hypoglycaemia"], ["high blood sugar", "Hyperglycaemia"], ["common cold", "Nasopharyngitis"],
  ["flu", "Influenza"], ["shingles", "Herpes zoster"], ["fainting", "Syncope"], ["sleeplessness", "Insomnia"], ["joint pain", "Arthralgia"], ["muscle pain", "Myalgia"], ["tiredness", "Fatigue"],
];

const FOLDED = PAIRS.map(([lay, ...formal]) => ({ lay: fold(lay), formal }));

/** Rewrites a folded query with every matching everyday word; "seit gestern atemnot" -> "seit gestern dyspnoe". */
export function rewrites(folded: string): { text: string; to: string }[] {
  const padded = ` ${folded} `;
  return FOLDED.filter((p) => padded.includes(` ${p.lay} `)).flatMap((p) =>
    p.formal.map((to) => ({ text: padded.replace(` ${p.lay} `, ` ${fold(to)} `).trim(), to })),
  );
}
