export const normalize=s=>String(s??'').trim();
export function optionsFor(catalog,command){
 const alias=catalog.aliases[command],primary=alias?.category||command;
 const category=enrichCatalog(catalog).categories.find(c=>c.cmd===primary);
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
export const EXTRA_CATEGORIES=[
 {cmd:'weekendflyer',name:'Bon week-end',styles:['typographic-cutout','studio-color-block','tropical-editorial','relaxed-lifestyle'],inputs:'Message de salutation, signature facultative',rule:'Une salutation chaleureuse, sans lieu, prix ni lien imposé.'},
 {cmd:'greetingflyer',name:'Salutations & vœux',styles:['editorial-greeting','typographic-poster','photographic-collage'],inputs:'Occasion, message, signature facultative',rule:'Transmettre une émotion sans inventer un événement.'}
];
export function enrichCatalog(c){return {...c,categories:[...c.categories,...EXTRA_CATEGORIES.filter(x=>!c.categories.some(y=>y.cmd===x.cmd))]}}
export function kindFor(c,s){
 if(['greeting','event','commercial','editorial'].includes(s.kind))return s.kind;
 const cmd=c.aliases[s.command]?.category||s.command;
 if(['weekendflyer','greetingflyer','newyearflyer'].includes(cmd))return 'greeting';
 if(['productflyer','restaurantflyer','discountflyer','businessflyer','fashionflyer','graphicdesignflyer'].includes(cmd))return 'commercial';
 return 'event';
}
const FIELDS={
 greeting:['Occasion / titre','Message principal','Message secondaire','Signature / marque (facultative)','Informations complémentaires'],
 event:['Événement / produit','Nom / organisateur','Date et heure','Lieu','Prix et devise','Contacts et réseaux','Lien / inscription (facultatif)','Informations complémentaires'],
 commercial:['Événement / produit','Nom / organisateur','Bénéfice / offre','Prix et devise','Contacts et réseaux','Lien / inscription (facultatif)','Informations complémentaires'],
 editorial:['Occasion / titre','Message principal','Message secondaire','Signature / marque (facultative)','Informations complémentaires']
};
export const fieldNames=(c,s)=>FIELDS[kindFor(c,s)];
export function activeFields(c,s){const fields=s.fields||{},allowed=new Set([...fieldNames(c,s),'Événement']);if(['greeting','editorial'].includes(kindFor(c,s))){allowed.add('Événement / produit');allowed.add('Nom / organisateur')}return Object.entries(fields).filter(([k,v])=>allowed.has(k)&&normalize(v))}
const SCENES={
 weekendflyer:['joie, liberté, détente','film-grain,prism,contact-shadow,light-leak','Display droite extra-wide ou ultra-condensée ; grotesque neutre','Photographie sharp d’une personne en mouvement ou en détente, sur un plateau coloré. Le sujet traverse le titre par détourage et masque ; ombre de contact crédible, premier plan graphique.','#F8F2E7, #1469CE, #FF792B','happy weekend flyer creative Photoshop typography cutout','Bon week-end','Prenez le temps de souffler, de sourire et de profiter de chaque instant.'],
 greetingflyer:['joie, attention, chaleur','soft-light,film-grain,geometric-cutout,contact-shadow','Display droite expressive ; sans-serif lisible','Faire dialoguer le message, le sujet ou un symbole et les formes ; créer une scène originale sans événement inventé.','#F8F2E7, #1763BB, #F7A04C','creative greeting poster typography photoshop','Belle journée','Que cette journée vous apporte de beaux moments.'],
 newyearflyer:['joie, renouveau, émerveillement','light-leak,film-grain,bokeh,prism','Display droite expressive ; chiffres sur mesure','Mettre la nouvelle année au cœur de la composition ; intégrer les chiffres dans la scène avec matière et profondeur, sans dorure systématique.','#F8F4E9, #2555BF, #FF8252','happy new year poster creative typography photoshop','Bonne année','Que cette nouvelle année soit remplie de paix, de joie et de belles réussites.'],
 nightclubflyer:['énergie, anticipation','rim-light,prism,film-grain,torn-paper','Druk Wide ou Bison droite ; détails en Satoshi','Portrait naturel détouré, titre passant derrière une épaule, flash et contre-jour motivés ; détails regroupés.','#F6E8D7, #D83D32, #222C43','African nightclub flyer Photoshop typography','', ''],
 concertflyer:['intensité, excitation','spotlight,film-grain,cutout-outline,halftone','Display condensée droite ; grotesque neutre','Artiste dominant détouré, plans distincts, titre intercalé avec les portraits. Ne pas inventer les participants.','#F6E9D6, #2458D2, #F45F39','African concert poster creative photomontage','', ''],
 churcheventflyer:['espérance, foi','volumetric-light,soft-light,film-grain,radial-rays','Serif éditoriale droite ou grotesque condensée','Portrait naturel ou symbole central, faisceau lumineux motivé, titre lié au sujet ; espace pour le message.','#F8F4EA, #225D67, #E0B56A','modern church Sunday flyer Photoshop','', ''],
 productflyer:['désir, confiance','glass-caustics,contact-shadow,soft-light,gloss-reflection','Grotesque géométrique droite','Produit hero sur podium ou dans une scène utile ; titre intégré à la perspective, ombre et reflets réalistes.','#F5F2EA, #296D69, #D9E7DE','premium product advertising Photoshop campaign','', ''],
 fashionflyer:['élégance, désir','window-light,film-grain,soft-shadow,selective-color','Serif fashion droite ou Neue Montreal','Portrait fashion naturel, titre partiellement occulté par le vêtement, marges éditoriales.','#F6EBDD, #244675, #D57755','fashion editorial campaign poster','', ''],
 graphicdesignflyer:['curiosité, créativité','paper-fold,prism,halftone,geometric-cutout','Display expérimentale droite ; grotesque neutre','Le titre devient un objet de la scène ; découpes, formes 3D motivées, une composition originale.','#F5F1E7, #5747DD, #FF763D','creative graphic designer advertising poster','', ''],
 eventcampaignflyer:['anticipation, élégance','prism,film-grain,contact-shadow,light-leak','Display droite forte ou serif éditoriale','Visuel hero, titre dominant, détails regroupés ; chiffres uniquement pour un véritable décompte.','#F7F0E3, #2756A5, #E77F54','premium event campaign today flyer editorial','', '']
};
export function creativeProfile(c,s){
 const cmd=s.command==='eventcampaignflyer'&&s.support!=='countdown'?'eventcampaignflyer':c.aliases[s.command]?.category||s.command;
 const row=SCENES[cmd],p=VISUAL_PRESETS[cmd]||VISUAL_PRESETS.businessflyer,cat=enrichCatalog(c).categories.find(x=>x.cmd===cmd);
 if(row){const [emotion,fx,type,scene,palette,query,title,copy]=row;return {emotion,effects:fx.split(','),type,scene,palette,query,title,copy}}
 return {...p,scene:'Mettre en scène le sujet propre à '+(cat?.name||'ce brief')+' ; titre intercalé par masque si pertinent, formes significatives, lumière et ombres de contact cohérentes. Pas de photo décorative générique.',palette:'auto — 2 à 3 couleurs adaptées au contenu et au contraste',query:(cat?.name||'creative event')+' professional Photoshop poster typography photomontage',title:'',copy:''}
}
export function effectPlan(effects){
 const rules=['découpe ou matière localisée, texte intact','grain discret en finition, jamais sur les yeux','réfraction ou flash localisé à la périphérie, source lumineuse plausible','lumière principale et contre-jour cohérents','séparation des plans, sujet net et ombres de contact','forme significative en plan intermédiaire','matière sur une surface précise, pas de métal automatique','colorimétrie finale, tons chair préservés'];
 return effects.map(x=>x+' : '+(rules[Object.values(EFFECT_GROUPS).findIndex(a=>a.includes(x))]||'intégration motivée')).join(' ; ')
}

export function visualDirection(catalog,state){
 const cmd=catalog.aliases[state.command]?.category||state.command;
 const p=creativeProfile(catalog,state);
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
 const style=reference?.style||state.style||'auto',profile=creativeProfile(catalog,state),kind=kindFor(catalog,state),visual=visualDirection(catalog,state);
 const palette=state.paletteMode==='reference'&&reference?reference.palette.join(', '):state.paletteMode==='custom'?normalize(state.palette)||'auto':state.tone==='dark'?'palette sombre justifiée par le concept':profile.palette;
 const entries=activeFields(catalog,state),greeting=kind==='greeting'||kind==='editorial';
 const research=state.research!==false;
 const header=['/'+state.command+(mode==='random'?' random':''),'--style '+style,...(reference?['--reference '+reference.id]:[]),'--format '+(state.format||'9:16'),'--language '+(state.language||'fr'),'--quality '+(state.quality||'premium'),'--intent '+kind,'--emotion '+visual.emotion,'--palette '+palette,'--overlays '+visual.effects.join(', '),'--effect-intensity '+visual.intensity,'--photo '+(state.photo||'auto'),'--support '+(state.support||'main-flyer'),'--no-ai-vibe --sharp --original-composition'];
 const data=mode==='random'?(greeting?['SALUTATION — proposer un texte adapté, sans inventer un événement, une date, un lieu, un prix, un contact, un lien ou un QR code.',...(profile.title?['Titre proposé : '+profile.title,'Message proposé : '+profile.copy]:[])]:['DONNÉES FICTIVES — inventer un exemple clairement fictif ; seulement les détails nécessaires. Aucun faux contact actif ni URL réelle.']):['DONNÉES PERSONNALISÉES — reproduire les informations fournies exactement ; omettre les détails absents.',...entries.map(([k,v])=>k+' : '+normalize(v))];
 const rule=state.command==='eventcampaignflyer'&&state.support!=='countdown'?'Annonce : pas de compte à rebours imposé.':category?.rule;
 return [...header,'','BRIEF CRÉATIF · 5DESIGN V5.1',...data,...(greeting?['Aucun lien, QR code, adresse, prix, date ou CTA commercial obligatoire ; ne les ajouter que si explicitement demandé.']:['Lien, réservation, contact et CTA uniquement si pertinents et fournis.']),...(rule?[rule]:[]),...(state.extra?['Directives : '+normalize(state.extra)]:[]),'',
 research?'RECHERCHE VISUELLE PRÉALABLE — Pinterest en priorité : '+profile.query+'. Examiner 5 à 10 références pertinentes si accessibles ; analyser composition, lettres, masques, lumière et matières. Behance/portfolios uniquement en complément. Si inaccessible, le dire et utiliser les références fournies ; ne jamais inventer des sources.':'RECHERCHE LOCALE — analyser les références fournies et la bibliothèque, sans prétendre avoir consulté le web.',
 ...(reference?['Référence : '+reference.name+' | '+reference.comp+' | '+reference.font+' | '+reference.effects]:[]),
 'ANALYSE ET EXTRACTION / SYNTHÈSE ORIGINALE — retenir les techniques observées, jamais copier une identité ou une composition complète.',
 'ÉMOTION VISUELLE OBLIGATOIRE — '+visual.emotion+'. Donner au sujet une expression ou un geste authentique ; créer une sensation avant la lecture.',
 'COMPOSITION PAR CALQUES — '+(normalize(state.scene)||profile.scene)+' Respecter la grille, marges, hiérarchie et interaction entre sujet, lettres et formes. Éviter les cartes UI, anneaux, couronnes ou stickers automatiques.',
 'TYPOGRAPHIE — '+(state.typeChoice&&state.typeChoice!=='auto'?state.typeChoice+' ; ':'')+visual.typography+'. Titre droit, sans italique par défaut ; travailler crénage, graisses, contrastes et masques. Deux familles au maximum par défaut, aucun or 3D systématique.',
 'LUMIÈRE & COULEUR — '+(state.tone==='light'?'fond lumineux, contrastes lisibles, pas de thème sombre.':state.tone==='dark'?'ambiance sombre motivée, sans écraser le sujet.':'palette adaptée au message, sans saturation artificielle.'),
 'EFFETS PAR PLAN — '+effectPlan(visual.effects)+'. Intensité '+visual.intensity+' ; sélectionner les formes 2D/3D selon leur fonction, sans remplir chaque espace.',
 'PHOTO SHARP — sujet et détails nets, texture de peau naturelle, détourage précis, éclairage crédible ; flou réservé aux plans secondaires. Préserver les images fournies et ne pas inventer de portraits réels.',
 ...(state.detailLevel==='expert'?['EXÉCUTION — définir les plans arrière/intermédiaire/avant, les zones de masquage du titre, le placement exact des sources de lumière et les zones réservées à la lecture. Contrôler les ombres de contact, la perspective et le rapport d’échelle ; ajuster les effets séparément.']:[]),
 'CONTRÔLE CRÉATIF — lisibilité en miniature, orthographe, émotion, netteté, proportions, typographie, réalisme des effets. Corriger tout défaut ; ne pas imprimer les instructions. Livrer le visuel demandé.'
 ].join('\n');
}
export function validate(state){const warnings=[];if(state.mode==='custom'&&!Object.values(state.fields||{}).some(v=>normalize(v)))warnings.push('Aucune donnée personnalisée renseignée.');if(state.paletteMode==='custom'&&(!state.palette||!state.palette.split(/[,\s]+/).filter(Boolean).every(x=>/^#[0-9a-f]{6}$/i.test(x))))warnings.push('Palette HEX invalide : utiliser #RRGGBB.');if(state.photo==='preserve-uploaded-photo')warnings.push('Joindre les photos originales au moteur de génération.');return warnings;}
