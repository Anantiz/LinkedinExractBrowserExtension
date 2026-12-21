// EN + FR UI labels. Compared after norm() (lowercase, no accents, straight apostrophes).

export const L = {
  about: ["about", "infos", "a propos"],
  experience: ["experience", "experiences"],
  education: ["education", "formation"],
  skills: ["skills", "competences"],
  jobAbout: ["about the job", "a propos de l'offre d'emploi", "a propos de l'offre", "description du poste", "job description"],
  companyOverview: ["overview", "vue d'ensemble", "about", "a propos"],
  contactInfo: ["contact info", "coordonnees"],
  /** Sections that are recommendations, ads or owner-only widgets. Removed from Markdown. */
  junkSections: [
    "people also viewed", "people you may know", "you might like", "more profiles for you",
    "explore premium profiles", "other similar profiles", "people also follow",
    "pages people also viewed", "similar pages", "who your viewers also viewed",
    "profile language", "public profile & url", "add profile in another language",
    "ad options", "promoted", "sponsored", "similar jobs", "people also searched",
    "jobs you may be interested in", "set alert for similar jobs", "suggested for you",
    "analytics", "resources", "job search faster with premium",
    "autres profils consultes", "les membres ont egalement consulte", "les membres ont aussi consulte",
    "vous connaissez peut-etre", "personnes que vous pourriez connaitre", "plus de profils pour vous",
    "vous aimerez peut-etre", "decouvrez les profils premium", "pages similaires", "langue du profil",
    "profil public et url", "sponsorise", "promu", "offres d'emploi similaires",
    "suggestions pour vous", "recommande pour vous", "analyses", "ressources"
  ],
  /** "Show all 12 experiences", "Afficher les 12 expériences", "see more", ... */
  showAll: /^(show all|see all|see more|show more|afficher (tout|tous|toutes?|les|plus)|voir (tout|plus|les)|… ?see more|… ?voir plus|\.\.\. ?(see|voir) (more|plus))\b/i
}

export function matchesLabel(text: string, labels: readonly string[]): boolean {
  return labels.includes(text)
}
