import { DB_ORIGIN, PUBLIC_KEY } from '../vercel/auth.mjs';

export function createDbClient(accessToken) {
  return async function db(table, params = {}, method = 'GET', body) {
    const url = new URL('/rest/v1/' + table, DB_ORIGIN);
    for (const [name, value] of Object.entries(params)) {
      url.searchParams.set(name, value);
    }
    const headers = new Headers({
      apikey: PUBLIC_KEY,
      Accept: 'application/json',
      Authorization: 'Bearer ' + accessToken,
    });
    if (body !== undefined) headers.set('Content-Type', 'application/json');
    if (method === 'POST') headers.set('Prefer', 'resolution=merge-duplicates,return=minimal');
    if (method === 'DELETE') headers.set('Prefer', 'return=minimal');

    let response;
    try {
      response = await fetch(url, {
        method,
        headers,
        redirect: 'manual',
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw Error('SUPABASE_FETCH_FAILED');
    }
    if (!response.ok) throw Error('SUPABASE_HTTP_' + response.status);
    return method === 'GET' ? await response.json() : [];
  };
}

export function safeDbFailure(error) {
  const m = String(error?.message || '').match(/SUPABASE_HTTP_[1-5][0-9]{2}|SUPABASE_FETCH_FAILED|SUPABASE_CATALOG_MISSING/);
  return m ? m[0] : 'SUPABASE_QUERY_FAILED';
}

// Prefix-based fallback in design_user_documents when v10_entities migration is not yet applied
const PREFIX = '__v10_';

export async function listDomainEntities(db, userId, domain) {
  try {
    const rows = await db('v10_entities', {
      select: 'body',
      user_id: 'eq.' + userId,
      domain: 'eq.' + domain,
      deleted_at: 'is.null',
      order: 'updated_at.desc,id.asc',
      limit: '500',
    });
    return rows.map((r) => r.body);
  } catch (e) {
    if (!/SUPABASE_HTTP_404/.test(String(e.message))) throw e;
    const rows = await db('design_user_documents', {
      select: 'body',
      user_id: 'eq.' + userId,
      namespace: 'eq.projects',
      id: 'like.' + PREFIX + domain + '_*',
      order: 'updated_at.desc',
      limit: '500',
    });
    return rows.map((r) => r.body).filter((b) => !b?.deletedAt);
  }
}

export async function upsertDomainEntity(db, userId, domain, id, body) {
  const now = new Date().toISOString();
  const doc = { ...body, id, domain, updatedAt: now };
  try {
    await db('v10_entities', { on_conflict: 'user_id,domain,id' }, 'POST', {
      user_id: userId,
      domain,
      id,
      body: doc,
      updated_at: now,
    });
    return doc;
  } catch (e) {
    if (!/SUPABASE_HTTP_404/.test(String(e.message))) throw e;
    const scopedId = `${PREFIX}${domain}_${id}`.slice(0, 100);
    await db('design_user_documents', { on_conflict: 'user_id,namespace,id' }, 'POST', {
      user_id: userId,
      namespace: 'projects',
      id: scopedId,
      body: doc,
      updated_at: now,
    });
    return doc;
  }
}

export async function deleteDomainEntity(db, userId, domain, id) {
  try {
    await db('v10_entities', {
      user_id: 'eq.' + userId,
      domain: 'eq.' + domain,
      id: 'eq.' + id,
    }, 'DELETE');
  } catch (e) {
    if (!/SUPABASE_HTTP_404/.test(String(e.message))) throw e;
    const scopedId = `${PREFIX}${domain}_${id}`.slice(0, 100);
    await db('design_user_documents', {
      user_id: 'eq.' + userId,
      namespace: 'eq.projects',
      id: 'eq.' + scopedId,
    }, 'DELETE');
  }
}
