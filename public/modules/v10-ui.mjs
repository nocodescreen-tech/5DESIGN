import { buildEstimatedLayerTree, generateSchematicSvg, exportReverseDesignMarkdown } from './reverse-design.mjs';
import { extractVisualDna, mixVisualDna } from './visual-dna.mjs';
import { retrieveRelevantKnowledge, KNOWLEDGE_DOMAINS } from './knowledge-base.mjs';
import { evaluateBriefLocally, PRE_EXPORT_CHECKLIST } from './quality-control.mjs';
import { FIVE_DEV_BRAND_PRESET, CAMPAIGN_DELIVERABLE_TYPES, FORMAT_SPECS, checkBrandConsistency, adaptCampaignDeliverable } from './brand-campaign.mjs';
import { measureImagePixels, planAdaptiveRegions } from './visual-intelligence.mjs';

const $ = (id) => document.getElementById(id);
const el = (tag, text, cls) => {
  const x = document.createElement(tag);
  if (text != null) x.textContent = text;
  if (cls) x.className = cls;
  return x;
};

let currentReverse = null;
let savedDnas = [];
let savedBrands = [FIVE_DEV_BRAND_PRESET];
let lastLocalMetrics = null;

async function v10Api(domain, method = 'GET', id = '', body) {
  const r = await fetch('/api/v10/' + domain + (id ? '/' + encodeURIComponent(id) : ''), {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(d.error || 'Erreur API V10');
  return d;
}

// Theme management (Light / Dark)
function initTheme() {
  const saved = localStorage.getItem('5design_theme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
  const sel = $('v10ThemeSelect');
  if (sel) {
    sel.value = saved;
    sel.onchange = () => {
      document.documentElement.setAttribute('data-theme', sel.value);
      localStorage.setItem('5design_theme', sel.value);
    };
  }
}

// Local Canvas pixel measurement when user selects a file in #labImage
function initLocalPixelLab() {
  const input = $('labImage');
  if (!input) return;
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      const maxDim = 512;
      const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      lastLocalMetrics = measureImagePixels(data, bitmap.width, bitmap.height, file.size, file.type);
      const regions = planAdaptiveRegions(bitmap.width, bitmap.height, 'expert', lastLocalMetrics.edgeDensityIndex);
      bitmap.close();

      const box = $('v10LabMetrics');
      if (box) {
        box.replaceChildren(
          el('strong', `Mesures locales réelles : ${lastLocalMetrics.width}×${lastLocalMetrics.height} px (${lastLocalMetrics.orientation})`),
          el('p', `Luminance : ${lastLocalMetrics.meanLuminance} | Contraste : ${lastLocalMetrics.contrastIndex} | Saturation : ${lastLocalMetrics.meanSaturation}% | Régions adaptatives (Expert) : ${regions.length}`),
          el('p', `Palette mesurée : ${lastLocalMetrics.dominantPalette.map((p) => `${p.hex} (${p.frequencyPercent}%)`).join(', ')}`),
        );
      }
    } catch {
      /* handled by main lab listener */
    }
  });
}

// Reverse Design Workspace
function initReverseDesign() {
  const genBtn = $('v10ReverseGenerate');
  const expBtn = $('v10ReverseExportMd');
  const expSvgBtn = $('v10ReverseExportSvg');
  const expJsonBtn = $('v10ReverseExportJson');
  if (!genBtn) return;

  const downloadBlob = (content, filename, mime) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const render = () => {
    const mode = $('v10ReverseMode')?.value || 'content_adaptation';
    const cmdText = $('output')?.textContent || '';
    currentReverse = buildEstimatedLayerTree({
      localMetrics: lastLocalMetrics,
      comp: cmdText,
      effects: cmdText,
    }, mode);

    const svgBox = $('v10ReverseSvg');
    if (svgBox) svgBox.innerHTML = generateSchematicSvg(currentReverse);

    const list = $('v10ReverseLayers');
    if (list) {
      list.replaceChildren(...currentReverse.layers.map((l) => {
        const item = el('div', null, 'v10-layer-item');
        item.append(
          el('strong', `${l.name} — ${l.blendMode} (${l.opacity}%)`),
          el('span', `${l.role} | Masque : ${l.mask || 'Aucun'} | ${l.uncertainty}`),
        );
        return item;
      }));
    }
    if (expBtn) expBtn.disabled = false;
    if (expSvgBtn) expSvgBtn.disabled = false;
    if (expJsonBtn) expJsonBtn.disabled = false;
  };

  genBtn.onclick = render;
  if (expBtn) expBtn.onclick = () => currentReverse && downloadBlob(exportReverseDesignMarkdown(currentReverse), '5design-reverse-design.md', 'text/markdown;charset=utf-8');
  if (expSvgBtn) expSvgBtn.onclick = () => currentReverse && downloadBlob(generateSchematicSvg(currentReverse), '5design-reverse-schematic.svg', 'image/svg+xml;charset=utf-8');
  if (expJsonBtn) expJsonBtn.onclick = () => currentReverse && downloadBlob(JSON.stringify(currentReverse, null, 2), '5design-reverse-design.json', 'application/json');
}

// Visual DNA Workspace
function initVisualDna() {
  const extractBtn = $('v10DnaExtract');
  const mixBtn = $('v10DnaMix');
  if (!extractBtn) return;

  const renderDnaList = () => {
    const root = $('v10DnaList');
    if (!root) return;
    if (!savedDnas.length) {
      root.replaceChildren(el('p', 'Aucun Visual DNA extrait dans cette session.', 'muted'));
      return;
    }
    root.replaceChildren(...savedDnas.map((d) => {
      const card = el('div', null, 'v10-card');
      card.append(
        el('span', d.validationStatus, 'v10-badge'),
        el('h3', `${d.styleIdentity} · ${d.emotion}`),
        el('p', `Catégorie : ${d.category} | Palette : ${(d.colorSignature?.palette || []).join(', ') || 'Auto'}`),
        el('p', d.composition, 'muted'),
      );
      return card;
    }));
  };

  extractBtn.onclick = async () => {
    const dna = extractVisualDna({
      id: $('reference')?.value || 'brief_' + Date.now(),
      style: $('style')?.value || 'editorial',
      cmd: $('command')?.value || 'custom',
      emotion: $('emotion')?.value || 'prestige',
      palette: lastLocalMetrics?.dominantPalette?.map((p) => p.hex) || ['#161A21', '#FF7900', '#FFFFFF'],
      comp: $('scenePreview')?.textContent || 'Composition structurée',
      localMetrics: lastLocalMetrics,
    }, lastLocalMetrics ? 'report' : 'template');
    savedDnas.unshift(dna);
    renderDnaList();
    try { await v10Api('visual_dna', 'PUT', dna.id, dna); } catch { /* offline/test safe */ }
  };

  if (mixBtn) {
    mixBtn.onclick = () => {
      const out = $('v10DnaMixResult');
      if (savedDnas.length < 2) {
        if (out) out.textContent = 'Extrais au moins 2 Visual DNA pour réaliser un mixage créatif.';
        return;
      }
      const mixed = mixVisualDna({
        compositionSource: savedDnas[0],
        paletteSource: savedDnas[1],
        typographySource: savedDnas[0],
        emotionSource: savedDnas[1],
      });
      if (out) out.textContent = mixed.synthesisBrief;
    };
  }
}

// Knowledge Base Workspace
function initKnowledgeBase() {
  const searchInput = $('v10KbSearch');
  const domainSelect = $('v10KbDomain');
  const list = $('v10KbList');
  if (!searchInput || !domainSelect || !list) return;

  domainSelect.replaceChildren(
    ...[
      ['all', 'Tous les domaines'],
      ...KNOWLEDGE_DOMAINS.map((d) => [d, d.replaceAll('-', ' ')]),
    ].map(([v, t]) => {
      const o = el('option', t);
      o.value = v;
      return o;
    })
  );

  const render = () => {
    const cards = retrieveRelevantKnowledge(searchInput.value, domainSelect.value, [], 10);
    list.replaceChildren(...cards.map((c) => {
      const card = el('div', null, 'v10-card');
      card.append(
        el('span', `${c.domain} · ${c.status}`, 'v10-badge'),
        el('h3', c.title),
        el('p', c.definition),
        el('small', `Paramètres : ${c.parameters} | Provenance : ${c.provenance}`, 'muted'),
      );
      return card;
    }));
  };

  searchInput.oninput = render;
  domainSelect.onchange = render;
  render();
}

// Quality Control Workspace
function initQualityControl() {
  const runBtn = $('v10QcRun');
  const checklistRoot = $('v10QcChecklist');
  if (checklistRoot) {
    checklistRoot.replaceChildren(...PRE_EXPORT_CHECKLIST.map((item) => {
      const lbl = el('label', null, 'check');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      lbl.append(cb, document.createTextNode(item.label + (item.required ? ' *' : '')));
      return lbl;
    }));
  }
  if (!runBtn) return;
  runBtn.onclick = () => {
    const res = evaluateBriefLocally({
      kind: $('kind')?.value || 'auto',
      commandText: $('output')?.textContent || '',
      brandProfile: savedBrands[0],
    });
    const out = $('v10QcOutput');
    if (out) {
      out.replaceChildren(
        el('strong', `Score heuristique du brief : ${res.score}/100`),
        el('p', res.disclaimer, 'muted'),
        ...res.issues.map((i) => el('div', `[${i.priority.toUpperCase()}] ${i.area} : ${i.message}`, 'warning')),
      );
    }
  };
}

// Brand & Campaign Studios
function initBrandAndCampaign() {
  const brandList = $('v10BrandList');
  const brandFormBtn = $('v10BrandAdd');
  const renderBrands = () => {
    if (!brandList) return;
    brandList.replaceChildren(...savedBrands.map((b) => {
      const card = el('div', null, 'v10-card');
      card.append(
        el('span', b.isInternal5Dev ? 'Système 5DEV' : 'Client', 'v10-badge'),
        el('h3', b.name),
        el('p', `Palette : ${(b.primaryPalette || []).join(', ')}`),
        el('p', b.artDirection || '', 'muted'),
      );
      return card;
    }));
  };
  renderBrands();

  if (brandFormBtn) {
    brandFormBtn.onclick = async () => {
      const name = $('v10BrandName')?.value.trim();
      const hexes = ($('v10BrandPalette')?.value || '').split(',').map((s) => s.trim()).filter((s) => /^#[0-9a-f]{6}$/i.test(s));
      if (!name || !hexes.length) return;
      const brand = {
        id: 'brand_' + Date.now().toString(36),
        name,
        primaryPalette: hexes,
        artDirection: $('v10BrandDirection')?.value.trim() || 'Direction artistique personnalisée',
        isInternal5Dev: false,
      };
      const check = checkBrandConsistency(brand, { palette: hexes });
      savedBrands.push(brand);
      renderBrands();
      if ($('v10BrandStatus')) $('v10BrandStatus').textContent = check.ok ? `Marque « ${name} » ajoutée.` : check.warnings.join(' ');
      try { await v10Api('brands', 'PUT', brand.id, brand); } catch { /* safe */ }
    };
  }

  const campBtn = $('v10CampaignGenerate');
  const campFmt = $('v10CampaignFormat');
  const campType = $('v10CampaignType');
  if (campFmt) {
    campFmt.replaceChildren(...Object.keys(FORMAT_SPECS).map((f) => { const o = el('option', f); o.value = f; return o; }));
  }
  if (campType) {
    campType.replaceChildren(...CAMPAIGN_DELIVERABLE_TYPES.map((t) => { const o = el('option', t); o.value = t; return o; }));
  }
  if (campBtn) {
    campBtn.onclick = () => {
      const title = $('v10CampaignTitle')?.value.trim() || 'Campagne 5DESIGN';
      const format = campFmt?.value || '9:16';
      const deliverableType = campType?.value || 'main-flyer';
      const is5Dev = $('v10Campaign5Dev')?.checked;
      const item = adaptCampaignDeliverable({
        id: 'camp_' + Date.now().toString(36),
        title,
        brandId: is5Dev ? 'brand_5dev' : null,
        palette: is5Dev ? FIVE_DEV_BRAND_PRESET.primaryPalette : ['#161A21', '#FFFFFF'],
      }, deliverableType, format);

      const out = $('v10CampaignOutput');
      if (out) {
        out.replaceChildren(
          el('strong', `${item.deliverableType} — ${item.format} (${item.dimensions.width}×${item.dimensions.height} px)`),
          el('p', `Marges : ${item.marginsPercent}% | ${item.layoutAdaptation}`),
          ...(item.socialCopy5Dev ? [
            el('p', `Accroche 5DEV : ${item.socialCopy5Dev.hook}`),
            el('p', `Hashtags : ${item.socialCopy5Dev.hashtags.join(' ')}`, 'muted'),
          ] : []),
        );
      }
    };
  }
}

// Overview dashboard stats & Collections
function initCollections() {
  const createBtn = $('v10CollectionCreate');
  const listRoot = $('v10CollectionList');
  if (!createBtn || !listRoot) return;
  let collections = [];
  const render = () => {
    listRoot.replaceChildren(...collections.map((c) => el('span', `${c.name} (${(c.items || []).length})`, 'v10-badge')));
  };
  v10Api('collections').then((rows) => {
    if (Array.isArray(rows)) { collections = rows; render(); }
  }).catch(() => {});
  createBtn.onclick = async () => {
    const name = $('v10CollectionName')?.value.trim();
    if (!name) return;
    const col = { id: 'col_' + Date.now().toString(36), name, items: [] };
    collections.unshift(col);
    render();
    if ($('v10CollectionName')) $('v10CollectionName').value = '';
    try { await v10Api('collections', 'PUT', col.id, col); } catch { /* safe */ }
  };
}

function initOverview() {
  const btn = $('v10RefreshOverview');
  const refreshOverview = () => {
    const elRefs = $('v10OvRefs');
    if (elRefs) elRefs.textContent = $('count-ref')?.textContent || '41';
    const elDna = $('v10OvDna');
    if (elDna) elDna.textContent = String(savedDnas.length);
    const elBrands = $('v10OvBrands');
    if (elBrands) elBrands.textContent = String(savedBrands.length);
  };
  if (btn) btn.onclick = refreshOverview;
  const orchBtn = $('v10OrchestrateBtn');
  const orchOut = $('v10OrchestrateOut');
  if (orchBtn && orchOut) {
    orchBtn.onclick = async () => {
      orchBtn.disabled = true;
      orchOut.hidden = false;
      orchOut.textContent = 'Exécution des agents spécialisés…';
      try {
        const r = await fetch('/api/ai/orchestrate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            intent: 'command_pro',
            mode: $('aiMode')?.value || 'balanced',
            context: { query: $('command')?.value || '', brief: $('output')?.textContent?.slice(0, 2000) || '' },
          }),
        });
        const d = await r.json();
        if (!r.ok) throw Error(d.error || 'Orchestration impossible');
        orchOut.textContent = JSON.stringify({
          agentsExecuted: `${d.completedAgents}/${d.totalAgents}`,
          knowledge: d.retrievedKnowledge,
          synthesis: d.synthesis,
          qualityReport: d.qualityReport,
          contradictions: d.contradictions,
        }, null, 2);
      } catch (e) {
        orchOut.textContent = e.message;
      } finally {
        orchBtn.disabled = false;
      }
    };
  }
  refreshOverview();
}

initTheme();
initLocalPixelLab();
initReverseDesign();
initVisualDna();
initKnowledgeBase();
initQualityControl();
initBrandAndCampaign();
initCollections();
initOverview();
