import { guest, loadThinking } from "../../shared/guest.ts";

const catalog = loadThinking();
export default { fetch: (request: Request) => guest("thinking", request, catalog) };
