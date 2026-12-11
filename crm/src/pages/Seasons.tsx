// CRM → Festive seasons: put the website into holiday mode and back, like Google's festive logos.
// Pick a ready-made season (Christmas, New Year, Independence Day…), check the words, switch it on.
// The website shows it within a minute (no rebuild): a greeting ribbon, a decoration on the logo and a
// short falling effect. Seasons are kept, so next year it's one tap: "Use again next year".
// Website side: functions/api/season.ts (which one is live) and src/scripts/season.ts (how it looks).
import { useMemo, useState } from 'react';
import { insertRow, logActivity, removeRow, updateRow, useTable } from '../lib/store';
import { Button, Card, Empty, Field, Modal, PageHead, Pill, Skeleton, Switch, useToast } from '../components/ui';
import { Icon } from '../components/Icon';
import { DECOR, EFFECTS, PALETTES, PRESETS, nextDates, nextYearCopy, presetOf, statusOf, type Preset, type SeasonStatus } from '../lib/seasons';
import type { Season } from '../lib/types';

const STATUS: Record<SeasonStatus, { label: string; tone: 'green' | 'blue' | 'grey' | 'amber' }> = {
  live: { label: 'On the website', tone: 'green' }, scheduled: { label: 'Scheduled', tone: 'blue' },
  off: { label: 'Off', tone: 'grey' }, ended: { label: 'Ended', tone: 'amber' },
};
const LINKS = [['/order/', 'Order page'], ['/services/', 'Services'], ['/book/', 'Book a free call'], ['/products/', 'Products'], ['/design/', 'Design gallery'], ['/contact/', 'Contact']] as const;
const day = (d?: string | null) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const when = (s: Pick<Season, 'starts_on' | 'ends_on'>) =>
  s.starts_on && s.ends_on ? `${day(s.starts_on)} – ${day(s.ends_on)}` : s.starts_on ? `From ${day(s.starts_on)}` : s.ends_on ? `Until ${day(s.ends_on)}` : 'Until you switch it off';

const Decor = ({ id, size = 22 }: { id: string; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" dangerouslySetInnerHTML={{ __html: DECOR[id] ?? DECOR.custom }} />
);

/** What the ribbon will look like on the website. */
function SeasonPreview({ s }: { s: Partial<Season> }) {
  const pal = PALETTES.find((p) => p.id === s.palette) ?? PALETTES[0];
  return (
    <div className="season-preview" style={{ background: pal.bg }} aria-label="Preview of the website ribbon">
      <span className="season-preview__icon"><Decor id={s.preset ?? 'custom'} size={20} /></span>
      <span className="season-preview__text"><strong>{s.greeting || 'Your greeting'}</strong>{s.message && <span>{s.message}</span>}</span>
      {!!s.discount && <span className="season-preview__badge" style={{ background: pal.accent }}>{s.discount}% OFF</span>}
      {s.promo_code && <span className="season-preview__code">Code <b>{s.promo_code}</b></span>}
      {s.cta_url && <span className="season-preview__cta">{s.cta_label || 'See offers'} →</span>}
    </div>
  );
}

export default function Seasons() {
  const { rows, loaded, error } = useTable('seasons');
  const toast = useToast();
  const [editing, setEditing] = useState<Partial<Season> | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const live = useMemo(() => rows.filter((s) => statusOf(s, today) === 'live'), [rows, today]);

  // Only one season shows at a time: switching one on switches the others off.
  const turnOn = async (s: Season) => {
    for (const o of rows) if (o.id !== s.id && o.enabled && statusOf(o, today) !== 'ended') await updateRow('seasons', o.id, { enabled: false });
    await updateRow('seasons', s.id, { enabled: true });
  };
  const flip = async (s: Season, on: boolean) => {
    try {
      if (on) await turnOn(s); else await updateRow('seasons', s.id, { enabled: false });
      logActivity('website', on ? 'Festive season switched on' : 'Festive season switched off', s.name, s.id);
      toast(on ? (s.starts_on && s.starts_on > today ? `Scheduled: shows from ${day(s.starts_on)}` : 'On the website within a minute') : 'Switched off. The website is back to normal within a minute.');
    } catch (e) { toast((e as Error).message, 'error'); }
  };
  const again = async (s: Season) => {
    try {
      const copy = nextYearCopy(s);
      const row = await insertRow('seasons', { ...copy, enabled: false });
      toast(`Copied for ${(copy.starts_on ?? '').slice(0, 4) || 'next year'}. Check it, then switch it on.`);
      setEditing(row);
    } catch (e) { toast((e as Error).message, 'error'); }
  };
  const start = (p: Preset) => {
    const d = nextDates(p);
    setEditing({
      preset: p.id, name: p.id === 'custom' ? 'Special offer' : `${p.label} ${d.year}`, greeting: p.greeting, message: p.message,
      discount: p.id === 'christmas' || p.id === 'new-year' ? 20 : null, cta_label: 'Order now', cta_url: '/order/',
      effect: p.effect, palette: p.palette, starts_on: d.starts_on, ends_on: d.ends_on, enabled: true,
    });
  };

  return (
    <>
      <PageHead title="Festive seasons" sub="Dress the website up for the holidays, then back to normal with one switch. Seasons are kept for next year." />
      {error ? (
        <Card><Empty icon="star" title="Festive seasons are not set up yet" text="Run database/migrations/0007_seasons.sql on the live database (see docs/RUNBOOK.md), then reload." /></Card>
      ) : (
        <div className="stack">
          <Card title="Showing on the website now">
            {!loaded ? <Skeleton /> : live.length ? (
              <div className="season-live">
                <SeasonPreview s={live[0]} />
                <div className="season-live__row">
                  <div><strong>{live[0].name}</strong><small className="muted"> · {when(live[0])}</small></div>
                  <span style={{ flex: 1 }} />
                  <Button variant="secondary" size="sm" icon="edit" onClick={() => setEditing(live[0])}>Edit</Button>
                  <Button variant="danger" size="sm" icon="x" onClick={() => flip(live[0], false)}>Switch off</Button>
                </div>
              </div>
            ) : (
              <p className="muted" style={{ margin: 0 }}>No festive season is showing. The website looks as normal. Pick a season below to start one.</p>
            )}
          </Card>

          <Card title="Start a season">
            <div className="preset-grid">
              {PRESETS.map((p) => {
                const pal = PALETTES.find((x) => x.id === p.palette)!;
                return (
                  <button type="button" key={p.id} className="preset" onClick={() => start(p)}>
                    <span className="preset__art" style={{ background: pal.bg }}><Decor id={p.id} size={30} /></span>
                    <strong>{p.label}</strong>
                    <small>{p.when}</small>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card title="Your seasons" pad={false}>
            {!loaded ? <div style={{ padding: 20 }}><Skeleton /></div> : rows.length === 0 ? (
              <Empty icon="star" title="No seasons yet" text="Seasons you create stay here, so next year you can reuse them in one tap." />
            ) : (
              <div className="season-list">
                {rows.map((s) => {
                  const st = statusOf(s, today);
                  return (
                    <div key={s.id} className="season-row">
                      <span className="preset__art preset__art--sm" style={{ background: (PALETTES.find((x) => x.id === s.palette) ?? PALETTES[0]).bg }}><Decor id={s.preset} size={20} /></span>
                      <div className="season-row__main">
                        <strong>{s.name}</strong>
                        <small>{when(s)}{s.discount ? ` · ${s.discount}% off` : ''}{s.promo_code ? ` · code ${s.promo_code}` : ''}</small>
                      </div>
                      <Pill tone={STATUS[st].tone}>{STATUS[st].label}</Pill>
                      <div className="season-row__actions">
                        {st === 'ended' ? (
                          <Button size="sm" icon="refresh" onClick={() => again(s)}>Use again next year</Button>
                        ) : (
                          <Switch label={`${s.name} on the website`} on={s.enabled} onChange={(v) => flip(s, v)} />
                        )}
                        <button type="button" className="icon-btn" aria-label={`Edit ${s.name}`} onClick={() => setEditing(s)}><Icon name="edit" size={16} /></button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}
      {editing && <EditSeason item={editing} others={rows} onClose={() => setEditing(null)} turnOn={turnOn} />}
    </>
  );
}

function EditSeason({ item, others, onClose, turnOn }: { item: Partial<Season>; others: Season[]; onClose: () => void; turnOn: (s: Season) => Promise<void> }) {
  const toast = useToast();
  const isNew = !item.id;
  const [f, setF] = useState<Partial<Season>>(item);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<Season>) => setF((v) => ({ ...v, ...patch }));
  const linkChoice = LINKS.some(([v]) => v === f.cta_url) ? f.cta_url! : f.cta_url ? 'other' : '';

  const save = async () => {
    if (!f.name?.trim()) return toast('Give the season a name, e.g. "Christmas 2026".', 'error');
    if (!f.greeting?.trim()) return toast('Add the greeting visitors will see.', 'error');
    const discount = f.discount ? Math.round(Number(f.discount)) : null;
    if (discount !== null && !(discount >= 1 && discount <= 90)) return toast('The discount should be between 1 and 90 %.', 'error');
    const cta = f.cta_url?.trim() || null;
    if (cta && !/^\/[^/]/.test(cta) && !/^https:\/\//.test(cta)) return toast('The button link should start with / (a page on the site) or https://', 'error');
    if (f.starts_on && f.ends_on && f.ends_on < f.starts_on) return toast('The last day is before the first day.', 'error');
    const row: Partial<Season> = {
      preset: f.preset ?? 'custom', name: f.name.trim(), greeting: f.greeting.trim(), message: f.message?.trim() || null, discount,
      promo_code: f.promo_code?.trim().toUpperCase() || null, cta_label: cta ? (f.cta_label?.trim() || 'See offers') : null, cta_url: cta,
      effect: f.effect ?? 'none', palette: f.palette ?? 'brand', starts_on: f.starts_on || null, ends_on: f.ends_on || null, enabled: false,
    };
    setBusy(true);
    try {
      const saved = isNew ? await insertRow('seasons', row) : await updateRow('seasons', item.id!, row);
      if (f.enabled) await turnOn(saved as Season);
      logActivity('website', isNew ? 'Festive season created' : 'Festive season updated', row.name!);
      const st = statusOf({ ...row, enabled: !!f.enabled });
      toast(st === 'live' ? 'Saved. On the website within a minute.' : st === 'scheduled' ? `Saved. Shows from ${day(row.starts_on)}.` : 'Saved. Switch it on when you are ready.');
      onClose();
    } catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!item.id || !window.confirm(`Delete "${item.name}"? You can't use it again next year if it's deleted.`)) return;
    try { await removeRow('seasons', item.id); toast('Deleted'); onClose(); } catch (e) { toast((e as Error).message, 'error'); }
  };
  const clash = f.enabled && others.some((o) => o.id !== item.id && statusOf(o) === 'live');

  return (
    <Modal open wide title={isNew ? `New season: ${presetOf(f.preset ?? 'custom').label}` : `Edit ${item.name}`} onClose={onClose}
      footer={<>{!isNew && <Button variant="danger" onClick={remove} disabled={busy}>Delete</Button>}<span style={{ flex: 1 }} /><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon="check" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></>}>
      <div className="stack" style={{ gap: 16 }}>
        <SeasonPreview s={f} />
        <div className="form">
          <Field label="Name (only you see this)"><input value={f.name ?? ''} onChange={(e) => set({ name: e.target.value })} placeholder="Christmas 2026" /></Field>
          <Field label="Greeting"><input value={f.greeting ?? ''} maxLength={60} onChange={(e) => set({ greeting: e.target.value })} /></Field>
          <Field label="One line under it (optional)" wide><input value={f.message ?? ''} maxLength={90} onChange={(e) => set({ message: e.target.value })} /></Field>
          <Field label="Discount % (optional)"><input type="number" min="1" max="90" inputMode="numeric" value={f.discount ?? ''} onChange={(e) => set({ discount: e.target.value ? Number(e.target.value) : null })} placeholder="20" /></Field>
          <Field label="Promo code (optional)" hint="Customers mention it when they order."><input value={f.promo_code ?? ''} maxLength={20} onChange={(e) => set({ promo_code: e.target.value })} placeholder="XMAS20" /></Field>
          <Field label="Button goes to">
            <select value={linkChoice} onChange={(e) => set({ cta_url: e.target.value === 'other' ? 'https://' : e.target.value || null })}>
              <option value="">No button</option>
              {LINKS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              <option value="other">Another link…</option>
            </select>
          </Field>
          {linkChoice === 'other' && <Field label="Link"><input type="url" value={f.cta_url ?? ''} onChange={(e) => set({ cta_url: e.target.value })} /></Field>}
          {f.cta_url && <Field label="Button words"><input value={f.cta_label ?? ''} maxLength={24} onChange={(e) => set({ cta_label: e.target.value })} placeholder="Order now" /></Field>}
          <Field label="Animation"><select value={f.effect ?? 'none'} onChange={(e) => set({ effect: e.target.value as Season['effect'] })}>{EFFECTS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></Field>
          <Field label="Colours"><select value={f.palette ?? 'brand'} onChange={(e) => set({ palette: e.target.value })}>{PALETTES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></Field>
          <Field label="First day" hint="Leave empty to start as soon as it's switched on."><input type="date" value={f.starts_on ?? ''} onChange={(e) => set({ starts_on: e.target.value || null })} /></Field>
          <Field label="Last day" hint="It switches itself off after this day."><input type="date" value={f.ends_on ?? ''} onChange={(e) => set({ ends_on: e.target.value || null })} /></Field>
          <label style={{ gridColumn: '1 / -1', display: 'flex', gap: 10, alignItems: 'center' }}>
            <Switch label="Show on the website" on={!!f.enabled} onChange={(v) => set({ enabled: v })} /> Show on the website {f.starts_on && f.starts_on > new Date().toISOString().slice(0, 10) ? `(from ${day(f.starts_on)})` : ''}
          </label>
          {clash && <p className="form-ok" style={{ gridColumn: '1 / -1', background: 'var(--amber-soft)', color: 'var(--amber-text)' }}>Another season is on the website now. Saving this one switches that one off.</p>}
        </div>
      </div>
    </Modal>
  );
}
