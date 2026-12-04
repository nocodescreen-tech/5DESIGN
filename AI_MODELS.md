# 5DESIGN V10 — AI MODELS & ORCHESTRATION

## Catalogue NVIDIA NIM vérifié dans le code existant
- **Primary (équilibré & multimodal)** : `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning`
- **Fast / Fallback (rapide & structuré)** : `nvidia/nemotron-3.5-bolt-e4b`
- **Expert (raisonnement complexe)** : `nvidia/nemotron-3-ultra-550b-a55b`

## Rôles logiques de l'orchestrateur V10
Les 15 agents logiques (Creative Director, Vision Analyst, Composition Expert, Typography Expert, Color Expert, Photoshop Expert, Photography Expert, Emotion Designer, Research Agent, Brand Strategist, Quality Inspector, Prompt Engineer, Memory Manager, Reconstruction Expert, Knowledge Retrieval Agent) partagent les modèles vérifiés ci-dessus selon un routage optimisé (vitesse, multimodalité, fiabilité JSON, budget).

## Règles d'intégrité
- Aucun appel réseau NVIDIA sans action explicite (ou option Live AI explicitement activée avec debounce >= 45s).
- Vérification des capacités réelles avant sélection ; aucune capacité inventée.
- Filtrage strict des blocs `reasoning_content` en streaming : seul le contenu final est transmis au client.
