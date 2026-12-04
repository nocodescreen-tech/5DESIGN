import { VERIFIED_PRIMARY, VERIFIED_FALLBACK, VERIFIED_EXPERT } from '../vercel/nvidia.mjs';
import { retrieveRelevantKnowledge } from '../../public/modules/knowledge-base.mjs';

/**
 * 5DESIGN V10 — AI Orchestration Engine (LOT 07)
 * Maps 15 logical creative roles to verified NVIDIA NIM models with budget awareness.
 */

export const LOGICAL_AGENTS = [
  { id: 'creative_director', name: 'Creative Director', role: 'Direction artistique globale & concept', modelTier: 'primary', multimodal: false },
  { id: 'vision_analyst', name: 'Vision Analyst', role: 'Analyse visuelle et forensique d’images', modelTier: 'primary', multimodal: true },
  { id: 'composition_expert', name: 'Composition Expert', role: 'Grille, plans, hiérarchie, marges', modelTier: 'fast', multimodal: false },
  { id: 'typography_expert', name: 'Typography Expert', role: 'Familles, crénage, hiérarchie typographique', modelTier: 'fast', multimodal: false },
  { id: 'color_expert', name: 'Color Expert', role: 'Harmonies, contrastes, profils sRGB/CMJN', modelTier: 'fast', multimodal: false },
  { id: 'photoshop_expert', name: 'Photoshop Expert', role: 'Calques, masques, retouche non destructive', modelTier: 'primary', multimodal: false },
  { id: 'photography_expert', name: 'Photography Expert', role: 'Cadrage, focale, lumière, ombres', modelTier: 'primary', multimodal: false },
  { id: 'emotion_designer', name: 'Emotion Designer', role: 'Intention émotionnelle & perception', modelTier: 'fast', multimodal: false },
  { id: 'research_agent', name: 'Research Agent', role: 'Synthèse de références Pinterest/Behance', modelTier: 'fast', multimodal: false },
  { id: 'brand_strategist', name: 'Brand Strategist', role: 'Cohérence de marque & charte', modelTier: 'primary', multimodal: false },
  { id: 'quality_inspector', name: 'Quality Inspector', role: 'Contrôle critique & checklist pré-export', modelTier: 'fast', multimodal: false },
  { id: 'prompt_engineer', name: 'Prompt Engineer', role: 'Structuration commandes 5DESIGN & générateurs', modelTier: 'fast', multimodal: false },
  { id: 'memory_manager', name: 'Memory Manager', role: 'Compression contextuelle & restauration', modelTier: 'fast', multimodal: false },
  { id: 'reconstruction_expert', name: 'Reconstruction Expert', role: 'Reverse Design & arbre de calques', modelTier: 'expert', multimodal: false },
  { id: 'knowledge_retrieval', name: 'Knowledge Retrieval Agent', role: 'Sélection ciblée de fiches techniques', modelTier: 'local', multimodal: false },
];

export function selectModelForAgent(agentId, mode = 'balanced') {
  const agent = LOGICAL_AGENTS.find((a) => a.id === agentId);
  if (!agent) return VERIFIED_PRIMARY;
  if (agent.multimodal) return VERIFIED_PRIMARY;
  if (mode === 'fast') return VERIFIED_FALLBACK;
  if (mode === 'expert' && agent.modelTier !== 'fast') return VERIFIED_EXPERT;
  return agent.modelTier === 'fast' ? VERIFIED_FALLBACK : VERIFIED_PRIMARY;
}

export function planOrchestration(intent, context = {}, mode = 'balanced') {
  const agents = ['creative_director', 'knowledge_retrieval'];
  if (intent === 'analyze_image') agents.push('vision_analyst', 'composition_expert', 'typography_expert', 'color_expert');
  else if (intent === 'reverse_design') agents.push('reconstruction_expert', 'photoshop_expert', 'typography_expert');
  else if (intent === 'command_pro') agents.push('emotion_designer', 'prompt_engineer', 'quality_inspector');
  else if (intent === 'brand_campaign') agents.push('brand_strategist', 'composition_expert');
  else agents.push('photoshop_expert', 'quality_inspector');

  const kbDomain = intent === 'reverse_design' ? 'photoshop' : intent === 'brand_campaign' ? '5dev-system' : 'all';
  const knowledge = retrieveRelevantKnowledge(context.query || intent, kbDomain, [], 3);

  return {
    intent,
    mode,
    selectedAgents: agents.map((id) => ({
      ...LOGICAL_AGENTS.find((a) => a.id === id),
      assignedModel: selectModelForAgent(id, mode),
    })),
    retrievedKnowledge: knowledge.map((k) => ({ id: k.id, title: k.title, domain: k.domain, status: k.status })),
  };
}
