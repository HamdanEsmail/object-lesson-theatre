/**
 * The address of a partner. With REHEARSAL_URL every call goes to one server that plays them all (tools/rehearsal.mjs):
 * so the real code can be tried from end to end without a key and without a cent.
 */
export function address(url: string): string {
  const rehearsal = process.env.REHEARSAL_URL;
  return rehearsal ? `${rehearsal}/${url.replace('https://', '')}` : url;
}
