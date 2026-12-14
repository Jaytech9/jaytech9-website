// CRM → Data sales: the JayTech Data Package shop on jaytech9.com/data/.
//  - Bundles: what is on sale and at what price (the website reads these live).
//  - Orders: every purchase. Datify sends them automatically. "Paid" orders are waiting: Datify isn't
//    connected, the bundle has no Datify plan ID, or Datify refused (e.g. wallet too low). Send them from
//    the Datify dashboard, then mark them sent here.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { db } from '../lib/db';
import { insertRow, logActivity, removeRow, updateRow, useTable } from '../lib/store';
import { Button, Card, Empty, Field, Modal, PageHead, Pill, Segmented, Skeleton, Switch, useNow, useToast } from '../components/ui';
import { ago, dateMed } from '../lib/format';
import { DATA_NETWORKS, type DataBundle, type DataNetwork, type DataOrder } from '../lib/types';

const ghs = (p: number) => `GH₵ ${(p / 100).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const STATUS: Record<DataOrder['status'], { label: string; tone: 'green' | 'amber' | 'red' | 'grey' | 'blue' }> = {
  pending: { label: 'Not paid yet', tone: 'grey' },
  paid: { label: 'Paid, send now', tone: 'amber' },
  sending: { label: 'Sending', tone: 'blue' },
  delivered: { label: 'Sent', tone: 'green' },
  failed: { label: 'Failed, refund', tone: 'red' },
  refunded: { label: 'Refunded', tone: 'grey' },
  cancelled: { label: 'Not completed', tone: 'grey' },
};

export default function DataSales() {
  const bundles = useTable('data_bundles');
  const orders = useTable('data_orders');
  const now = useNow();
  const toast = useToast();
  const [tab, setTab] = useState<'orders' | 'bundles'>('orders');
  const [show, setShow] = useState<'action' | 'all'>('action');
  const [editing, setEditing] = useState<Partial<DataBundle> | null>(null);
  const [importing, setImporting] = useState(false);

  const sold = useMemo(() => orders.rows.filter((o) => ['paid', 'sending', 'delivered'].includes(o.status)), [orders.rows]);
  const month = now.toISOString().slice(0, 7), today = now.toISOString().slice(0, 10);
  const inMonth = sold.filter((o) => (o.paid_at ?? o.created_at).slice(0, 7) === month);
  const revenue = inMonth.reduce((n, o) => n + o.amount, 0);
  const profit = inMonth.reduce((n, o) => n + (o.cost != null ? o.amount - o.cost : 0), 0);
  const todayCount = sold.filter((o) => (o.paid_at ?? o.created_at).slice(0, 10) === today).length;
  const needs = orders.rows.filter((o) => ['paid', 'sending', 'failed'].includes(o.status));
  const list = show === 'action' ? needs : orders.rows.filter((o) => o.status !== 'pending' || Date.now() - Date.parse(o.created_at) < 86_400_000);

  const setStatus = async (o: DataOrder, status: DataOrder['status']) => {
    const sure = { delivered: `Mark ${o.label} to ${o.recipient} as sent?`, failed: 'Mark as failed? The buyer must then be refunded.', refunded: 'Have you refunded this buyer in the Paystack dashboard?' }[status as 'delivered'];
    if (sure && !window.confirm(sure)) return;
    try {
      await updateRow('data_orders', o.id, { status, ...(status === 'delivered' ? { delivered_at: new Date().toISOString() } : {}) });
      logActivity('data', `Data order ${STATUS[status].label.toLowerCase()}`, `${o.ref} · ${DATA_NETWORKS[o.network]} ${o.label} → ${o.recipient}`, o.id);
      toast('Updated');
    } catch (e) { toast((e as Error).message, 'error'); }
  };

  const notSetUp = bundles.error || orders.error;
  return (
    <>
      <PageHead title="Data sales" sub={<>JayTech Data Package on <a href="https://jaytech9.com/data/" target="_blank" rel="noreferrer">jaytech9.com/data</a>. Set prices, and send any paid order that is waiting.</>}
        actions={tab === 'bundles' && <><Button variant="secondary" icon="refresh" onClick={() => setImporting(true)}>Import from Datify</Button> <Button icon="plus" onClick={() => setEditing({ network: 'mtn', active: true, sort: 100, validity: 'No expiry' })}>Add bundle</Button></>} />
      {notSetUp ? (
        <Card><Empty icon="phone" title="The data shop is not set up yet" text="Run database/migrations/0008_data_shop.sql on the live database, then reload." /></Card>
      ) : (
        <>
          <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', marginBottom: 20 }}>
            <Card><small className="muted">Waiting to send</small><div style={{ fontSize: 28, fontWeight: 800, color: needs.length ? '#c0392b' : undefined }}>{needs.length}</div></Card>
            <Card><small className="muted">Sales today</small><div style={{ fontSize: 28, fontWeight: 800 }}>{todayCount}</div></Card>
            <Card><small className="muted">Sales this month</small><div style={{ fontSize: 28, fontWeight: 800 }}>{ghs(revenue)}</div></Card>
            <Card><small className="muted">Profit this month</small><div style={{ fontSize: 28, fontWeight: 800 }}>{ghs(profit)}</div><small className="muted">Bundles with a cost set</small></Card>
          </div>
          <Balances />
          <div style={{ marginBottom: 16 }}>
            <Segmented label="Show" value={tab} onChange={setTab} options={[{ id: 'orders', label: 'Orders' }, { id: 'bundles', label: `Bundles and prices (${bundles.rows.length})` }]} />
          </div>
          {tab === 'orders' ? (
            <Card pad={false} title={<Segmented label="Which orders" value={show} onChange={setShow} options={[{ id: 'action', label: `Needs action (${needs.length})` }, { id: 'all', label: 'All' }]} />}>
              {!orders.loaded ? <div style={{ padding: 20 }}><Skeleton /></div> : list.length === 0 ? (
                <Empty icon="check" title={show === 'action' ? 'Nothing waiting' : 'No orders yet'} text={show === 'action' ? 'Every paid order has been sent.' : 'Orders appear here when someone buys on the website.'} />
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>Bundle</th><th>Number</th><th>Paid</th><th className="hide-sm">When</th><th>Status</th><th></th></tr></thead>
                    <tbody>
                      {list.map((o) => (
                        <tr key={o.id}>
                          <td><strong>{DATA_NETWORKS[o.network]} {o.label}</strong><br /><small className="muted">{o.ref}</small></td>
                          <td style={{ whiteSpace: 'nowrap' }}><a href={`tel:${o.recipient}`}>{o.recipient}</a></td>
                          <td style={{ whiteSpace: 'nowrap' }}>{ghs(o.amount)}{o.channel && <><br /><small className="muted">{o.channel.replace('_', ' ')}</small></>}</td>
                          <td className="hide-sm" style={{ whiteSpace: 'nowrap' }}>{o.paid_at ? `${dateMed(o.paid_at)} · ${ago(o.paid_at, now)}` : ago(o.created_at, now)}</td>
                          <td><Pill tone={STATUS[o.status].tone}>{STATUS[o.status].label}</Pill>{o.error && <><br /><small className="muted" title={o.error}>{o.error.slice(0, 60)}</small></>}</td>
                          <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                            {(o.status === 'paid' || o.status === 'sending') && <><Button size="sm" variant="green" onClick={() => setStatus(o, 'delivered')}>Mark sent</Button> <Button size="sm" variant="ghost" onClick={() => setStatus(o, 'failed')}>Can’t send</Button></>}
                            {o.status === 'failed' && <Button size="sm" variant="secondary" onClick={() => setStatus(o, 'refunded')}>Mark refunded</Button>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          ) : (
            <Card pad={false}>
              {!bundles.loaded ? <div style={{ padding: 20 }}><Skeleton /></div> : bundles.rows.length === 0 ? (
                <Empty icon="phone" title="No bundles yet" text="Add the bundles you sell. The shop stays closed until at least one is on sale." action={<Button icon="plus" onClick={() => setEditing({ network: 'mtn', active: true, sort: 100, validity: 'No expiry' })}>Add bundle</Button>} />
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>Bundle</th><th>Price</th><th className="hide-sm">Your cost</th><th className="hide-sm">Margin</th><th>On sale</th></tr></thead>
                    <tbody>
                      {bundles.rows.map((b) => (
                        <tr key={b.id} style={{ cursor: 'pointer', opacity: b.active ? 1 : 0.6 }} onClick={() => setEditing(b)}>
                          <td><strong>{DATA_NETWORKS[b.network]} {b.label}</strong><br /><small className="muted">{b.validity || '—'}</small></td>
                          <td>{ghs(b.price)}</td>
                          <td className="hide-sm">{b.cost != null ? ghs(b.cost) : '—'}</td>
                          <td className="hide-sm">{b.cost != null ? <>{ghs(b.price - b.cost)} <small className="muted">({Math.round(((b.price - b.cost) / b.price) * 100)}%)</small></> : '—'}</td>
                          <td onClick={(e) => e.stopPropagation()}><Switch label="On sale" on={b.active} onChange={async (v) => { try { await updateRow('data_bundles', b.id, { active: v }); } catch (e) { toast((e as Error).message, 'error'); } }} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}
        </>
      )}
      {editing && <EditBundle item={editing} onClose={() => setEditing(null)} />}
      {importing && <ImportDatify existing={bundles.rows} onClose={() => setImporting(false)} />}
    </>
  );
}

function EditBundle({ item, onClose }: { item: Partial<DataBundle>; onClose: () => void }) {
  const toast = useToast();
  const isNew = !item.id;
  const [f, setF] = useState({
    network: (item.network ?? 'mtn') as DataNetwork, label: item.label ?? '', gb: item.size_mb ? String(item.size_mb / 1000) : '',
    validity: item.validity ?? '', price: item.price ? String(item.price / 100) : '', cost: item.cost != null ? String(item.cost / 100) : '',
    provider_code: item.provider_code ?? '', active: item.active !== false, sort: item.sort ?? 100,
  });
  const [busy, setBusy] = useState(false);
  const p = Math.round(Number(f.price) * 100), c = f.cost === '' ? null : Math.round(Number(f.cost) * 100);
  const save = async () => {
    const gb = Number(f.gb);
    if (!(gb > 0)) return toast('Enter the bundle size in GB, e.g. 1 or 0.5.', 'error');
    if (!(p > 0)) return toast('Enter the selling price.', 'error');
    if (c != null && !(c >= 0)) return toast('The cost should be a number.', 'error');
    if (c != null && c >= p && !window.confirm('The price is not above your cost, so you would lose money on this bundle. Save anyway?')) return;
    setBusy(true);
    try {
      const row: Partial<DataBundle> = {
        network: f.network, label: f.label.trim() || `${gb} GB`, size_mb: Math.round(gb * 1000), validity: f.validity.trim() || null,
        price: p, cost: c, provider_code: f.provider_code.trim() || null, active: f.active, sort: Number(f.sort) || 100,
      };
      if (isNew) await insertRow('data_bundles', row); else await updateRow('data_bundles', item.id!, row);
      logActivity('data', isNew ? 'Data bundle added' : 'Data bundle updated', `${DATA_NETWORKS[f.network]} ${row.label} · ${ghs(p)}`);
      toast('Saved. The shop shows it straight away.');
      onClose();
    } catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!item.id || !window.confirm('Delete this bundle? Past orders keep their details. To pause it instead, switch “On sale” off.')) return;
    try { await removeRow('data_bundles', item.id); toast('Deleted'); onClose(); } catch (e) { toast((e as Error).message, 'error'); }
  };
  return (
    <Modal open title={isNew ? 'Add data bundle' : 'Edit data bundle'} onClose={onClose}
      footer={<>{!isNew && <Button variant="danger" onClick={remove}>Delete</Button>}<span style={{ flex: 1 }} /><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon="check" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></>}>
      <div className="form">
        <Field label="Network" wide>
          <Segmented label="Network" value={f.network} onChange={(v) => setF({ ...f, network: v })} options={(Object.keys(DATA_NETWORKS) as DataNetwork[]).map((id) => ({ id, label: DATA_NETWORKS[id] }))} />
        </Field>
        <Field label="Size (GB)"><input type="number" inputMode="decimal" min="0.01" step="0.01" value={f.gb} onChange={(e) => setF({ ...f, gb: e.target.value })} placeholder="5" /></Field>
        <Field label="Name shown" hint="Leave empty for “5 GB”"><input value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} placeholder="5 GB" maxLength={40} /></Field>
        <Field label="Selling price (GH₵)"><input type="number" inputMode="decimal" min="0.1" step="0.01" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></Field>
        <Field label="Your cost (GH₵)" hint="What the provider charges you. Private."><input type="number" inputMode="decimal" min="0" step="0.01" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} /></Field>
        {p > 0 && c != null && <p className="muted" style={{ gridColumn: '1 / -1', margin: 0 }}>Margin: <strong>{ghs(p - c)}</strong> per sale ({Math.round(((p - c) / p) * 100)}%). Paystack also takes its fee from each payment.</p>}
        <Field label="Validity" hint="e.g. No expiry, 30 days"><input value={f.validity} onChange={(e) => setF({ ...f, validity: e.target.value })} maxLength={40} /></Field>
        <Field label="Datify plan ID" hint="Needed for automatic sending. List: node tools/datify-plans.mjs"><input value={f.provider_code} onChange={(e) => setF({ ...f, provider_code: e.target.value })} maxLength={60} /></Field>
        <Field label="Order in list" hint="Lower shows first"><input type="number" value={f.sort} onChange={(e) => setF({ ...f, sort: Number(e.target.value) })} /></Field>
        <Field label="On sale"><Switch label="On sale" on={f.active} onChange={(v) => setF({ ...f, active: v })} /></Field>
      </div>
    </Modal>
  );
}

// Datify wallet (pays for every bundle) and Arkesel SMS credit (alerts), with a direct Top up link each.
type Bal = { sms: { credits: number; low: boolean; limit: number; topup: string } | null; datify: { cedis: number; low: boolean; limit: number; topup: string } | null };
function Balances() {
  const [b, setB] = useState<Bal | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async (fresh = false) => {
    if (db.mode !== 'api') { setB({ sms: { credits: 18, low: true, limit: 20, topup: '#' }, datify: { cedis: 42.5, low: true, limit: 50, topup: '#' } }); return; }
    setBusy(true);
    try { const r = await fetch(`/api/balances${fresh ? '?fresh=1' : ''}`, { credentials: 'same-origin' }); if (r.ok) setB(await r.json()); } catch { /* shown as not connected */ } finally { setBusy(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const box = (label: string, value: string | null, low: boolean, hint: string, topup: string | undefined) => (
    <Card>
      <small className="muted">{label}</small>
      <div style={{ fontSize: 26, fontWeight: 800, color: low ? '#c0392b' : undefined }}>{value ?? '—'}</div>
      <small className="muted">{value == null ? hint : low ? 'Low: top up now' : 'OK'}</small>
      {topup && <div style={{ marginTop: 10 }}><a className={`btn ${low ? 'btn--primary' : 'btn--secondary'} btn--sm`} href={topup} target="_blank" rel="noreferrer">Top up</a></div>}
    </Card>
  );
  return (
    <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', marginBottom: 20, alignItems: 'start' }}>
      {box('Datify wallet (pays for bundles)', b?.datify ? `GH₵ ${b.datify.cedis.toFixed(2)}` : null, !!b?.datify?.low, 'Add DATIFY_API_KEY to the CRM to see it', b?.datify?.topup ?? 'https://datify.handitechlime.com/wallet')}
      {box('SMS credit (alerts)', b?.sms ? `${b.sms.credits} texts` : null, !!b?.sms?.low, 'Not connected to Arkesel', b?.sms?.topup ?? 'https://sms.arkesel.com/user/sms/purchase-sms-plan')}
      <Card><small className="muted">Balances refresh every few minutes.</small><div style={{ marginTop: 10 }}><Button size="sm" variant="secondary" disabled={busy} onClick={() => load(true)}>{busy ? 'Checking…' : 'Check now'}</Button></div></Card>
    </div>
  );
}

// "Import from Datify": pick plans, see your cost, set your price, and add them as bundles in one go.
// Prices start from the launch price list agreed on 14 Dec 2026; other sizes start at cost + about 7%.
type DPlan = { id: string; network: DataNetwork; label: string; name: string; gb: number; validity_days: number | null; cost: number };
const LAUNCH: Record<string, number> = { 'mtn-1': 499, 'mtn-2': 1040, 'mtn-5': 2490, 'mtn-10': 4950, 'mtn-20': 9700, 'at-1': 480, 'at-2': 1000, 'at-5': 2390, 'at-10': 4650, 'telecel-10': 4650, 'telecel-20': 8750 };
const suggest = (p: DPlan) => LAUNCH[`${p.network}-${p.gb}`] ?? Math.ceil((p.cost * 1.07) / 10) * 10;

function ImportDatify({ existing, onClose }: { existing: DataBundle[]; onClose: () => void }) {
  const toast = useToast();
  const [plans, setPlans] = useState<DPlan[] | null>(null);
  const [err, setErr] = useState('');
  const [pick, setPick] = useState<Record<string, { on: boolean; price: string }>>({});
  const [busy, setBusy] = useState(false);
  const have = new Set(existing.map((b) => b.provider_code).filter(Boolean));
  useEffect(() => {
    (async () => {
      if (db.mode !== 'api') { setErr('Import works in the live CRM only.'); return; }
      try {
        const r = await fetch('/api/datify-plans', { credentials: 'same-origin' });
        const body = await r.json();
        if (!r.ok) throw new Error(body.error || 'Could not load Datify plans.');
        const list: DPlan[] = body.plans;
        setPlans(list);
        const init: Record<string, { on: boolean; price: string }> = {};
        for (const p of list) init[p.id] = { on: !have.has(p.id) && `${p.network}-${p.gb}` in LAUNCH && !/express/i.test(p.label + p.name), price: (suggest(p) / 100).toFixed(2) };
        setPick(init);
      } catch (e) { setErr((e as Error).message); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const chosen = (plans ?? []).filter((p) => pick[p.id]?.on);
  const save = async () => {
    for (const p of chosen) {
      const price = Math.round(Number(pick[p.id].price) * 100);
      if (!(price > p.cost)) return toast(`${DATA_NETWORKS[p.network]} ${p.gb} GB: the price must be above your cost (${ghs(p.cost)}).`, 'error');
    }
    setBusy(true);
    try {
      for (const [i, p] of chosen.entries()) {
        const row: Partial<DataBundle> = {
          network: p.network, label: `${p.gb} GB`, size_mb: Math.round(p.gb * 1000), validity: p.validity_days ? `${p.validity_days} days` : 'No expiry',
          price: Math.round(Number(pick[p.id].price) * 100), cost: p.cost, provider_code: p.id, active: true, sort: Math.round(p.gb * 10) + i,
        };
        const old = existing.find((b) => b.provider_code === p.id);
        if (old) await updateRow('data_bundles', old.id, row); else await insertRow('data_bundles', row);
      }
      logActivity('data', 'Bundles imported from Datify', `${chosen.length} bundles`);
      toast(`${chosen.length} bundle${chosen.length === 1 ? '' : 's'} saved. The shop shows them straight away.`);
      onClose();
    } catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Modal open wide title="Import bundles from Datify" onClose={onClose}
      footer={<><span className="muted" style={{ flex: 1 }}>{chosen.length} selected</span><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon="check" onClick={save} disabled={busy || !chosen.length}>{busy ? 'Saving…' : 'Add selected'}</Button></>}>
      {err ? <p style={{ color: '#c0392b' }}>{err}</p> : !plans ? <Skeleton /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th></th><th>Bundle</th><th>Your cost</th><th>Your price (GH₵)</th><th>Profit*</th></tr></thead>
            <tbody>
              {plans.map((p) => {
                const st = pick[p.id] ?? { on: false, price: '' };
                const price = Math.round(Number(st.price) * 100);
                const profit = price * 0.9805 - p.cost * 1.02;
                return (
                  <tr key={p.id} style={{ opacity: st.on ? 1 : 0.65 }}>
                    <td><input type="checkbox" checked={st.on} onChange={(e) => setPick({ ...pick, [p.id]: { ...st, on: e.target.checked } })} aria-label={`Select ${p.label} ${p.gb} GB`} /></td>
                    <td><strong>{p.label} {p.gb} GB</strong>{have.has(p.id) && <> <Pill tone="blue">already added</Pill></>}<br /><small className="muted">Datify plan {p.id}{p.validity_days ? ` · ${p.validity_days} days` : ''}</small></td>
                    <td>{ghs(p.cost)}</td>
                    <td><input type="number" step="0.01" min="0" value={st.price} onChange={(e) => setPick({ ...pick, [p.id]: { ...st, price: e.target.value } })} style={{ width: 100 }} /></td>
                    <td style={{ color: profit <= 0 ? '#c0392b' : undefined }}>{price > 0 ? ghs(Math.round(profit)) : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="muted" style={{ marginTop: 10 }}>* After Paystack’s 1.95% and Datify’s ~2% top-up fee. Ticked: the launch list we agreed. Untick or tick any plan, edit prices, then “Add selected”.</p>
        </div>
      )}
    </Modal>
  );
}
