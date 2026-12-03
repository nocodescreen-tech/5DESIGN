export const normalize=s=>String(s??'').trim();
export function optionsFor(catalog,command){
 const alias=catalog.aliases[command],primary=alias?.category||command;
 const category=catalog.categories.find(c=>c.cmd===primary);
 let refs=catalog.references.filter(r=>r.cmd===primary || catalog.aliases[r.cmd]?.category===primary || (primary==='discountflyer'&&r.id==='FOOD-001'));
 if(alias?.refs.length)refs=catalog.references.filter(r=>alias.refs.includes(r.id));
 if(primary==='auto')refs=catalog.references;
 const styles=[...new Set([...refs.map(r=>r.style),...(alias?.refs.length?[]:category?.styles||[])])];return {category,refs,styles};
}
export const EFFECT_GROUPS={
  "Papier & impression": [
    "paper",
    "torn-paper",
    "paper-fold",
    "paper-crumple",
    "kraft-paper",
    "newsprint",
    "poster-paste",
    "photocopy",
    "riso-print",
    "ink-bleed",
    "screenprint",
    "print-register"
  ],
  "Grain & matières": [
    "grain",
    "film-grain",
    "grunge",
    "dust",
    "fine-noise",
    "scratches",
    "canvas",
    "fabric",
    "concrete",
    "velvet",
    "leather",
    "brushed-metal"
  ],
  "Prismes & optique": [
    "prism",
    "glass-refraction",
    "chromatic-aberration",
    "holographic-film",
    "spectral-edge",
    "lens-distortion",
    "glass-caustics",
    "kaleidoscope",
    "double-exposure",
    "light-leak",
    "lens-flare",
    "rainbow-reflection"
  ],
  "Lumière & atmosphère": [
    "rim-light",
    "soft-light",
    "spotlight",
    "volumetric-light",
    "radial-rays",
    "neon-edge",
    "gobo-shadow",
    "window-light",
    "golden-hour",
    "bokeh",
    "smoke",
    "haze"
  ],
  "Profondeur & mouvement": [
    "foreground-blur",
    "depth-of-field",
    "motion-blur",
    "long-exposure",
    "speed-lines",
    "radial-blur",
    "parallax-layers",
    "perspective-grid",
    "floating-elements",
    "soft-shadow",
    "contact-shadow",
    "ambient-occlusion"
  ],
  "Collage & graphisme": [
    "halftone",
    "tape",
    "cutout-outline",
    "sticker-edge",
    "brush-stroke",
    "ink-splash",
    "paint-roller",
    "scribble",
    "geometric-cutout",
    "duotone",
    "color-block",
    "xerox-edge"
  ],
  "Finition & surfaces": [
    "gold-foil",
    "silver-foil",
    "emboss",
    "deboss",
    "spot-uv",
    "matte-finish",
    "gloss-reflection",
    "condensation",
    "water-ripple",
    "liquid-splash",
    "frosted-glass",
    "satin-sheen"
  ],
  "Traitement colorimétrique": [
    "black-and-white",
    "selective-color",
    "split-tone",
    "warm-grade",
    "cool-grade",
    "cross-process",
    "high-contrast",
    "soft-contrast",
    "gradient-map",
    "vignette",
    "bleach-bypass",
    "color-wash"
  ]
};
export const EFFECTS=Object.values(EFFECT_GROUPS).flat();
export const EMOTIONS=["auto","énergie","joie","prestige","admiration","mystère","tension","désir","confiance","sérénité","espérance","nostalgie","curiosité","fierté","élégance","urgence","tendresse","émerveillement"];
export const VISUAL_PRESETS=Object.fromEntries([["happybirthdayeventflyer","joie, attachement, célébration","soft-light,film-grain,bokeh,soft-shadow","Display expressive et sans-serif ronde ; script discret seulement si pertinent"],["churcheventflyer","espérance, foi, présence, recueillement","volumetric-light,soft-light,film-grain,radial-rays","Serif éditoriale ou sans-serif condensée selon le message ; éviter les titres dorés systématiques"],["nightclubflyer","énergie, désir de participer, anticipation","rim-light,prism,film-grain,torn-paper","Display condensée ou extra-wide, lettering urbain ou serif fashion selon le concept ; pas de 3D dorée automatique"],["concertflyer","intensité, identité musicale, excitation","spotlight,film-grain,cutout-outline,halftone","Display musicale expressive, sans-serif condensée pour les informations"],["weddingflyer","intimité, tendresse, raffinement","soft-light,film-grain,velvet,soft-shadow","Serif contrastée et script subtil, sans-serif lisible pour les détails"],["graduationflyer","fierté, accomplissement, projection","rim-light,soft-light,contact-shadow,film-grain","Sans-serif affirmée, serif éditoriale si cohérente"],["businessflyer","confiance, clarté, crédibilité","soft-light,contact-shadow,geometric-cutout,fine-noise","Sans-serif moderne, chiffres lisibles, contrastes maîtrisés"],["restaurantflyer","appétit, chaleur, convivialité","golden-hour,contact-shadow,condensation,depth-of-field","Display gourmande ou éditoriale, sans-serif claire"],["fashionflyer","désir, attitude, sophistication","window-light,film-grain,soft-shadow,selective-color","Serif fashion ou grotesque éditoriale, tracking précis"],["productflyer","désir, utilité, confiance","glass-caustics,contact-shadow,soft-light,gloss-reflection","Sans-serif géométrique ou serif de marque ; priorité au produit"],["sportflyer","puissance, vitesse, détermination","motion-blur,rim-light,grain,speed-lines","Condensée athlétique, graisse forte et chiffres imposants"],["countdownflyer","attente, urgence, curiosité","radial-blur,gradient-map,spotlight,fine-noise","Chiffre dominant, display forte, détails sobres"],["discountflyer","opportunité, enthousiasme, clarté","color-block,geometric-cutout,contact-shadow,fine-noise","Chiffres et prix dominants, sans-serif commerciale nette"],["graphicdesignflyer","curiosité, audace, créativité","paper-fold,prism,halftone,geometric-cutout","Typographie expérimentale contrôlée, contraste avec une sans-serif neutre"],["eventticketflyer","exclusivité, anticipation, confiance","paper,print-register,matte-finish,emboss","Sans-serif lisible, numéros clairs, hiérarchie fonctionnelle"],["registrationflyer","envie de participer, simplicité, confiance","soft-shadow,geometric-cutout,prism,fine-noise","Sans-serif moderne, CTA prioritaire et lisible"],["newyearflyer","renouveau, joie, émerveillement","bokeh,light-leak,film-grain,soft-light","Display festive, serif ou sans-serif selon le public"],["educationflyer","curiosité, motivation, confiance","color-block,soft-light,geometric-cutout,contact-shadow","Sans-serif accessible, hiérarchie pédagogique"],["gamingflyer","immersion, compétition, tension","neon-edge,chromatic-aberration,depth-of-field,spotlight","Display techno lisible, sans-serif compacte"],["awardsflyer","prestige, reconnaissance, fierté","spotlight,matte-finish,soft-shadow,gold-foil","Serif cérémonielle ou grotesque premium, métal seulement si justifié"]].map(([cmd,emotion,effects,type])=>[cmd,{emotion,effects:effects.split(','),type}]));
export function visualDirection(catalog,state){
 const cmd=catalog.aliases[state.command]?.category||state.command;
 const p=VISUAL_PRESETS[cmd]||{emotion:'curiosité, impact, clarté',effects:['soft-light','film-grain','contact-shadow'],type:'Typographie expressive et lisible, adaptée au sujet'};
 const chosen=Array.isArray(state.overlays)?state.overlays.filter(x=>typeof x==='string'&&EFFECTS.includes(x)):[];
 const intensity=['subtle','balanced','expressive'].includes(state.effectIntensity)?state.effectIntensity:'balanced';
 const explicit=state.overlays?.includes('clean');
 const treatment=explicit?'subtle':intensity;
 const count=treatment==='subtle'?2:treatment==='expressive'?4:3;
 const effects=chosen.length?Array.from(new Set(chosen)):p.effects.slice(0,count);
 const emotion=EMOTIONS.includes(state.emotion)&&state.emotion!=='auto'?state.emotion:p.emotion;
 return {emotion,effects,intensity:treatment,typography:p.type};
}

export function generate(catalog,state){
 const {category,refs}=optionsFor(catalog,state.command),reference=refs.find(r=>r.id===state.reference);
 const mode=['makeeventflyerrandomdata','flyersventchurchrandom'].includes(state.command)?'random':state.mode;
 const style=reference?.style||state.style||'auto',palette=state.paletteMode==='reference'&&reference?reference.palette.join(', '):state.paletteMode==='custom'?normalize(state.palette)||'auto':'auto';
 const visual=visualDirection(catalog,state);
 const entries=Object.entries(state.fields||{}).filter(([,v])=>normalize(v));
 return ['/'+state.command+(mode==='random'?' random':''),'--style '+style,...(reference?['--reference '+reference.id]:[]),'--format '+state.format,'--language '+state.language,'--quality '+state.quality,'--palette '+palette,'--emotion '+visual.emotion,'--overlays '+visual.effects.join(', '),'--effect-intensity '+visual.intensity,'--photo '+state.photo,'--support '+state.support,'--no-ai-vibe','--original-composition','--quality-control',state.research!==false?'--research-first Pinterest, Behance, Dribbble, Adobe, portfolios et bibliothèques de templates ; recherche visuelle ciblée avant création.':'--use-existing-design-library','','DIRECTION ARTISTIQUE — 5DESIGN / 5DEV · EMOTIONAL VISUAL SYSTEM V5.0',category?.rule||'Choisir une famille adaptée au brief.',...(reference?['Composition : '+reference.comp,'Typographies suggérées : '+reference.font,'Effets observés : '+reference.effects,'Principe : '+reference.tip,'Ne pas reproduire le visuel, les personnes, les logos, les signatures ou les coordonnées de la référence.']:[]),...(state.research!==false?[
 'RECHERCHE VISUELLE PRÉALABLE — si les outils web sont disponibles, chercher plusieurs créations professionnelles réelles correspondant exactement à la famille, au sous-style, au support, au public et à l’émotion du brief. Explorer Pinterest, Behance, Dribbble, portfolios de graphistes, Adobe et bibliothèques de templates comme Envato et Freepik. Viser 5 à 10 références distinctes, issues de plusieurs sources accessibles ; ne pas prétendre avoir exploré tout le web ni consulté des pages inaccessibles.',
 'ANALYSE ET EXTRACTION — examiner réellement les références visuelles : grille, masses, point focal, cadrage, détourage, plans, perspective, couleurs, contrastes, familles typographiques, lettering, crénage, lumière, flashs, lens flares, prismes, overlays, matières, formes 2D et 3D, tracés, éléments de collage, ombres et retouches. Identifier le rôle émotionnel et fonctionnel de chaque technique ; distinguer les observations des hypothèses. Relever les liens consultés et leurs enseignements dans les notes de conception, jamais sur le visuel final.',
 'SYNTHÈSE ORIGINALE — croiser les enseignements de plusieurs références, retenir les techniques utiles au concept et les recomposer avec une nouvelle composition, une nouvelle palette si nécessaire, des sujets adaptés et un traitement cohérent. Ne pas copier un template, reprendre un logo, une identité, une signature ou un portrait réel sans autorisation. Ne pas prétendre avoir téléchargé des assets Photoshop ; utiliser uniquement les éléments fournis ou autorisés, ou créer des équivalents originaux.',
 'Si la recherche ou les images sources ne sont pas accessibles, le signaler et utiliser les références fournies et le catalogue existant ; ne jamais inventer des sources ou des observations.'
 ]:['RECHERCHE LOCALE — analyser les références de la bibliothèque et celles fournies, sans prétendre avoir effectué une recherche en ligne.']),
 'ÉMOTION VISUELLE OBLIGATOIRE — même pour une création simple, classique ou minimale. Intention : '+visual.emotion+'. Concevoir une scène, un geste, une expression, une tension graphique ou un traitement de matière qui fait ressentir cette intention avant de lire le texte.',
 'CONCEPT ET COMPOSITION — définir un point focal, un parcours du regard, une grille, un rythme, des proportions et des espaces négatifs. Le visuel doit être mémorable, vivant et clean ; ne pas confondre richesse visuelle avec surcharge.',
 'TYPOGRAPHIE — '+visual.typography+'. Choisir des familles crédibles selon la culture du projet, définir une hiérarchie titre / information / détail, soigner crénage, interlignage, tracking, contrastes et alignements. Généralement une ou deux familles complémentaires ; lettering sur mesure si pertinent. Jamais de police générique par défaut, ni extrusion, contour ou dorure systématiques.',
 'EFFETS VISUELS INTENTIONNELS — '+visual.effects.join(', ')+'. Intensité : '+visual.intensity+'. Attribuer à chaque effet une fonction (attirer, encadrer, créer du relief, unifier ou guider le regard) et un plan (arrière-plan, sujet, premier plan). Les intégrer avec masques, transparence, lumière, ombres et matières cohérentes. Prisma = réfraction optique localisée, pas arc-en-ciel décoratif partout. Papier = grain, collage, pli ou découpe au service du concept. Préserver les visages, le texte et les prix.',
 'PHOTOGRAPHIE ET PROFONDEUR — expressions naturelles, poses expressives, lumière principale et contre-jour cohérents, détourage précis, retouche réaliste, séparation des plans. En typographie pure, produire le mouvement par échelle, contraste, rythme, matière et composition plutôt que d’ajouter des portraits.',
 'ADAPTATION AU SUPPORT — pour une vidéo ou un motion design, travailler rythme, transitions motivées, mouvement, continuité et lisibilité ; pour le web ou une application, ajouter feedback visuel, micro-interactions fluides, hiérarchie, contraste accessible et respect de la réduction de mouvement. Ne pas simuler une animation sur un flyer fixe.',
 'CONTRÔLE CRÉATIF AVANT LIVRAISON — vérifier émotion perceptible au premier regard, pertinence du concept, lisibilité en miniature, cohérence typographique, qualité du détourage, contraste, marges, intégration des effets et absence de surcharge. Si un critère échoue, corriger avant livraison.','Préserver les photos et produits fournis ; ne pas inventer de portraits de personnes réelles. Aucun faux QR code ni revendication non vérifiée.','Vérifier orthographe, dates, heures, prix, contact et format. Ne jamais imprimer les instructions de génération sur le flyer.','',mode==='random'?'DONNÉES FICTIVES : inventer un événement ou produit clairement fictif ; pas de faux contact actif ni URL réelle.':'DONNÉES PERSONNALISÉES : ne pas inventer les informations réelles manquantes.',...entries.map(([k,v])=>k+' : '+normalize(v)),...(state.extra?['Directives supplémentaires : '+normalize(state.extra)]:[]),'Créer le flyer demandé ; si campagne complète, produire les supports séparément avec une identité cohérente.'].join('\n');
}
export function validate(state){const warnings=[];if(state.mode==='custom'&&!Object.values(state.fields||{}).some(v=>normalize(v)))warnings.push('Aucune donnée personnalisée renseignée.');if(state.paletteMode==='custom'&&(!state.palette||!state.palette.split(/[,\s]+/).filter(Boolean).every(x=>/^#[0-9a-f]{6}$/i.test(x))))warnings.push('Palette HEX invalide : utiliser #RRGGBB.');if(state.photo==='preserve-uploaded-photo')warnings.push('Joindre les photos originales au moteur de génération.');return warnings;}
