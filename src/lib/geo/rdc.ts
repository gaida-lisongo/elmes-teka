/*
 * Découpage administratif de la RDC (constitution de 2006, provinces effectives depuis 2015) :
 * 26 provinces, leurs villes (et les 24 communes de Kinshasa) et leurs 145 territoires.
 * Données statiques, sans dépendance serveur : importables côté client.
 */

export interface RdcProvince {
  name: string;
  chefLieu: string;
  /** Villes de la province ; pour Kinshasa, ses 24 communes. */
  villes: readonly string[];
  territoires: readonly string[];
}

export const RDC_PROVINCES: readonly RdcProvince[] = [
  {
    name: "Kinshasa",
    chefLieu: "Kinshasa",
    villes: [
      "Bandalungwa", "Barumbu", "Bumbu", "Gombe", "Kalamu", "Kasa-Vubu", "Kimbanseke", "Kinshasa",
      "Kintambo", "Kisenso", "Lemba", "Limete", "Lingwala", "Makala", "Maluku", "Masina",
      "Matete", "Mont-Ngafula", "Ndjili", "Ngaba", "Ngaliema", "Ngiri-Ngiri", "Nsele", "Selembao",
    ],
    territoires: [],
  },
  {
    name: "Kongo-Central",
    chefLieu: "Matadi",
    villes: ["Matadi", "Boma", "Moanda"],
    territoires: ["Kasangulu", "Kimvula", "Lukula", "Luozi", "Madimba", "Mbanza-Ngungu", "Muanda", "Seke-Banza", "Songololo", "Tshela"],
  },
  { name: "Kwango", chefLieu: "Kenge", villes: ["Kenge"], territoires: ["Feshi", "Kahemba", "Kasongo-Lunda", "Kenge", "Popokabaka"] },
  { name: "Kwilu", chefLieu: "Bandundu", villes: ["Bandundu", "Kikwit"], territoires: ["Bagata", "Bulungu", "Gungu", "Idiofa", "Masi-Manimba"] },
  {
    name: "Mai-Ndombe",
    chefLieu: "Inongo",
    villes: ["Inongo"],
    territoires: ["Bolobo", "Inongo", "Kiri", "Kutu", "Kwamouth", "Mushie", "Oshwe", "Yumbi"],
  },
  { name: "Kasaï", chefLieu: "Tshikapa", villes: ["Tshikapa"], territoires: ["Dekese", "Ilebo", "Kamonia", "Luebo", "Mweka"] },
  { name: "Kasaï-Central", chefLieu: "Kananga", villes: ["Kananga"], territoires: ["Demba", "Dibaya", "Dimbelenge", "Kazumba", "Luiza"] },
  {
    name: "Kasaï-Oriental",
    chefLieu: "Mbuji-Mayi",
    villes: ["Mbuji-Mayi"],
    territoires: ["Kabeya-Kamwanga", "Katanda", "Lupatapata", "Miabi", "Tshilenge"],
  },
  { name: "Lomami", chefLieu: "Kabinda", villes: ["Kabinda", "Mwene-Ditu"], territoires: ["Kabinda", "Kamiji", "Lubao", "Luilu", "Ngandajika"] },
  { name: "Sankuru", chefLieu: "Lusambo", villes: ["Lusambo"], territoires: ["Katako-Kombe", "Kole", "Lodja", "Lomela", "Lubefu", "Lusambo"] },
  {
    name: "Maniema",
    chefLieu: "Kindu",
    villes: ["Kindu"],
    territoires: ["Kabambare", "Kailo", "Kasongo", "Kibombo", "Lubutu", "Pangi", "Punia"],
  },
  {
    name: "Sud-Kivu",
    chefLieu: "Bukavu",
    villes: ["Bukavu", "Uvira"],
    territoires: ["Fizi", "Idjwi", "Kabare", "Kalehe", "Mwenga", "Shabunda", "Uvira", "Walungu"],
  },
  {
    name: "Nord-Kivu",
    chefLieu: "Goma",
    villes: ["Goma", "Beni", "Butembo"],
    territoires: ["Beni", "Lubero", "Masisi", "Nyiragongo", "Rutshuru", "Walikale"],
  },
  { name: "Ituri", chefLieu: "Bunia", villes: ["Bunia"], territoires: ["Aru", "Djugu", "Irumu", "Mahagi", "Mambasa"] },
  { name: "Haut-Uele", chefLieu: "Isiro", villes: ["Isiro"], territoires: ["Dungu", "Faradje", "Niangara", "Rungu", "Wamba", "Watsa"] },
  { name: "Bas-Uele", chefLieu: "Buta", villes: ["Buta"], territoires: ["Aketi", "Ango", "Bambesa", "Bondo", "Buta", "Poko"] },
  {
    name: "Tshopo",
    chefLieu: "Kisangani",
    villes: ["Kisangani"],
    territoires: ["Bafwasende", "Banalia", "Basoko", "Isangi", "Opala", "Ubundu", "Yahuma"],
  },
  { name: "Mongala", chefLieu: "Lisala", villes: ["Lisala", "Bumba"], territoires: ["Bongandanga", "Bumba", "Lisala"] },
  { name: "Nord-Ubangi", chefLieu: "Gbadolite", villes: ["Gbadolite"], territoires: ["Bosobolo", "Businga", "Mobayi-Mbongo", "Yakoma"] },
  { name: "Sud-Ubangi", chefLieu: "Gemena", villes: ["Gemena", "Zongo"], territoires: ["Budjala", "Gemena", "Kungu", "Libenge"] },
  {
    name: "Équateur",
    chefLieu: "Mbandaka",
    villes: ["Mbandaka"],
    territoires: ["Basankusu", "Bikoro", "Bolomba", "Bomongo", "Ingende", "Lukolela", "Makanza"],
  },
  { name: "Tshuapa", chefLieu: "Boende", villes: ["Boende"], territoires: ["Befale", "Boende", "Bokungu", "Djolu", "Ikela", "Monkoto"] },
  { name: "Tanganyika", chefLieu: "Kalemie", villes: ["Kalemie"], territoires: ["Kabalo", "Kalemie", "Kongolo", "Manono", "Moba", "Nyunzu"] },
  { name: "Haut-Lomami", chefLieu: "Kamina", villes: ["Kamina"], territoires: ["Bukama", "Kabongo", "Kamina", "Kaniama", "Malemba-Nkulu"] },
  { name: "Lualaba", chefLieu: "Kolwezi", villes: ["Kolwezi"], territoires: ["Dilolo", "Kapanga", "Lubudi", "Mutshatsha", "Sandoa"] },
  {
    name: "Haut-Katanga",
    chefLieu: "Lubumbashi",
    villes: ["Lubumbashi", "Likasi"],
    territoires: ["Kambove", "Kasenga", "Kipushi", "Mitwaba", "Pweto", "Sakania"],
  },
];

export const RDC_PROVINCE_NAMES: readonly string[] = RDC_PROVINCES.map((p) => p.name);

/** Province par défaut : celle des événements créés avant l'ouverture à toute la République. */
export const DEFAULT_PROVINCE = "Kinshasa";

export function findProvince(name: string | null | undefined): RdcProvince | undefined {
  return RDC_PROVINCES.find((p) => p.name === name);
}

/**
 * Lieux sélectionnables d'une province : villes (ou communes pour Kinshasa) puis territoires.
 * Une ville et un territoire peuvent porter le même nom : la valeur stockée est préfixée « Territoire de ».
 */
export function localitiesOf(province: string): Array<{ group: "Villes" | "Communes" | "Territoires"; value: string; label: string }> {
  const p = findProvince(province);
  if (!p) return [];
  const isKinshasa = p.name === "Kinshasa";
  return [
    ...p.villes.map((v) => ({ group: (isKinshasa ? "Communes" : "Villes") as "Villes" | "Communes", value: v, label: v })),
    ...p.territoires.map((t) => ({ group: "Territoires" as const, value: `Territoire de ${t}`, label: t })),
  ];
}

/** Vrai si `locality` est une ville, une commune ou un territoire de `province`. */
export function isLocalityOf(province: string, locality: string): boolean {
  return localitiesOf(province).some((l) => l.value === locality);
}
