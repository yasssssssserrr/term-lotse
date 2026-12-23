// Demo dictionary: ordinary medical words, own grouping, own query names, made-up codes. No MedDRA data.
// "#" organ area, "##" group, "###" subgroup, then one term per line: "de|en; synonym de|en; -non-current de|en; @second subgroup".
export const DEMO_TERMS = `
# Nerven und Sinne|Nerves and senses
## Kopf und Gleichgewicht|Head and balance
### Kopfbeschwerden|Head complaints
Kopfschmerz|Headache; Pochender Kopfschmerz|Throbbing headache; -Kopfweh NNB|Head ache NOS
Migräne|Migraine; Migräneanfall|Migraine attack; Migräne mit Aura|Migraine with aura
Spannungskopfschmerz|Tension headache; Druckgefühl am Kopf|Head pressure
Clusterkopfschmerz|Cluster headache
### Schwindel und Ohnmacht|Dizziness and fainting
Schwindelgefühl|Dizziness; Benommenheit|Light-headedness; Kreislaufstörung|Light-headed feeling
Drehschwindel|Spinning vertigo; Karussellschwindel|Merry-go-round vertigo
Synkope|Syncope; Kurze Ohnmacht|Brief fainting; @Kreislaufreaktionen
## Bewegung und Empfindung|Movement and sensation
### Bewegungsstörungen|Movement problems
Tremor|Tremor; Händezittern|Shaking hands
Konvulsion|Convulsion; Krampfanfall|Seizure; -Anfallsleiden NNB|Fits NOS
Gangstörung|Gait disturbance; Unsicherer Gang|Unsteady gait
### Empfindungsstörungen|Sensation problems
Parästhesie|Paraesthesia; Kribbeln in den Händen|Tingling hands
Hypästhesie|Hypoaesthesia; Taubheitsgefühl|Numbness
Geschmacksstörung|Taste disorder; Metallischer Geschmack|Metallic taste
## Auge und Ohr|Eye and ear
### Sehstörungen|Sight problems
Verschwommenes Sehen|Vision blurred; Unscharfes Sehen|Fuzzy vision
Doppeltsehen|Double vision
Katarakt|Cataract; Linsentrübung|Clouded lens
Glaukom|Glaucoma; Erhöhter Augendruck|Raised eye pressure
### Hörstörungen|Hearing problems
Tinnitus|Tinnitus; Ohrensausen|Ringing in ears
Hörverlust|Hearing loss; Schwerhörigkeit|Hard of hearing
# Psyche und Schlaf|Mind and sleep
## Stimmung|Mood
### Niedergeschlagenheit und Angst|Low mood and anxiety
Depression|Depression; Depressive Stimmung|Depressed mood
Angst|Anxiety; Ängstlichkeit|Anxiousness; Innere Unruhe|Inner restlessness
Panikattacke|Panic attack
Reizbarkeit|Irritability; Gereiztheit|Touchiness
## Schlaf|Sleep
### Schlafprobleme|Sleep problems
Insomnie|Insomnia; Einschlafstörung|Trouble falling asleep; Durchschlafstörung|Trouble staying asleep
Somnolenz|Somnolence; Tagesschläfrigkeit|Daytime sleepiness
Albtraum|Nightmare; Schlechte Träume|Bad dreams
### Verwirrtheit|Confusion
Verwirrtheitszustand|Confusional state; Desorientiertheit|Disorientation
Halluzination|Hallucination
Gedächtnisstörung|Memory impairment; Vergesslichkeit|Forgetfulness
# Herz und Kreislauf|Heart and circulation
## Herz|Heart
### Durchblutung des Herzens|Blood supply of the heart
Myokardinfarkt|Myocardial infarction; Akuter Myokardinfarkt|Acute myocardial infarction; Stummer Infarkt|Silent infarction
Angina pectoris|Angina pectoris; Engegefühl in der Brust|Chest tightness
Myokardischämie|Myocardial ischaemia
### Herzrhythmus|Heart rhythm
Tachykardie|Tachycardia; Schneller Herzschlag|Fast heartbeat
Bradykardie|Bradycardia; Langsamer Puls|Slow pulse
Vorhofflimmern|Atrial fibrillation; Absolute Arrhythmie|Absolute arrhythmia
Palpitationen|Palpitations; Herzstolpern|Heart skipping beats
### Herzleistung|Heart performance
Herzinsuffizienz|Cardiac failure; Dekompensierte Herzinsuffizienz|Decompensated cardiac failure
Myokarditis|Myocarditis; Herzmuskelentzündung|Heart muscle inflammation
## Gefäße|Vessels
### Blutdruck|Blood pressure
Hypertonie|Hypertension; Blutdruckentgleisung|Blood pressure crisis
Hypotonie|Hypotension; Blutdruckabfall|Drop in blood pressure
### Kreislaufreaktionen|Circulation reactions
Kreislaufkollaps|Circulatory collapse; Kreislaufstörung|Circulatory disorder
Hitzewallung|Hot flush; Fliegende Hitze|Flushing with heat
Ödem peripher|Oedema peripheral; Geschwollene Beine|Swollen legs; @Allgemeinbefinden
### Gerinnsel|Clots
Thrombose|Thrombosis; Tiefe Beinvenenthrombose|Deep leg vein thrombosis
Pulmonalembolie|Pulmonary embolism; Lungenembolie|Lung embolism; @Atemnot und Husten
Hirninfarkt|Cerebral infarction; Ischämischer Schlaganfall|Ischaemic stroke; @Bewegungsstörungen
# Atemwege|Airways
## Untere Atemwege|Lower airways
### Atemnot und Husten|Breathlessness and cough
Dyspnoe|Dyspnoea; Atemnot bei Belastung|Breathlessness on exertion; Kurzatmigkeit|Shortness of breath
Husten|Cough; Reizhusten|Dry irritating cough; Husten mit Auswurf|Cough with phlegm
Bronchospasmus|Bronchospasm; Verengte Bronchien|Narrowed airways
Asthma|Asthma; Asthmaanfall|Asthma attack
### Lungenentzündungen|Lung inflammation
Pneumonie|Pneumonia; Bakterielle Pneumonie|Bacterial pneumonia; @Bakterien
Pneumonitis|Pneumonitis
## Obere Atemwege|Upper airways
### Nase und Rachen|Nose and throat
Epistaxis|Epistaxis; Starkes Nasenbluten|Heavy nosebleed
Rhinorrhoe|Rhinorrhoea; Laufende Nase|Runny nose
Schmerzen im Rachen|Throat pain; Halskratzen|Scratchy throat
Nasopharyngitis|Nasopharyngitis; Grippaler Infekt|Head cold; @Viren
Heiserkeit|Hoarseness; Raue Stimme|Rough voice
# Verdauung|Digestion
## Magen und Darm|Stomach and bowel
### Übelkeit und Erbrechen|Feeling and being sick
Übelkeit|Nausea; Morgendliche Übelkeit|Morning nausea; -Übelkeitsgefühl NNB|Queasy NOS
Erbrechen|Vomiting; Schwallartiges Erbrechen|Projectile vomiting
### Stuhlgang|Bowel movements
Diarrhoe|Diarrhoea; Wässrige Diarrhoe|Watery diarrhoea; Dünner Stuhl|Loose stools
Obstipation|Constipation; Harter Stuhl|Hard stools
### Bauchbeschwerden|Belly complaints
Abdominalschmerz|Abdominal pain; Bauchkrämpfe|Stomach cramps
Oberbauchschmerz|Upper abdominal pain; Magenschmerzen|Stomach pain
Flatulenz|Flatulence; Blähungen|Wind
Dyspepsie|Dyspepsia; Saures Aufstoßen|Acid belching
### Blutungen im Verdauungstrakt|Digestive bleeding
Gastrointestinale Blutung|Gastrointestinal haemorrhage; Teerstuhl|Tarry stool
Zahnfleischbluten|Gingival bleeding
## Mund|Mouth
### Mundbeschwerden|Mouth complaints
Mundtrockenheit|Dry mouth; Trockene Zunge|Dry tongue
Stomatitis|Stomatitis; Entzündete Mundschleimhaut|Sore mouth lining
# Leber und Galle|Liver and bile
## Leber|Liver
### Leberschäden|Liver damage
Hepatitis|Hepatitis; Akute Hepatitis|Acute hepatitis
Ikterus|Jaundice; Gelbe Haut|Yellow skin; Gelbe Augen|Yellow eyes
Leberversagen|Hepatic failure
### Leberwerte|Liver values
Transaminasen erhöht|Transaminases increased; Leberwerte erhöht|Raised liver values
Bilirubin erhöht|Bilirubin increased
## Galle|Bile
### Gallenwege|Bile ducts
Cholelithiasis|Cholelithiasis; Gallensteine|Gallstones
Cholestase|Cholestasis; Gallenstau|Bile stasis
# Haut und Haare|Skin and hair
## Hautreaktionen|Skin reactions
### Ausschläge|Rashes
Ausschlag|Rash; Juckender Ausschlag|Itchy rash; Fleckiger Ausschlag|Blotchy rash
Urtikaria|Urticaria; Quaddeln|Wheals
Erythem|Erythema; Hautrötung|Red skin
### Juckreiz und Trockenheit|Itch and dryness
Pruritus|Pruritus; Juckende Haut|Itchy skin
Trockene Haut|Dry skin; Schuppige Haut|Flaky skin
### Schwere Hautreaktionen|Severe skin reactions
Angioödem|Angioedema; Lippenschwellung|Swollen lips; @Überempfindlichkeit
Blasenbildung der Haut|Skin blistering; Hautblasen|Blisters on skin
## Haare und Schweiß|Hair and sweat
### Haare und Schwitzen|Hair and sweating
Alopezie|Alopecia; Kreisrunder Haarausfall|Patchy hair loss
Hyperhidrose|Hyperhidrosis; Starkes Schwitzen|Heavy sweating; Nachtschweiß|Night sweats
# Muskeln und Gelenke|Muscles and joints
## Schmerzen am Bewegungsapparat|Pain in muscles and joints
### Gelenke|Joints
Arthralgie|Arthralgia; Knieschmerz|Knee pain; Steife Gelenke|Stiff joints
Arthritis|Arthritis; Gelenkentzündung|Inflamed joint
### Muskeln und Rücken|Muscles and back
Myalgie|Myalgia; Muskelkater|Sore muscles
Rückenschmerzen|Back pain; Kreuzschmerzen|Low back pain; Hexenschuss|Lumbago
Muskelspasmen|Muscle spasms; Wadenkrampf|Calf cramp
Muskelschwäche|Muscular weakness; Kraftlosigkeit im Arm|Weak arm
## Knochen|Bone
### Brüche und Knochendichte|Fractures and bone density
Fraktur|Fracture; Schenkelhalsbruch|Broken hip; @Stürze und Wunden
Osteoporose|Osteoporosis; Verminderte Knochendichte|Reduced bone density
# Niere und Harnwege|Kidney and urinary tract
## Niere|Kidney
### Nierenfunktion|Kidney function
Niereninsuffizienz|Renal impairment; Akutes Nierenversagen|Acute renal failure
Kreatinin erhöht|Creatinine increased
Nephrolithiasis|Nephrolithiasis; Nierensteine|Kidney stones
## Harnwege|Urinary tract
### Wasserlassen|Passing urine
Dysurie|Dysuria; Brennen beim Wasserlassen|Burning on urination
Pollakisurie|Pollakiuria; Häufiges Wasserlassen|Frequent urination
Hämaturie|Haematuria; Blut im Urin|Blood in urine
Harnverhalt|Urinary retention
# Blut und Abwehr|Blood and immune system
## Blutbild|Blood count
### Zu wenige Blutzellen|Too few blood cells
Anämie|Anaemia; Eisenmangelanämie|Iron deficiency anaemia
Thrombozytopenie|Thrombocytopenia; Thrombozyten vermindert|Low platelets
Neutropenie|Neutropenia; Febrile Neutropenie|Febrile neutropenia
Leukopenie|Leukopenia
### Blutungsneigung|Tendency to bleed
Hämatom|Haematoma; Blauer Fleck|Bruise; @Stürze und Wunden
Blutung|Haemorrhage; Nachblutung|Secondary bleeding
## Überempfindlichkeit und Allergie|Hypersensitivity and allergy
### Überempfindlichkeit|Hypersensitivity
Überempfindlichkeit|Hypersensitivity; Allergische Reaktion|Allergic reaction
Anaphylaktische Reaktion|Anaphylactic reaction; Anaphylaktischer Schock|Anaphylactic shock
# Infektionen|Infections
## Erreger|Germs
### Viren|Viruses
Influenza|Influenza; Echte Grippe|True flu
Herpes zoster|Herpes zoster; Zosterneuralgie|Zoster nerve pain
COVID-19|COVID-19; Coronavirus-Infektion|Coronavirus infection
### Bakterien|Bacteria
Sepsis|Sepsis; Urosepsis|Urosepsis
Harnwegsinfektion|Urinary tract infection; Zystitis|Cystitis; @Wasserlassen
Abszess|Abscess; Eiterbeule|Boil with pus
### Pilze|Fungi
Orale Candidose|Oral candidiasis; Mundsoor|Oral thrush; @Mundbeschwerden
# Stoffwechsel und Ernährung|Metabolism and nutrition
## Zucker und Salze|Sugar and salts
### Blutzucker|Blood sugar
Hypoglykämie|Hypoglycaemia; Schwere Hypoglykämie|Severe hypoglycaemia
Hyperglykämie|Hyperglycaemia; Blutzucker erhöht|Raised blood sugar
Diabetes mellitus|Diabetes mellitus; Diabetes Typ 2|Type 2 diabetes
### Salzhaushalt|Salt balance
Hyponatriämie|Hyponatraemia; Natriummangel|Low sodium
Hyperkaliämie|Hyperkalaemia; Kalium erhöht|Raised potassium
Dehydratation|Dehydration; Flüssigkeitsmangel|Lack of fluids
## Appetit und Gewicht|Appetite and weight
### Appetit und Gewicht|Appetite and weight
Appetit vermindert|Decreased appetite; Kein Hunger|Not hungry
Gewicht erhöht|Weight increased; Gewichtszunahme|Weight gain
Gewicht erniedrigt|Weight decreased; Gewichtsverlust|Weight loss
# Allgemeines und Verletzungen|General and injuries
## Allgemeinbefinden|General condition
### Allgemeinbefinden|General condition
Ermüdung|Fatigue; Abgeschlagenheit|Feeling run down; -Müdigkeit NNB|Tiredness NOS
Pyrexie|Pyrexia; Hohes Fieber|High fever; Fieberschub|Bout of fever
Schüttelfrost|Chills; Frösteln|Feeling shivery
Schmerz|Pain; Ganzkörperschmerz|Pain all over
Unwohlsein|Malaise; Krankheitsgefühl|Feeling ill
### Reaktionen an der Einstichstelle|Injection site reactions
Schmerz an der Injektionsstelle|Injection site pain; Schmerzender Impfarm|Sore vaccination arm
Rötung an der Injektionsstelle|Injection site redness
Schwellung an der Injektionsstelle|Injection site swelling
## Verletzungen und Anwendung|Injuries and use
### Stürze und Wunden|Falls and wounds
Sturz|Fall; Sturz auf der Treppe|Fall on stairs
Prellung|Contusion; Rippenprellung|Bruised ribs
Schnittwunde|Laceration; Platzwunde|Split skin
### Anwendungsfehler|Medication errors
Überdosis|Overdose; Versehentliche Überdosis|Accidental overdose
Falsche Dosis angewendet|Wrong dose used; Doppelte Einnahme|Dose taken twice
Dosis ausgelassen|Missed dose; Tablette vergessen|Forgot tablet
Arzneimittel unwirksam|Drug not effective; Wirkung lässt nach|Effect wearing off
`;

/** Name, level, description, parent query, narrow PTs, broad PTs (German names). */
export const DEMO_QUERIES: { name: string; text: string; parent?: number; narrow: string[]; broad: string[] }[] = [
  { name: "Herz-Kreislauf-Ereignisse (Demo)|Cardiovascular events (demo)", text: "Erfundene Suchabfrage: fasst zwei Unterabfragen zusammen.|Invented query: combines two child queries.", narrow: [], broad: ["Synkope"] },
  { name: "Durchblutungsstörungen (Demo)|Blocked blood flow (demo)", text: "Erfundene Unterabfrage zu Infarkten und Gerinnseln.|Invented child query on infarctions and clots.", parent: 0, narrow: ["Myokardinfarkt", "Hirninfarkt", "Pulmonalembolie", "Thrombose"], broad: ["Angina pectoris", "Myokardischämie"] },
  { name: "Rhythmusstörungen (Demo)|Rhythm problems (demo)", text: "Erfundene Unterabfrage zum Herzrhythmus.|Invented child query on heart rhythm.", parent: 0, narrow: ["Vorhofflimmern", "Bradykardie", "Tachykardie"], broad: ["Palpitationen", "Synkope"] },
  { name: "Leberschaden (Demo)|Liver injury (demo)", text: "Erfundene Suchabfrage zu möglichen Leberschäden.|Invented query on possible liver injury.", narrow: ["Hepatitis", "Leberversagen", "Ikterus"], broad: ["Transaminasen erhöht", "Bilirubin erhöht", "Cholestase"] },
  { name: "Allergische Reaktion (Demo)|Allergic reaction (demo)", text: "Erfundene Suchabfrage zu allergischen Reaktionen.|Invented query on allergic reactions.", narrow: ["Anaphylaktische Reaktion", "Angioödem", "Urtikaria"], broad: ["Bronchospasmus", "Ausschlag", "Pruritus", "Hypotonie"] },
  { name: "Blutungen (Demo)|Bleeding (demo)", text: "Erfundene Suchabfrage zu Blutungen.|Invented query on bleeding.", narrow: ["Gastrointestinale Blutung", "Blutung", "Hämaturie", "Epistaxis"], broad: ["Hämatom", "Zahnfleischbluten", "Thrombozytopenie", "Anämie"] },
];

const REPORTS = [
  "Kopfschmerz", "Übelkeit", "Schwindel", "Herzinfarkt", "starke Kopfschmerzen seit gestern", "Kreislaufstörung", "Müdigkeit", "Migrene", "Durchfall",
  "Ausschlag", "Hautausschlag am ganzen Körper", "Atemnot bei Belastung", "Kopfweh NNB", "Übelkeit", "Bluthochdruck", "Sturz auf der Treppe", "Fahrradunfall",
  "Geschwollene Beine", "Pneumonie", "Lungenentzündung", "Haarausfall", "Schmerzender Impfarm", "Fieber", "Schüttelfrost", "Obstipation", "Leberwerte erhöht",
  "Blut im Urin", "Niereninsuffizienz", "Nausea", "Headache", "Juckreiz nachts", "Nesselsucht", "Vorhofflimern", "Hypoglykämie", "Unterzucker", "Schlaflosigkeit",
  "Rückenschmerzen", "Hexenschuss", "Kribbeln in den Händen", "Tinnitus", "verschwommenes Sehen", "Gewichtszunahme", "Appetitlosigkeit", "Blauer Fleck",
  "Abgeschlagenheit", "Harnwegsinfektion", "Schmerzen im Rachen", "Clusterkopfschmerz", "Tablette vergessen", "Impfreaktion", "Panikattacke", "Myokarditis",
];
/** Reported texts for the sample coding list. */
export const DEMO_LISTING = ["USUBJID;AETERM;AESTDTC", ...REPORTS.map((r, i) => `DEMO-${String(1 + (i % 17)).padStart(3, "0")};${r};2026-${String(1 + (i % 9)).padStart(2, "0")}-${String(3 + (i % 25)).padStart(2, "0")}`)].join("\r\n");
