/**
 * 5DESIGN V10 — Memory Engine & Context Compression (LOT 08)
 * 5-layer memory architecture with token-budget awareness and non-destructive restore points.
 */

export function estimateTokens(input) {
  const str = typeof input === 'string' ? input : JSON.stringify(input || '');
  // Conservative ~3.5 chars per token for French/structured text
  return Math.ceil(str.length / 3.5);
}

export function createMemoryState(projectId = 'default') {
  return {
    projectId,
    immediateMessages: [], // Layer 1: recent turns
    projectMemory: {       // Layer 2: validated facts, exact copy, constraints
      objectives: '',
      exactTexts: [],
      constraints: [],
      decisions: [],
      rejectedProposals: [],
      references: [],
    },
    creativeMemory: {      // Layer 3: user preferences & style rules
      preferredStyles: [],
      likedTechniques: [],
      rejectedTechniques: [],
      notes: '',
    },
    documentMemory: {      // Layer 4: full reports & Visual DNA IDs (never destructively compressed)
      reportIds: [],
      visualDnaIds: [],
      knowledgeIds: [],
    },
    compressedSummary: '', // Layer 5: incremental summary of older turns
    restorePoints: [],
    metrics: {
      lastTokensBefore: 0,
      lastTokensAfter: 0,
      compressionCount: 0,
    },
  };
}

export function needsCompression(memory, maxContextTokens = 16000, expectedReplyTokens = 1500) {
  const totalTokens =
    estimateTokens(memory.immediateMessages) +
    estimateTokens(memory.projectMemory) +
    estimateTokens(memory.creativeMemory) +
    estimateTokens(memory.compressedSummary);
  const budget = maxContextTokens - expectedReplyTokens;
  return {
    totalTokens,
    budget,
    shouldCompress: totalTokens > budget * 0.72 || (memory.immediateMessages?.length || 0) >= 10,
  };
}

export function applyCompressionResult(memory, summaryText, keptRecentCount = 4) {
  if (typeof summaryText !== 'string' || !summaryText.trim()) {
    throw Error('INVALID_COMPRESSION_SUMMARY');
  }
  const tokensBefore = estimateTokens(memory.immediateMessages) + estimateTokens(memory.compressedSummary);
  const snapshot = {
    id: `rp_${Date.now().toString(36)}`,
    createdAt: new Date().toISOString(),
    previousSummary: memory.compressedSummary,
    archivedMessagesCount: Math.max(0, memory.immediateMessages.length - keptRecentCount),
    messagesSnapshot: structuredClone(memory.immediateMessages),
  };

  const kept = memory.immediateMessages.slice(-keptRecentCount);
  const next = {
    ...memory,
    immediateMessages: kept,
    compressedSummary: summaryText.trim(),
    restorePoints: [...(memory.restorePoints || []).slice(-4), snapshot],
    metrics: {
      lastTokensBefore: tokensBefore,
      lastTokensAfter: estimateTokens(kept) + estimateTokens(summaryText),
      compressionCount: (memory.metrics?.compressionCount || 0) + 1,
    },
  };
  return next;
}

export function restoreMemoryPoint(memory, restorePointId) {
  const rp = (memory.restorePoints || []).find((p) => p.id === restorePointId);
  if (!rp) throw Error('RESTORE_POINT_NOT_FOUND');
  return {
    ...memory,
    immediateMessages: structuredClone(rp.messagesSnapshot),
    compressedSummary: rp.previousSummary,
  };
}
