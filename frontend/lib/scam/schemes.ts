// NOTE: Verify every entry against the official source before launch, then set
// verified: true and update lastChecked. Contact numbers can change.
export interface Scheme {
  id: string;
  name: string;
  aliases: string[];
  operator: string;
  officialSites: string[];
  contacts: string[];
  summary: string;
  redFlags: string[];
  verified: boolean;
  lastChecked?: string;
}

export const SCHEMES: Scheme[] = [
  {
    id: "bisp",
    name: "BISP (Benazir Income Support Programme)",
    aliases: ["benazir", "ehsaas", "kafaalat", "bisp", "8171", "benazir income support"],
    operator: "Hukumat-e-Pakistan (BISP)",
    officialSites: ["bisp.gov.pk", "8171.pk"],
    contacts: ["SMS/Portal service: 8171"],
    summary: "Ghareeb khandanon ke liye sarkari maali madad ka program.",
    redFlags: [
      "Koi 'registration fee' ya 'processing fee' maangta hai.",
      "WhatsApp ya SMS par link bhej kar CNIC, OTP ya PIN maanga jata hai.",
      "Koi dukaan ya agent paise le kar 'naam daalne' ka wada karta hai.",
    ],
    verified: false,
  },
  {
    id: "jazzcash",
    name: "JazzCash",
    aliases: ["jazz cash", "jazzcash", "jazz"],
    operator: "Jazz (Mobilink Microfinance Bank)",
    officialSites: ["jazzcash.com.pk"],
    contacts: ["Helpline: 4444 (Jazz number se)"],
    summary: "Mobile wallet aur payment app.",
    redFlags: [
      "'Aap ka account band ho jayega' jaisa message jis mein link ho.",
      "Koi call karke PIN ya OTP maangta hai (company kabhi nahi maangti).",
      "Ghalti se paise bhejne ka keh kar wapas bhejne ko kehna.",
    ],
    verified: false,
  },
  {
    id: "easypaisa",
    name: "Easypaisa",
    aliases: ["easy paisa", "easypaisa"],
    operator: "Telenor Microfinance Bank",
    officialSites: ["easypaisa.com.pk"],
    contacts: ["Helpline: 3737 (Telenor number se)"],
    summary: "Mobile wallet aur payment app.",
    redFlags: [
      "Inaam ya cashback ke naam par link ya PIN maangna.",
      "Nakli 'customer care' number se call.",
      "Ghalti se transfer ka bahana bana kar paise wapas maangna.",
    ],
    verified: false,
  },
  {
    id: "loan-apps",
    name: "Online loan apps",
    aliases: ["loan app", "loan apps", "instant loan", "qarz", "qarza", "digital lending"],
    operator: "Sirf SECP ya SBP se manzoor shuda idare",
    officialSites: ["secp.gov.pk", "sbp.org.pk"],
    contacts: [],
    summary: "Mobile app se foran qarza dene ka daawa. Kai apps nakli hoti hain.",
    redFlags: [
      "App contacts, gallery aur location ki ijazat maangti hai.",
      "Qarza dene se pehle fee maangti hai.",
      "Qarza na dene par rishtedaron ko dhamki ke messages bhejti hai.",
    ],
    verified: false,
  },
  {
    id: "fake-fia",
    name: "Nakli FIA / police call ya notice",
    aliases: ["fia", "police", "notice", "nr3c", "cyber crime", "cybercrime"],
    operator: "FIA (National Response Centre for Cyber Crime)",
    officialSites: ["nr3c.gov.pk", "fia.gov.pk"],
    contacts: ["Cyber crime helpline: 1991"],
    summary: "Koi khud ko FIA ya police afsar bata kar paise ya maloomat maangta hai.",
    redFlags: [
      "Call ya WhatsApp par giraftari ya case ki dhamki.",
      "Case 'khatam' karne ke liye paise bhejne ko kehna.",
      "Official email ke bajaye Gmail ya WhatsApp se notice.",
    ],
    verified: false,
  },
  {
    id: "fake-job",
    name: "Nakli job ya ghar baithay kamaai",
    aliases: ["job", "work from home", "online earning", "task job", "earning"],
    operator: "Koi official idara nahi, aksar scammers",
    officialSites: [],
    contacts: ["Shikayat: FIA helpline 1991"],
    summary: "Asaan kaam par rozana achhi kamaai ka lalach.",
    redFlags: [
      "Pehle 'registration' ya 'training' ki fee maangna.",
      "Chhote tasks par pehle thora munafa de kar phir bara paisa lagwana.",
      "Sirf WhatsApp ya Telegram par rabta, koi office ya company ka pata nahi.",
    ],
    verified: false,
  },
];

export function searchSchemes(query: string, limit = 3): Scheme[] {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
  return SCHEMES.map((s) => {
    const names = [s.name.toLowerCase(), ...s.aliases];
    let score = 0;
    if (names.some((n) => n === q)) score += 10;
    if (names.some((n) => n.includes(q) || q.includes(n))) score += 5;
    for (const t of tokens) if (names.some((n) => n.includes(t))) score += 1;
    return { s, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.s);
}