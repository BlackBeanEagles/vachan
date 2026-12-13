import { z } from "zod";

export const claimLanguages = [
  ["hi-IN", "हिन्दी"], ["en-IN", "English"], ["bn-IN", "বাংলা"], ["gu-IN", "ગુજરાતી"],
  ["kn-IN", "ಕನ್ನಡ"], ["ml-IN", "മലയാളം"], ["mr-IN", "मराठी"], ["pa-IN", "ਪੰਜਾਬੀ"],
  ["ta-IN", "தமிழ்"], ["te-IN", "తెలుగు"],
] as const;

export const languageCode = z.enum(["hi-IN", "en-IN", "bn-IN", "gu-IN", "kn-IN", "ml-IN", "mr-IN", "pa-IN", "ta-IN", "te-IN"]);
const field = z.string().trim().min(1).max(240).nullable();

export const claimSchema = z.object({
  policyNumber: field,
  vehicleNumber: field,
  date: field,
  time: field,
  location: field,
  damage: field,
  thirdParty: field,
  injured: z.boolean().nullable(),
});

export type Claim = z.infer<typeof claimSchema>;
export const emptyClaim: Claim = {
  policyNumber: null, vehicleNumber: null, date: null, time: null, location: null, damage: null, thirdParty: null, injured: null,
};

export const fieldLabels = {
  injured: "Injury status",
  policyNumber: "Policy number",
  vehicleNumber: "Vehicle registration",
  date: "Accident date",
  time: "Accident time",
  location: "Location",
  damage: "Damage",
  thirdParty: "Third party",
} satisfies Record<keyof Claim, string>;

export function pendingField(claim: Claim) {
  return (Object.keys(fieldLabels) as (keyof Claim)[]).find(key => claim[key] === null);
}

export function reportedInjury(transcript: string) {
  const noInjury = /\b(?:no one|nobody|none of us) (?:was |is |got )?(?:hurt|injured)\b|\bno injuries\b|(?:किसी को|कोई भी|कोई) चोट नहीं|किसी को भी चोट नहीं|चोट नहीं लगी/i;
  const injury = /\b(?:someone|somebody|a person|my (?:friend|passenger|driver)) (?:is |was |got )?(?:hurt|injured|bleeding|unconscious)\b|(?:मुझे|उसे|किसी को|उनको) (?:चोट लगी|चोट आई)|खून बह/i;
  const clauses = transcript.split(/[.!?।,]|\b(?:but|however)\b|लेकिन|मगर/i);
  if (clauses.some(clause => !noInjury.test(clause) && injury.test(clause))) return true;
  if (clauses.some(clause => noInjury.test(clause))) return false;
  return undefined;
}

export function safetyStop(previous: Claim, candidate: Claim, transcript: string) {
  const report = reportedInjury(transcript);
  return previous.injured === true || report === true || (report === undefined && candidate.injured === true);
}

export function identifierForReadback(id: string) {
  return Array.from(id.toUpperCase()).join(" ");
}

export function claimReadback(claim: Claim) {
  return [
    "Here is your draft.",
    "Policy number " + identifierForReadback(claim.policyNumber ?? ""),
    "Vehicle registration " + identifierForReadback(claim.vehicleNumber ?? ""),
    "Date " + claim.date, "Time " + claim.time, "Location " + claim.location,
    "Damage " + claim.damage, "Third party " + claim.thirdParty, "No one reported hurt.",
    "Say what to correct, or say confirm to prepare the draft.",
  ].join(". ");
}

export function claimReadbackInHindi(claim: Claim) {
  return [
    "यह आपके क्लेम का ड्राफ्ट है।",
    "पॉलिसी नंबर " + identifierForReadback(claim.policyNumber ?? ""),
    "वाहन नंबर " + identifierForReadback(claim.vehicleNumber ?? ""),
    "तारीख " + claim.date, "समय " + claim.time, "जगह " + claim.location,
    "नुकसान " + claim.damage, "तीसरा पक्ष " + claim.thirdParty, "किसी को चोट लगने की सूचना नहीं है।",
    "सुधार बोलें, या ड्राफ्ट तैयार करने के लिए कन्फर्म बोलें।",
  ].join("। ");
}
