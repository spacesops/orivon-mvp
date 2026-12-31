// The files of the package that are not code: the hidden page, which loads its script from the package's files and nothing from anywhere else, and the icon its row shows, a
// mark of Orivon's own drawing.
import { SPACES_NAME, SPACES_SCRIPT_PATH } from './declaration.js'

export const SPACES_PAGE = `<!doctype html>
<meta charset="utf-8">
<title>${SPACES_NAME}</title>
<script src="${SPACES_SCRIPT_PATH}"></script>
`

export const SPACES_ICON_FILE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#1f2937"/><circle cx="32" cy="32" r="8" fill="none" stroke="#fb923c" stroke-width="5"/><path d="M40 24v10c0 8 10 8 10-2a18 18 0 1 0-8 15" fill="none" stroke="#fb923c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>' + '\n'
