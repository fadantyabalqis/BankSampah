export type FaspolEligibility = 'faspol' | 'non_faspol';

export interface SortingItem {
  id: string;
  name: string;
  polymerCode: string;
  polymerGuideId: string;
  exampleText: string;
  beginnerHint: string;
  targetCategory: FaspolEligibility;
  technicalReason: string;
}

export interface FaspolStage {
  step: number;
  title: string;
  shortLabel: string;
  temperature: string;
  duration: string;
  yieldNote: string;
  description: string;
  technicalDetails: string[];
  relatedGlossaryIds: string[];
}

export interface PolymerGuide {
  id: string;
  codeNumber: string; // '1' | '2' | '3' | '4' | '5' | '6' | '7' | 'ORG'
  acronym: string; // e.g. 'PP', 'HDPE', 'LDPE', 'PET', 'PVC', 'PS', 'Multilayer', 'Organik'
  fullName: string; // e.g. 'Polypropylene (Polipropilena)'
  popularName: string; // Bahasa awam sehari-hari
  eligibility: FaspolEligibility;
  eligibilityLabel: string;
  summary: string;
  plainExplanation: string;
  everydayAnalogy: string;
  physicalTraits: string[];
  householdExamples: string[];
  faspolImpactTitle: string;
  faspolImpactDetail: string;
  chemicalElements: string;
  pyrolysisTemp: string;
  expectedYield: string;
  alternativeHandling: string;
  sortingChecklist: string[];
  commonMyth: {
    myth: string;
    fact: string;
  };
  imageUrl?: string;
}

export interface GlossaryTerm {
  id: string;
  term: string;
  shortTag: string;
  category: 'polimer' | 'mesin' | 'bbm';
  categoryLabel: string;
  simpleDefinition: string;
  everydayAnalogy: string;
  whyItMatters: string;
  relatedPolymerIds?: string[];
}
