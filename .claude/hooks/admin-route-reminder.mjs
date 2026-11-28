// PostToolUse hook: reminds Claude to confirm requireAdmin after admin routes are edited.
import { stdin } from 'node:process';

const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit']);
const ADMIN_ROUTES_SUFFIX = '/server/src/routes/admin-routes.ts';

let raw = '';
for await (const chunk of stdin) raw += chunk;

const input = JSON.parse(raw || '{}');
const filePath = String(input.tool_input?.file_path ?? '')
  .replaceAll('\\', '/')
  .toLowerCase();

// Both conditions must hold: an edit tool (never Read/Grep) AND the admin routes file (never any other file).
if (EDIT_TOOLS.has(input.tool_name) && filePath.endsWith(ADMIN_ROUTES_SUFFIX)) {
  const message =
    'Admin routes edited: confirm requireAuth + requireAdmin is attached to the new route.';
  console.log(
    JSON.stringify({
      systemMessage: message,
      hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: message },
    }),
  );
}
