// The assistant can be waiting for a desktop tool or a person. For a remote
// GM, release the wait screen sooner. Neither timeout cancels a server commit.
export async function postAction(request, model) {
  try {
    const response = await fetch('/api/thinking', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify(request),
      signal:AbortSignal.timeout(model === 'assistant' ? 16 * 60_000 : 60_000),
    });
    const data = await response.json();
    if (data?.error || (response.ok && data?.revision && data.game)) return data;
  } catch { /* An interrupted response can still have a saved result. */ }
  return {error:'interrupted'};
}

// Only a confirmed rejection lets a new start replace the pending request.
export function openingProblem(error) {
  return error === 'busy' ? 'The Game Master is still setting the scene. Try again shortly.'
    : 'The Game Master isn’t answering. Check your internet connection and try again.';
}
