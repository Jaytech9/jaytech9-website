export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export const fail = (e: unknown) => {
  if (e instanceof HttpError) return json({ error: e.message }, e.status);
  console.error(e);
  // The code expects a column the live database doesn't have yet: a migration still needs running.
  const col = /no such column: ?([\w.]+)/i.exec(String((e as Error)?.message ?? ''))?.[1];
  if (col) return json({ error: `The live database needs an update (missing "${col}"). Run the newest file in database/migrations, see docs/RUNBOOK.md.` }, 500);
  return json({ error: 'Something went wrong. Please try again.' }, 500);
};

export const now = () => new Date().toISOString();
export const uuid = () => crypto.randomUUID();
