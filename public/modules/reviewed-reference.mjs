import {cleanVisualStructure} from './visual-structure.mjs';
import {referenceLineBreaks} from './visual-to-design-ir.mjs';

export function withReviewedReference(report,json,exactHeadline){
 if(!report?.measured||!Array.isArray(report.regions))throw Error('Ouvre d’abord un rapport du Lab.');
 if(typeof json!=='string'||json.length>22000)throw Error('Les annotations dépassent la taille autorisée.');
 let parsed;try{parsed=JSON.parse(json)}catch{throw Error('Les annotations doivent être un objet JSON valide.')}
 const {structure,rejected}=cleanVisualStructure(parsed);
 if(!structure?.elements.length||rejected.elements||rejected.occlusions)throw Error('Vérifie les rôles, positions, lignes et intersections du plan annoté.');
 const headings=structure.elements.filter(e=>e.role==='headline');
 if(headings.length>1||headings.some(e=>e.lines?.length&&!referenceLineBreaks(exactHeadline,e.lines)))throw Error('Les lignes du plan ne reconstituent pas le titre exact du projet.');
 return {id:report.id,title:report.title,measured:report.measured,regions:[{zone:'global',structure}],reviewed:true};
}
