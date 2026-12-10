/** Table pas encore créée en base (un SQL de migration pas encore exécuté) :
 * PostgREST répond PGRST205, Postgres 42P01. Pur, testé. */
export function isMissingTable(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return error.code === "PGRST205" || error.code === "42P01" || /could not find the table|relation .* does not exist/i.test(error.message ?? "");
}
