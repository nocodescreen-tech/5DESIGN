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

/**
 * Real multi-agent execution engine:
 * 1. Retrieves targeted knowledge (local, 0 tokens).
 * 2. Executes independent domain experts in parallel via `runAgentFn`.
 * 3. Runs sequential synthesis (Creative Director) and validation (Quality Inspector).
 * 4. Detects contradictions and returns full execution trace.
 */
export async function executeOrchestration(intent, context = {}, mode = 'balanced', runAgentFn) {
  if (typeof runAgentFn !== 'function') throw Error('ORCHESTRATOR_RUNNER_REQUIRED');
  const plan = planOrchestration(intent, context, mode);
  const trace = [];
  const knowledgeSummary = plan.retrievedKnowledge.map((k) => `${k.title} (${k.domain})`).join(' ; ');

  // Phase 1: Parallel specialist agents (excluding director & inspector which run sequentially)
  const parallelAgents = plan.selectedAgents.filter(
    (a) => a.id !== 'knowledge_retrieval' && a.id !== 'creative_director' && a.id !== 'quality_inspector'
  );

  const specialistOutputs = await Promise.all(
    parallelAgents.map(async (agent) => {
      const t0 = Date.now();
      try {
        const output = await runAgentFn({
          agent,
          prompt: `[Rôle: ${agent.name}] ${agent.role}. Connaissances pertinentes: ${knowledgeSummary}. Contexte: ${JSON.stringify(context).slice(0, 4000)}`,
        });
        const entry = { agentId: agent.id, model: agent.assignedModel, status: 'ok', ms: Date.now() - t0, output };
        trace.push(entry);
        return entry;
      } catch (e) {
        const entry = { agentId: agent.id, model: agent.assignedModel, status: 'failed', ms: Date.now() - t0, error: String(e?.message || e) };
        trace.push(entry);
        return entry;
      }
    })
  );

  // Phase 2: Sequential synthesis by Creative Director
  const director = plan.selectedAgents.find((a) => a.id === 'creative_director') || LOGICAL_AGENTS[0];
  const okSpecialists = specialistOutputs.filter((s) => s.status === 'ok');
  let synthesis = '';
  const tDir = Date.now();
  try {
    synthesis = await runAgentFn({
      agent: director,
      prompt: `[Synthèse Creative Director] Fusionne ces analyses spécialisées sans inventer de faits : ${JSON.stringify(okSpecialists.map((s) => ({ agent: s.agentId, output: s.output }))).slice(0, 6000)}`,
    });
    trace.push({ agentId: director.id, model: director.assignedModel, status: 'ok', ms: Date.now() - tDir, output: synthesis });
  } catch (e) {
    trace.push({ agentId: director.id, model: director.assignedModel, status: 'failed', ms: Date.now() - tDir, error: String(e?.message || e) });
  }

  // Phase 3: Real Quality Inspector execution & contradiction detection
  const contradictions = [];
  if (okSpecialists.length < parallelAgents.length) {
    contradictions.push(`${parallelAgents.length - okSpecialists.length} agent(s) spécialisé(s) en échec ; synthèse partielle.`);
  }

  const inspector = LOGICAL_AGENTS.find((a) => a.id === 'quality_inspector');
  let qualityReport = null;
  const tInsp = Date.now();
  try {
    qualityReport = await runAgentFn({
      agent: { ...inspector, assignedModel: selectModelForAgent('quality_inspector', mode) },
      prompt: `[Contrôle Quality Inspector] Vérifie la cohérence, détecte d'éventuelles contradictions entre ces sorties spécialistes et la synthèse, et signale tout fait non vérifié. Spécialistes: ${JSON.stringify(okSpecialists.map((s) => ({ agent: s.agentId, output: s.output }))).slice(0, 3500)} | Synthèse: ${String(synthesis).slice(0, 2500)}`,
    });
    trace.push({ agentId: inspector.id, model: selectModelForAgent('quality_inspector', mode), status: 'ok', ms: Date.now() - tInsp, output: qualityReport });
    if (/contradiction|incohérence|conflit/i.test(String(qualityReport))) {
      contradictions.push(`Quality Inspector : ${String(qualityReport).slice(0, 300)}`);
    }
  } catch (e) {
    trace.push({ agentId: inspector.id, model: selectModelForAgent('quality_inspector', mode), status: 'failed', ms: Date.now() - tInsp, error: String(e?.message || e) });
  }

  return {
    intent,
    mode,
    retrievedKnowledge: plan.retrievedKnowledge,
    trace,
    synthesis,
    qualityReport,
    contradictions,
    completedAgents: trace.filter((t) => t.status === 'ok').length,
    totalAgents: trace.length,
  };
}
