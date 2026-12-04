/**
 * Resumable step-based job engine compatible with Vercel 60s serverless limits.
 * Each step executes atomically and checkpoints its output so partial failures
 * can resume from the last completed step without restarting from scratch.
 */
export const JOB_STATUSES = ['pending', 'running', 'partial', 'completed', 'failed', 'cancelled'];

export function createJobState(jobType, steps, meta = {}) {
  return {
    id: meta.id || `job_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    jobType,
    status: 'pending',
    steps: steps.map((name, index) => ({
      name,
      index,
      status: 'pending',
      startedAt: null,
      completedAt: null,
      error: null,
      output: null,
    })),
    currentStepIndex: 0,
    progress: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function advanceJobStep(job, stepName, result, error = null) {
  const next = structuredClone(job);
  const step = next.steps.find((s) => s.name === stepName);
  if (!step) throw Error('JOB_STEP_NOT_FOUND');

  const now = new Date().toISOString();
  step.startedAt ||= now;
  if (error) {
    step.status = 'failed';
    step.error = String(error);
    next.status = next.steps.some((s) => s.status === 'completed') ? 'partial' : 'failed';
  } else {
    step.status = 'completed';
    step.completedAt = now;
    step.output = result;
    step.error = null;
  }

  const completedCount = next.steps.filter((s) => s.status === 'completed').length;
  next.progress = Math.round((completedCount / next.steps.length) * 100);
  const nextPending = next.steps.findIndex((s) => s.status === 'pending' || s.status === 'failed');
  next.currentStepIndex = nextPending === -1 ? next.steps.length : nextPending;
  if (!error) {
    next.status = completedCount === next.steps.length ? 'completed' : 'running';
  }
  next.updatedAt = now;
  return next;
}

export function getResumableSteps(job) {
  return (job?.steps || []).filter((s) => s.status !== 'completed').map((s) => s.name);
}
